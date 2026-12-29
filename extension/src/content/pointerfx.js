/* 纸间 · 鼠标光圆：隐藏系统鼠标，用随动的圆环作为指针；悬停可交互元素时吸附成对应形状 */
(() => {
  'use strict';
  const WK = (window.WK = window.WK || {});
  const INTERACTIVE = 'a, button, [role="button"], input, select, textarea, summary, .wk-card, .wk-cat-card, .wk-book-cover, .wk-card-cover, .wk-cat-cover, .wk-toc-cover, .wk-explore-cover, .wk-shelf-book';
  const SNAP_SELECTOR = 'a, button, [role="button"], summary, select, input[type="button"], input[type="submit"], input[type="reset"], input[type="checkbox"], input[type="radio"], label[for]';
  const CURSOR_CLASS = 'wk-custom-cursor';
  const SNAP_PAD = 4;
  const SNAP_MAX_WIDTH = 460;
  const SNAP_MAX_HEIGHT = 200;
  const REST_SIZE = 26;
  const MOVE_SIZE = 14;
  const MOVE_HOLD = 140;

  let started = false;
  let canvas = null;
  let ctx = null;
  let halo = null;
  let ring = null;
  let dpr = 1;
  let raf = 0;
  let lastFrame = 0;
  let lastMove = 0;
  let lastEmit = 0;
  let target = { x: 0, y: 0 };
  let ringPos = { x: 0, y: 0 };
  let haloPos = { x: 0, y: 0 };
  let hasPointer = false;
  let particles = [];
  let colors = { accent: '#0f5f59', gold: '#a47b3c' };
  let reduced = false;
  let listenersBound = false;
  let cursorHidden = false;
  let hoverNode = null;
  let snapNode = null;
  let snapRadius = 0;
  let ringShape = { w: 0, h: 0, r: 0 };

  function currentColors() {
    const style = getComputedStyle(document.documentElement);
    colors.accent = style.getPropertyValue('--wk-accent').trim() || '#0f5f59';
    colors.gold = style.getPropertyValue('--wk-gold').trim() || '#a47b3c';
  }

  function resize() {
    if (!canvas) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(window.innerWidth * dpr));
    canvas.height = Math.max(1, Math.round(window.innerHeight * dpr));
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawn(x, y, count, burst = false) {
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

  function setRingShape(w, h, r) {
    if (!ring) return;
    const next = { w: Math.max(8, Math.round(w * 10) / 10), h: Math.max(8, Math.round(h * 10) / 10), r: Math.max(0, Math.round(r * 10) / 10) };
    if (next.w === ringShape.w && next.h === ringShape.h && next.r === ringShape.r) return;
    ringShape = next;
    ring.style.setProperty('--wk-pointer-w', `${next.w}px`);
    ring.style.setProperty('--wk-pointer-h', `${next.h}px`);
    ring.style.setProperty('--wk-pointer-r', `${next.r}px`);
  }

  function tick(now) {
    if (!halo || !ring) return;
    const dt = Math.min(34, lastFrame ? now - lastFrame : 16);
    lastFrame = now;
    const idle = now - lastMove;
    const moving = hasPointer && idle < MOVE_HOLD;
    ring.classList.toggle('is-moving', moving);

    let x = target.x;
    let y = target.y;
    let w = REST_SIZE;
    let h = REST_SIZE;
    let r = REST_SIZE / 2;
    if (snapNode) {
      if (!snapNode.isConnected) {
        snapNode = null;
        snapRadius = 0;
        ring.classList.remove('is-snap');
      } else {
        const rect = snapNode.getBoundingClientRect();
        if (rect.width < 8 || rect.height < 8) {
          snapNode = null;
          snapRadius = 0;
          ring.classList.remove('is-snap');
        } else {
          w = rect.width + SNAP_PAD * 2;
          h = rect.height + SNAP_PAD * 2;
          r = Math.min(w / 2, h / 2, snapRadius + SNAP_PAD);
          x = rect.left + rect.width / 2;
          y = rect.top + rect.height / 2;
        }
      }
    }
    if (!snapNode && moving) {
      w = MOVE_SIZE;
      h = MOVE_SIZE;
      r = MOVE_SIZE / 2;
    }
    setRingShape(w, h, r);

    ringPos.x = x;
    ringPos.y = y;
    const easeHalo = 1 - Math.pow(0.08, dt / 1000);
    haloPos.x += (x - haloPos.x) * easeHalo;
    haloPos.y += (y - haloPos.y) * easeHalo;
    ring.style.transform = `translate3d(${ringPos.x}px, ${ringPos.y}px, 0) translate(-50%, -50%)`;
    halo.style.transform = `translate3d(${haloPos.x}px, ${haloPos.y}px, 0) translate(-50%, -50%)`;
    ring.style.opacity = hasPointer ? '1' : '0';
    halo.style.opacity = hasPointer && !snapNode ? (moving ? '0.32' : '0.16') : '0';

    draw(now, dt);
    const keepGoing = (hasPointer && idle < 1600) || particles.length > 0;
    if (keepGoing) {
      raf = requestAnimationFrame(tick);
    } else {
      raf = 0;
      ring.classList.remove('is-moving');
      if (hasPointer) {
        ring.style.opacity = '1';
        halo.style.opacity = snapNode ? '0' : '0.16';
        if (!snapNode) setRingShape(REST_SIZE, REST_SIZE, REST_SIZE / 2);
      }
      if (ctx) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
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

  function syncTarget(event) {
    target.x = event.clientX;
    target.y = event.clientY;
    if (!hasPointer) {
      hasPointer = true;
      ringPos.x = haloPos.x = target.x;
      ringPos.y = haloPos.y = target.y;
    }
    const node = event.target instanceof Element ? event.target : null;
    hoverNode = interactive(node);
    const nextSnap = snapCandidate(node);
    if (nextSnap !== snapNode) {
      snapNode = nextSnap;
      snapRadius = snapNode ? parseFloat(getComputedStyle(snapNode).borderTopLeftRadius) || 0 : 0;
    }
    ring.classList.toggle('is-hover', Boolean(hoverNode));
    ring.classList.toggle('is-snap', Boolean(snapNode));
    activateCursor();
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
    if (ring) {
      ring.classList.remove('is-hover', 'is-snap', 'is-pressed', 'is-moving');
      ring.style.opacity = '0';
    }
    if (halo) halo.style.opacity = '0';
    releaseCursor();
  }

  function onScroll() {
    if (!started || !hasPointer) return;
    const node = document.elementFromPoint(target.x, target.y);
    if (node) {
      hoverNode = interactive(node);
      const nextSnap = snapCandidate(node);
      if (nextSnap !== snapNode) {
        snapNode = nextSnap;
        snapRadius = snapNode ? parseFloat(getComputedStyle(snapNode).borderTopLeftRadius) || 0 : 0;
      }
      if (ring) {
        ring.classList.toggle('is-hover', Boolean(hoverNode));
        ring.classList.toggle('is-snap', Boolean(snapNode));
      }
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
    document.addEventListener('wk:appearance', currentColors);
  }

  function start() {
    if (started) return true;
    reduced = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (reduced || !fine || !document.body) return false;
    canvas = document.createElement('canvas');
    canvas.className = 'wk-pointer-fx';
    canvas.setAttribute('aria-hidden', 'true');
    halo = document.createElement('div');
    halo.className = 'wk-pointer-halo';
    halo.setAttribute('aria-hidden', 'true');
    ring = document.createElement('div');
    ring.className = 'wk-pointer-ring';
    ring.setAttribute('aria-hidden', 'true');
    document.body.append(canvas, halo, ring);
    ctx = canvas.getContext('2d');
    currentColors();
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
    releaseCursor();
    if (canvas) canvas.remove();
    if (halo) halo.remove();
    if (ring) ring.remove();
    canvas = ctx = halo = ring = null;
    ringShape = { w: 0, h: 0, r: 0 };
  }

  WK.pointerfx = { start, stop };
})();
