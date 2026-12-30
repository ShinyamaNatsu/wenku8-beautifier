/* 纸间 · 鼠标光圆：用无光晕的圆环替代系统鼠标；移动缩小提亮，悬停可交互控件时磁吸变形，离开时带吸附地缓慢释放 */
(() => {
  'use strict';
  const WK = (window.WK = window.WK || {});
  const INTERACTIVE = 'a, button, [role="button"], input, select, textarea, summary, .wk-card, .wk-cat-card, .wk-book-cover, .wk-card-cover, .wk-cat-cover, .wk-toc-cover, .wk-explore-cover, .wk-shelf-book';
  const SNAP_SELECTOR = 'a, button, [role="button"], summary, select, input[type="button"], input[type="submit"], input[type="reset"], input[type="checkbox"], input[type="radio"], label[for]';
  const CURSOR_CLASS = 'wk-custom-cursor';
  const SNAP_PAD = 4;
  const SNAP_MAX_WIDTH = 460;
  const SNAP_MAX_HEIGHT = 200;
  const DEFAULT_REST_SIZE = 26;
  const DEFAULT_MIN_SIZE = 14;
  const SPEED_START = 220;
  const SPEED_FULL = 1500;
  const RELEASE_MARGIN = 16;
  const RELEASE_HOLD = 90;
  const SNAP_POS_RATE = 15;
  const SNAP_SHAPE_RATE = 14;
  const FREE_SHAPE_RATE = 24;
  const RELEASE_RAMP = 320;

  let started = false;
  let canvas = null;
  let ctx = null;
  let ring = null;
  let dpr = 1;
  let raf = 0;
  let lastFrame = 0;
  let lastMove = 0;
  let lastEmit = 0;
  let target = { x: 0, y: 0 };
  let ringPos = { x: 0, y: 0 };
  let offset = { x: 0, y: 0 };
  let hasPointer = false;
  let particles = [];
  let colors = { accent: '#0f5f59', gold: '#a47b3c' };
  let reduced = false;
  let listenersBound = false;
  let cursorHidden = false;
  let hoverNode = null;
  let snapNode = null;
  let snapRadius = 0;
  let pointerStyle = {
    color: 'auto',
    restSize: DEFAULT_REST_SIZE,
    minSize: DEFAULT_MIN_SIZE,
    thickness: 1,
    brightness: 1.7,
    particles: true,
  };
  let ringShape = { w: DEFAULT_REST_SIZE, h: DEFAULT_REST_SIZE, r: DEFAULT_REST_SIZE / 2 };
  let shapeCache = { w: 0, h: 0, r: 0 };
  let mode = 'free';
  let releaseAt = 0;
  let releaseStarted = 0;
  let speed = 0;
  let lastSampleAt = 0;
  let lastSampleX = 0;
  let lastSampleY = 0;

  function currentColors() {
    const style = getComputedStyle(document.documentElement);
    colors.accent = style.getPropertyValue('--wk-accent').trim() || '#0f5f59';
    colors.gold = style.getPropertyValue('--wk-gold').trim() || '#a47b3c';
  }

  function applyStyle(settings) {
    const source = (settings && settings.pointerStyle) || (WK.settings && WK.settings.current && WK.settings.current.pointerStyle) || {};
    const restSize = Math.min(48, Math.max(16, Number(source.restSize) || DEFAULT_REST_SIZE));
    const minSize = Math.min(restSize, Math.max(8, Number(source.minSize) || DEFAULT_MIN_SIZE));
    pointerStyle = {
      color: source.color === 'auto' || (typeof source.color === 'string' && /^#[0-9a-f]{6}$/i.test(source.color)) ? String(source.color).toLowerCase() : 'auto',
      restSize,
      minSize,
      thickness: Math.min(4, Math.max(1, Number(source.thickness) || 1)),
      brightness: Math.min(2.4, Math.max(1, Number(source.brightness) || 1.7)),
      particles: source.particles !== false,
    };
    currentColors();
    if (pointerStyle.color !== 'auto') colors.accent = pointerStyle.color;
    if (ring) {
      ring.style.setProperty('--wk-pointer-color', pointerStyle.color === 'auto' ? 'var(--wk-accent)' : pointerStyle.color);
      ring.style.setProperty('--wk-pointer-thickness', `${pointerStyle.thickness}px`);
    }
  }

  function onAppearance(event) {
    applyStyle(event && event.detail);
  }

  function sampleSpeed(x, y, now) {
    if (!lastSampleAt) {
      lastSampleAt = now;
      lastSampleX = x;
      lastSampleY = y;
      return;
    }
    const dt = Math.max(4, now - lastSampleAt);
    const distance = Math.hypot(x - lastSampleX, y - lastSampleY);
    const instant = (distance / dt) * 1000;
    speed += (instant - speed) * 0.35;
    lastSampleAt = now;
    lastSampleX = x;
    lastSampleY = y;
  }

  function speedFactor() {
    const t = Math.min(1, Math.max(0, (speed - SPEED_START) / (SPEED_FULL - SPEED_START)));
    return t * t * (3 - 2 * t);
  }

  function resize() {
    if (!canvas) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(window.innerWidth * dpr));
    canvas.height = Math.max(1, Math.round(window.innerHeight * dpr));
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawn(x, y, count, burst = false) {
    if (!pointerStyle.particles) return;
    for (let i = 0; i < count; i += 1) {
      const angle = burst ? Math.random() * Math.PI * 2 : Math.PI * 0.5 + (Math.random() - 0.5) * 1.1;
      const speed = burst ? 50 + Math.random() * 150 : 10 + Math.random() * 46;
      particles.push({
        x: x + (Math.random() - 0.5) * 5,
        y: y + (Math.random() - 0.5) * 5,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        ttl: (burst ? 520 : 360) + Math.random() * 360,
        size: (burst ? 1.4 : 0.9) + Math.random() * 2.2,
        color: Math.random() < 0.78 ? colors.accent : colors.gold,
      });
    }
    if (particles.length > 110) particles.splice(0, particles.length - 110);
  }

  function draw(now, dt) {
    if (!ctx || !canvas) return;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    const alive = [];
    for (const p of particles) {
      p.life += dt;
      if (p.life >= p.ttl) continue;
      const drag = Math.pow(0.32, dt / 1000);
      p.vx *= drag;
      p.vy *= drag;
      p.vy += 14 * (dt / 1000);
      p.x += p.vx * (dt / 1000);
      p.y += p.vy * (dt / 1000);
      const progress = p.life / p.ttl;
      const alpha = (1 - progress) * (1 - progress) * 0.92;
      const radius = Math.max(0.35, p.size * (1 - progress * 0.62));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha * 0.22;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius * 2.6, 0, Math.PI * 2);
      ctx.fill();
      alive.push(p);
    }
    particles = alive;
    ctx.globalAlpha = 1;
  }

  function applyShapeCache() {
    if (!ring) return;
    const w = Math.max(8, Math.round(ringShape.w * 10) / 10);
    const h = Math.max(8, Math.round(ringShape.h * 10) / 10);
    const r = Math.max(0, Math.round(ringShape.r * 10) / 10);
    if (w === shapeCache.w && h === shapeCache.h && r === shapeCache.r) return;
    shapeCache = { w, h, r };
    ring.style.setProperty('--wk-pointer-w', `${w}px`);
    ring.style.setProperty('--wk-pointer-h', `${h}px`);
    ring.style.setProperty('--wk-pointer-r', `${r}px`);
  }

  function wake() {
    lastMove = performance.now();
    if (!raf) {
      lastFrame = 0;
      raf = requestAnimationFrame(tick);
    }
  }

  function activateCursor() {
    if (cursorHidden) return;
    cursorHidden = true;
    document.documentElement.classList.add(CURSOR_CLASS);
  }

  function releaseCursor() {
    if (!cursorHidden) return;
    cursorHidden = false;
    document.documentElement.classList.remove(CURSOR_CLASS);
  }

  function interactive(node) {
    return node instanceof Element ? node.closest(INTERACTIVE) : null;
  }

  function snapCandidate(node) {
    if (!(node instanceof Element)) return null;
    const el = node.closest(SNAP_SELECTOR);
    if (!el) return null;
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') return null;
    const rect = el.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) return null;
    if (rect.width > SNAP_MAX_WIDTH || rect.height > SNAP_MAX_HEIGHT) return null;
    return el;
  }

  function snapBox(node) {
    const rect = node.getBoundingClientRect();
    if (node.matches && node.matches('.wk-nav-link')) {
      const h = Math.max(8, rect.height - 8);
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
        w: Math.max(8, rect.width + 20),
        h,
        r: h / 2,
      };
    }
    const pad = SNAP_PAD;
    const w = rect.width + pad * 2;
    const h = rect.height + pad * 2;
    const base = parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0;
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      w,
      h,
      r: Math.min(w / 2, h / 2, base + pad),
    };
  }

  function withinMagnet(node) {
    if (!node || !node.isConnected) return false;
    const box = snapBox(node);
    return (
      Math.abs(target.x - box.x) <= box.w / 2 + RELEASE_MARGIN &&
      Math.abs(target.y - box.y) <= box.h / 2 + RELEASE_MARGIN
    );
  }

  function enterSnap(node, now) {
    if (!ring) return;
    const box = snapBox(node);
    offset.x = ringPos.x - box.x;
    offset.y = ringPos.y - box.y;
    snapNode = node;
    snapRadius = box.r;
    mode = 'snap';
    releaseAt = 0;
    releaseStarted = 0;
    ring.classList.add('is-snap');
  }

  function beginRelease(now) {
    if (!ring) return;
    offset.x = ringPos.x - target.x;
    offset.y = ringPos.y - target.y;
    mode = 'release';
    releaseStarted = now;
    releaseAt = 0;
    snapNode = null;
    snapRadius = 0;
    ring.classList.remove('is-snap');
  }

  function updateSnapFromNode(node, now) {
    const next = snapCandidate(node);
    if (next) {
      releaseAt = 0;
      if (next !== snapNode || mode !== 'snap') enterSnap(next, now);
      return;
    }
    if (snapNode) {
      if (withinMagnet(snapNode)) releaseAt = 0;
      else if (!releaseAt) releaseAt = now + RELEASE_HOLD;
    }
  }

  function syncTarget(event, now = performance.now()) {
    target.x = event.clientX;
    target.y = event.clientY;
    sampleSpeed(target.x, target.y, now);
    if (!hasPointer) {
      hasPointer = true;
      ringPos.x = target.x;
      ringPos.y = target.y;
      offset.x = 0;
      offset.y = 0;
    }
    const node = event.target instanceof Element ? event.target : null;
    hoverNode = interactive(node);
    if (ring) {
      ring.classList.toggle('is-hover', Boolean(hoverNode));
    }
    updateSnapFromNode(node, now);
    activateCursor();
  }

  function releaseRate(now) {
    const ramp = Math.min(1, Math.max(0, (now - releaseStarted) / RELEASE_RAMP));
    return 3.5 + 8.5 * ramp;
  }

  function releaseShapeRate(now) {
    const ramp = Math.min(1, Math.max(0, (now - releaseStarted) / RELEASE_RAMP));
    return 4 + 8 * ramp;
  }

  function tick(now) {
    if (!ring) return;
    const dt = Math.min(34, lastFrame ? now - lastFrame : 16);
    lastFrame = now;
    const idle = now - lastMove;
    if (hasPointer && idle > 80) speed *= Math.exp(-dt / 100);
    const fast = speedFactor();
    ring.classList.toggle('is-moving', fast > 0.08);

    if (mode === 'snap' && snapNode) {
      if (!snapNode.isConnected) {
        beginRelease(now);
      } else if (releaseAt && now >= releaseAt) {
        if (withinMagnet(snapNode)) releaseAt = 0;
        else beginRelease(now);
      }
    }

    let anchorX = target.x;
    let anchorY = target.y;
    const baseSize = pointerStyle.restSize + (pointerStyle.minSize - pointerStyle.restSize) * fast;
    let desiredW = baseSize;
    let desiredH = baseSize;
    let desiredR = baseSize / 2;

    if (mode === 'snap' && snapNode) {
      const box = snapBox(snapNode);
      if (box.w >= 8 && box.h >= 8) {
        desiredW = box.w;
        desiredH = box.h;
        desiredR = box.r;
        anchorX = box.x;
        anchorY = box.y;
      } else {
        beginRelease(now);
      }
    }

    if (mode === 'free') {
      offset.x = 0;
      offset.y = 0;
      ringPos.x = anchorX;
      ringPos.y = anchorY;
    } else {
      const posRate = mode === 'snap' ? SNAP_POS_RATE : releaseRate(now);
      const posDecay = Math.exp((-posRate * dt) / 1000);
      offset.x *= posDecay;
      offset.y *= posDecay;
      ringPos.x = anchorX + offset.x;
      ringPos.y = anchorY + offset.y;
    }

    const shapeRate = mode === 'snap' ? SNAP_SHAPE_RATE : mode === 'release' ? releaseShapeRate(now) : FREE_SHAPE_RATE;
    const shapeEase = 1 - Math.exp((-shapeRate * dt) / 1000);
    ringShape.w += (desiredW - ringShape.w) * shapeEase;
    ringShape.h += (desiredH - ringShape.h) * shapeEase;
    ringShape.r += (desiredR - ringShape.r) * shapeEase;
    applyShapeCache();

    ring.style.transform = `translate3d(${ringPos.x}px, ${ringPos.y}px, 0) translate(-50%, -50%)`;
    ring.style.opacity = hasPointer ? '1' : '0';
    const bright = 1 + (pointerStyle.brightness - 1) * fast;
    const saturation = 1 + 0.2 * fast;
    const pressed = ring.classList.contains('is-pressed');
    ring.style.filter = `brightness(${(pressed ? bright * 1.1 : bright).toFixed(3)}) saturate(${(pressed ? saturation * 1.1 : saturation).toFixed(3)})`;

    draw(now, dt);

    if (mode === 'release' && Math.hypot(offset.x, offset.y) < 0.5) {
      mode = 'free';
      offset.x = 0;
      offset.y = 0;
      ringPos.x = target.x;
      ringPos.y = target.y;
    }

    const offsetDist = Math.hypot(offset.x, offset.y);
    const shapeDiff = Math.abs(desiredW - ringShape.w) + Math.abs(desiredH - ringShape.h) + Math.abs(desiredR - ringShape.r);
    const stillAnimating = mode === 'release' || releaseAt > 0 || offsetDist > 0.5 || shapeDiff > 0.5;
    const keepGoing = (hasPointer && (idle < 1600 || stillAnimating)) || particles.length > 0;
    if (keepGoing) {
      raf = requestAnimationFrame(tick);
    } else {
      raf = 0;
      ring.classList.remove('is-moving');
      if (!hasPointer) ring.style.opacity = '0';
      if (ctx) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
  }

  function onMove(event) {
    if (!started || event.pointerType === 'touch') return;
    syncTarget(event);
    wake();
    const now = performance.now();
    if (now - lastEmit > 26) {
      lastEmit = now;
      spawn(target.x, target.y, 1 + (Math.random() < 0.35 ? 1 : 0));
    }
  }

  function onDown(event) {
    if (!started || event.pointerType === 'touch') return;
    syncTarget(event);
    if (ring) {
      ring.classList.add('is-pressed');
      spawn(target.x, target.y, 14, true);
    }
    wake();
  }

  function onUp() {
    if (!started) return;
    if (ring) ring.classList.remove('is-pressed');
  }

  function onLeave() {
    if (!started) return;
    hasPointer = false;
    hoverNode = null;
    snapNode = null;
    snapRadius = 0;
    mode = 'free';
    releaseAt = 0;
    releaseStarted = 0;
    offset.x = 0;
    offset.y = 0;
    speed = 0;
    lastSampleAt = 0;
    if (ring) {
      ring.classList.remove('is-hover', 'is-snap', 'is-pressed', 'is-moving');
      ring.style.opacity = '0';
    }
    releaseCursor();
  }

  function onScroll() {
    if (!started || !hasPointer) return;
    const now = performance.now();
    const node = document.elementFromPoint(target.x, target.y);
    if (node) {
      hoverNode = interactive(node);
      if (ring) ring.classList.toggle('is-hover', Boolean(hoverNode));
      updateSnapFromNode(node, now);
    }
    if (!raf) {
      lastFrame = 0;
      raf = requestAnimationFrame(tick);
    }
  }

  function bind() {
    if (listenersBound) return;
    listenersBound = true;
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointercancel', onUp, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    window.addEventListener('blur', onLeave);
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    document.addEventListener('wk:appearance', onAppearance);
  }

  function start() {
    if (started) return true;
    reduced = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (reduced || !fine || !document.body) return false;
    canvas = document.createElement('canvas');
    canvas.className = 'wk-pointer-fx';
    canvas.setAttribute('aria-hidden', 'true');
    ring = document.createElement('div');
    ring.className = 'wk-pointer-ring';
    ring.setAttribute('aria-hidden', 'true');
    document.body.append(canvas, ring);
    ctx = canvas.getContext('2d');
    applyStyle();
    ringShape = { w: pointerStyle.restSize, h: pointerStyle.restSize, r: pointerStyle.restSize / 2 };
    shapeCache = { w: 0, h: 0, r: 0 };
    mode = 'free';
    releaseAt = 0;
    releaseStarted = 0;
    offset.x = 0;
    offset.y = 0;
    speed = 0;
    lastSampleAt = 0;
    resize();
    bind();
    started = true;
    return true;
  }

  function stop() {
    started = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    hasPointer = false;
    particles = [];
    hoverNode = null;
    snapNode = null;
    snapRadius = 0;
    mode = 'free';
    releaseAt = 0;
    releaseStarted = 0;
    offset.x = 0;
    offset.y = 0;
    speed = 0;
    lastSampleAt = 0;
    releaseCursor();
    if (canvas) canvas.remove();
    if (ring) ring.remove();
    canvas = ctx = ring = null;
    ringShape = { w: pointerStyle.restSize, h: pointerStyle.restSize, r: pointerStyle.restSize / 2 };
    shapeCache = { w: 0, h: 0, r: 0 };
  }

  WK.pointerfx = { start, stop };
})();
