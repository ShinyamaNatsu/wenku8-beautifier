import fs from 'node:fs/promises';
import path from 'node:path';
import { VERIFY, delay, goto, launch, newPage, openPopup, setSettings, shot, useLocalFixtures } from './harness.mjs';

/**
 * 主题切换动效、无光晕磁吸光圈与页内设置面板回归。
 */
const OUT = path.join(VERIFY, 'verify-motion');
const PROFILE = path.join(VERIFY, 'motion-profile');
const BASE = 'https://www.wenku8.net';
await fs.rm(PROFILE, { recursive: true, force: true });
await fs.mkdir(PROFILE, { recursive: true });
await fs.mkdir(OUT, { recursive: true });
const results = [];
let failures = 0;
function check(name, pass, detail = '') {
  const ok = Boolean(pass);
  results.push({ name, pass: ok, detail: String(detail ?? '') });
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
}

const browser = await launch({ extension: true, profile: PROFILE });
try {
  const popup = await openPopup(browser);
  await setSettings(popup, { enabled: true, theme: 'light' });
  const page = await newPage(browser);
  await useLocalFixtures(page);
  await goto(page, `${BASE}/index.php`, { extension: true });
  await page.waitForFunction(() => Boolean(document.querySelector('.wk-home')), { timeout: 15000 });
  await delay(700);

  async function rectOf(selector) {
    return page.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        x: r.left + r.width / 2,
        y: r.top + r.height / 2,
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
        radius: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0,
      };
    }, selector);
  }

  async function snapState(selector) {
    return page.evaluate((sel) => {
      const ring = document.querySelector('.wk-pointer-ring');
      const el = document.querySelector(sel);
      const rr = ring.getBoundingClientRect();
      const er = el.getBoundingClientRect();
      const role = (node) => parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0;
      return {
        classes: ring.className,
        ring: { x: rr.left + rr.width / 2, y: rr.top + rr.height / 2, width: rr.width, height: rr.height, radius: role(ring) },
        target: { x: er.left + er.width / 2, y: er.top + er.height / 2, width: er.width, height: er.height, radius: role(el) },
        targetCursor: getComputedStyle(el).cursor,
      };
    }, selector);
  }

  const initial = await page.evaluate(() => ({
    fine: matchMedia('(hover: hover) and (pointer: fine)').matches,
    reduce: matchMedia('(prefers-reduced-motion: reduce)').matches,
    canvas: Boolean(document.querySelector('.wk-pointer-fx')),
    ring: Boolean(document.querySelector('.wk-pointer-ring')),
    halo: Boolean(document.querySelector('.wk-pointer-halo')),
    canvasDisplay: document.querySelector('.wk-pointer-fx') ? getComputedStyle(document.querySelector('.wk-pointer-fx')).display : '',
    ringDisplay: document.querySelector('.wk-pointer-ring') ? getComputedStyle(document.querySelector('.wk-pointer-ring')).display : '',
    settingsButton: Boolean(document.querySelector('.wk-header [data-wk-settings-toggle]')),
    settingsAfterTheme: (() => {
      const theme = document.querySelector('.wk-header [data-wk-theme-toggle]');
      const settings = document.querySelector('.wk-header [data-wk-settings-toggle]');
      return Boolean(theme && settings && theme.nextElementSibling === settings);
    })(),
  }));
  check(
    '鼠标光圈已挂载且无光晕背景',
    initial.fine && !initial.reduce && initial.canvas && initial.ring && !initial.halo && initial.canvasDisplay !== 'none' && initial.ringDisplay !== 'none',
    JSON.stringify(initial)
  );
  check('设置按钮位于顶端深浅模式切换之后', initial.settingsButton && initial.settingsAfterTheme, JSON.stringify({ settingsButton: initial.settingsButton, settingsAfterTheme: initial.settingsAfterTheme }));

  // 慢速移动：光圈不应因为“动了”就立刻缩小。
  await page.mouse.move(30, 300);
  await delay(120);
  for (let i = 0; i < 5; i += 1) {
    await page.mouse.move(30, 303 + i * 3);
    await delay(40);
  }
  await delay(40);
  const slow = await page.evaluate(() => {
    const ring = document.querySelector('.wk-pointer-ring');
    const link = document.querySelector('.wk-header a, .wk-nav a, a');
    return {
      width: ring ? parseFloat(getComputedStyle(ring).width) : 0,
      filter: ring ? getComputedStyle(ring).filter : '',
      customCursor: document.documentElement.classList.contains('wk-custom-cursor'),
      bodyCursor: getComputedStyle(document.body).cursor,
      linkCursor: link ? getComputedStyle(link).cursor : '',
    };
  });
  check(
    '慢速移动时圆环保持大小，系统鼠标隐藏',
    slow.width > 24 && /brightness\(1(?:\.0+)?\)/.test(slow.filter) && slow.customCursor && slow.bodyCursor === 'none' && slow.linkCursor === 'none',
    JSON.stringify(slow)
  );

  // 快速移动：速度越高，光圈越小、越亮。
  for (let i = 0; i < 5; i += 1) {
    await page.mouse.move(30, 375 + i * 60);
    await delay(40);
  }
  await delay(70);
  const moving = await page.evaluate(() => {
    const ring = document.querySelector('.wk-pointer-ring');
    return {
      moving: ring ? ring.classList.contains('is-moving') : false,
      width: ring ? parseFloat(getComputedStyle(ring).width) : 0,
      filter: ring ? getComputedStyle(ring).filter : '',
    };
  });
  check(
    '高速移动时圆环缩小并提亮',
    moving.moving && moving.width < 20 && /brightness\(1\.[3-9]|brightness\([2-9]/.test(moving.filter),
    JSON.stringify(moving)
  );

  await delay(260);
  const rest = await page.evaluate(() => {
    const ring = document.querySelector('.wk-pointer-ring');
    return {
      moving: ring ? ring.classList.contains('is-moving') : false,
      width: ring ? parseFloat(getComputedStyle(ring).width) : 0,
      opacity: ring ? Number(ring.style.opacity) : 0,
      customCursor: document.documentElement.classList.contains('wk-custom-cursor'),
    };
  });
  check(
    '停止移动后圆环回到静止尺寸并保持可见',
    !rest.moving && rest.width > 24 && rest.opacity > 0.9 && rest.customCursor,
    JSON.stringify(rest)
  );

  await page.mouse.move(500, 520);
  await delay(60);
  await page.mouse.move(790, 430);
  await delay(180);
  const pointer = await page.evaluate(() => {
    const ring = document.querySelector('.wk-pointer-ring');
    const canvas = document.querySelector('.wk-pointer-fx');
    let pixels = 0;
    if (canvas) {
      const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      for (let i = 3; i < data.length; i += 4) if (data[i] > 0) pixels += 1;
    }
    return {
      ringOpacity: ring ? Number(ring.style.opacity) : 0,
      ringTransform: ring?.style.transform || '',
      haloes: document.querySelectorAll('.wk-pointer-halo').length,
      pixels,
    };
  });
  check(
    '鼠标粒子拖尾实际绘制且没有背景光晕',
    pointer.ringOpacity > 0.3 && /translate3d/.test(pointer.ringTransform) && pointer.haloes === 0 && pointer.pixels > 0,
    JSON.stringify(pointer)
  );

  // A：主按钮。进入后 55ms 应仍处于“要吸还没吸”的过渡中。
  const targetA = await rectOf('.wk-home-hero-actions .wk-btn-primary');
  const targetB = await rectOf('.wk-home-hero-actions .wk-btn:not(.wk-btn-primary)');
  if (!targetA || !targetB) {
    check('首页主按钮与次按钮存在', false, '找不到吸附目标');
  } else {
    await page.mouse.move(targetA.x, targetA.y);
    await delay(55);
    const midA = await snapState('.wk-home-hero-actions .wk-btn-primary');
    const expectedWidthA = midA.target.width + 8;
    const midDistance = Math.hypot(midA.ring.x - midA.target.x, midA.ring.y - midA.target.y);
    midA.expectedWidth = expectedWidthA;
    midA.midDistance = midDistance;
    check(
      '吸附有前置过程动画，不是瞬间吸上',
      /is-snap/.test(midA.classes) && midDistance > 10 && midA.ring.width < expectedWidthA - 20,
      JSON.stringify(midA)
    );

    await delay(430);
    const settledA = await snapState('.wk-home-hero-actions .wk-btn-primary');
    const expected = { w: settledA.target.width + 8, h: settledA.target.height + 8, r: Math.min((settledA.target.width + 8) / 2, (settledA.target.height + 8) / 2, settledA.target.radius + 4) };
    const matchesA =
      /is-snap/.test(settledA.classes) &&
      Math.abs(settledA.ring.width - expected.w) < 2 &&
      Math.abs(settledA.ring.height - expected.h) < 2 &&
      Math.abs(settledA.ring.radius - expected.r) < 2 &&
      Math.hypot(settledA.ring.x - settledA.target.x, settledA.ring.y - settledA.target.y) < 2 &&
      settledA.targetCursor === 'none';
    check('吸附完成后圆环匹配按钮尺寸与圆角', matchesA, JSON.stringify({ ...settledA, expected }));

    // 两个按钮间隔 10px。先到间隙：应仍保持吸附，再进入 B 时应直接丝滑过渡。
    const gapX = (targetA.right + targetB.left) / 2;
    const gapY = targetA.y;
    await page.mouse.move(gapX, gapY);
    await delay(35);
    const gap = await page.evaluate(() => {
      const ring = document.querySelector('.wk-pointer-ring');
      return { classes: ring.className, ringTransform: ring.style.transform };
    });
    check('快速跨过按钮间隙时仍保持吸附而不掉回指针', /is-snap/.test(gap.classes), JSON.stringify({ gapX, gapY, ...gap }));

    await page.mouse.move(targetB.x, targetB.y);
    await delay(55);
    const midB = await snapState('.wk-home-hero-actions .wk-btn:not(.wk-btn-primary)');
    const expectedWidthB = midB.target.width + 8;
    check(
      '相邻按钮之间直接平滑过渡',
      /is-snap/.test(midB.classes) && Math.hypot(midB.ring.x - midB.target.x, midB.ring.y - midB.target.y) > 8 && Math.abs(midB.ring.width - expectedWidthB) > 8,
      JSON.stringify({ ...midB, expectedWidthB })
    );
    await delay(430);
    const settledB = await snapState('.wk-home-hero-actions .wk-btn:not(.wk-btn-primary)');
    check(
      '到达第二个按钮后完成吸附',
      /is-snap/.test(settledB.classes) && Math.hypot(settledB.ring.x - settledB.target.x, settledB.ring.y - settledB.target.y) < 2 && Math.abs(settledB.ring.width - (settledB.target.width + 8)) < 2,
      JSON.stringify(settledB)
    );
  }

  // 离开按钮：先停留片刻，再慢速回拉；不会一离开就瞬移回指针。
  await page.mouse.move(30, 600);
  await delay(45);
  const hold = await page.evaluate(() => {
    const ring = document.querySelector('.wk-pointer-ring');
    return { classes: ring.className, transform: ring.style.transform };
  });
  check('离开按钮时保留短暂吸附', /is-snap/.test(hold.classes), JSON.stringify(hold));
  await delay(210);
  const leaving = await page.evaluate(() => {
    const ring = document.querySelector('.wk-pointer-ring');
    return {
      classes: ring.className,
      transform: ring.style.transform,
      width: parseFloat(getComputedStyle(ring).width),
    };
  });
  check('离开后缓慢回拉而不是瞬间复位', !/is-snap/.test(leaving.classes) && leaving.width > 26, JSON.stringify(leaving));
  await delay(1000);
  const released = await page.evaluate(() => {
    const ring = document.querySelector('.wk-pointer-ring');
    const rr = ring.getBoundingClientRect();
    return {
      classes: ring.className,
      x: rr.left + rr.width / 2,
      y: rr.top + rr.height / 2,
      width: rr.width,
      pointerX: 30,
      pointerY: 600,
    };
  });
  check(
    '释放动画最终回到指针与圆形',
    Math.hypot(released.x - 30, released.y - 600) < 2 && Math.abs(released.width - 26) < 1.5,
    JSON.stringify(released)
  );

  await page.click('[data-wk-theme-toggle]');
  const wave = await page.evaluate(() => ({
    theme: document.documentElement.getAttribute('data-wk-theme'),
    fallbackClass: document.documentElement.classList.contains('wk-theme-fallback'),
    fx: document.querySelectorAll('.wk-theme-fx').length,
    washes: document.querySelectorAll('.wk-theme-wash').length,
    waves: document.querySelectorAll('.wk-theme-wave').length,
    glow: document.querySelectorAll('.wk-theme-glow').length,
    animations: document.getAnimations().map((a) => a.animationName || a.transitionProperty).filter((name) => /^wk-theme/.test(name || '')),
    totalAnimations: document.getAnimations().length,
  }));
  check(
    '主题切换改为轻量波环与柔光罩',
    wave.theme === 'dark' && !wave.fallbackClass && wave.fx === 1 && wave.washes === 1 && wave.waves === 2 && wave.glow === 0 && wave.animations.includes('wk-theme-wash') && wave.animations.includes('wk-theme-wave') && wave.totalAnimations < 80,
    JSON.stringify(wave)
  );
  await shot(page, OUT, 'theme-fx.png');
  await delay(900);
  const done = await page.evaluate(() => ({
    fallbackClass: document.documentElement.classList.contains('wk-theme-fallback'),
    fx: document.querySelectorAll('.wk-theme-fx').length,
    theme: document.documentElement.getAttribute('data-wk-theme'),
  }));
  check('主题动画结束后清理浮层并保持深色主题', !done.fallbackClass && done.fx === 0 && done.theme === 'dark', JSON.stringify(done));

  // 页内设置面板。
  await page.click('[data-wk-settings-toggle]');
  await delay(280);
  const panel = await page.evaluate(() => {
    const layer = document.querySelector('#wk-settings-layer');
    const sheet = document.querySelector('.wk-settings-sheet');
    const pointer = document.querySelector('#wk-settings-pointer');
    const themeBtn = document.querySelector('[data-wk-settings-theme].is-active');
    return {
      layer: Boolean(layer),
      open: Boolean(layer && layer.classList.contains('is-open')),
      ariaHidden: layer ? layer.getAttribute('aria-hidden') : 'missing',
      role: sheet ? sheet.getAttribute('role') : '',
      pointerChecked: pointer ? pointer.getAttribute('aria-checked') : '',
      theme: themeBtn ? themeBtn.dataset.wkSettingsTheme : '',
      focusInside: Boolean(layer && layer.contains(document.activeElement)),
      expanded: document.querySelector('.wk-header [data-wk-settings-toggle]')?.getAttribute('aria-expanded'),
    };
  });
  check(
    '页内设置面板打开并展示当前状态',
    panel.layer && panel.open && panel.ariaHidden === null && panel.role === 'dialog' && panel.pointerChecked === 'true' && panel.theme === 'dark' && panel.focusInside && panel.expanded === 'true',
    JSON.stringify(panel)
  );
  await shot(page, OUT, 'settings-panel.png');

  const customUi = await page.evaluate(() => ({
    fonts: Array.from(document.querySelectorAll('[data-wk-settings-font]')).map((btn) => btn.dataset.wkSettingsFont),
    color: Boolean(document.querySelector('#wk-settings-pointer-color')),
    rest: Boolean(document.querySelector('#wk-settings-pointer-rest')),
    fast: Boolean(document.querySelector('#wk-settings-pointer-min')),
    thickness: Boolean(document.querySelector('#wk-settings-pointer-thickness')),
    particles: Boolean(document.querySelector('#wk-settings-pointer-particles')),
    backup: Boolean(document.querySelector('[data-wk-backup-export]') && document.querySelector('[data-wk-backup-import]')),
  }));
  check(
    '设置面板提供光圈自定义、更多字体与数据备份',
    customUi.fonts.length === 6 && ['serif', 'sans', 'kai', 'fang', 'round', 'mono'].every((font) => customUi.fonts.includes(font)) && customUi.color && customUi.rest && customUi.fast && customUi.thickness && customUi.particles && customUi.backup,
    JSON.stringify(customUi)
  );

  await page.evaluate(() => {
    const font = document.querySelector('[data-wk-settings-font="fang"]');
    if (font) font.click();
    const color = document.querySelector('#wk-settings-pointer-color');
    if (color) {
      color.value = '#ff5500';
      color.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
  await delay(180);
  const customApplied = await page.evaluate(() => {
    const ring = document.querySelector('.wk-pointer-ring');
    return {
      fontActive: Boolean(document.querySelector('[data-wk-settings-font="fang"].is-active')),
      border: ring ? getComputedStyle(ring).borderTopColor : '',
    };
  });
  const customStored = await popup.evaluate(async () => {
    const stored = (await chrome.storage.local.get('wk8.settings'))['wk8.settings'] || {};
    return {
      font: stored.reader && stored.reader.font,
      color: stored.pointerStyle && stored.pointerStyle.color,
    };
  });
  customApplied.font = customStored.font;
  customApplied.color = customStored.color;
  check(
    '更多字体与光圈自定义颜色实时生效',
    customApplied.font === 'fang' && customApplied.fontActive && customApplied.color === '#ff5500' && customApplied.border === 'rgb(255, 85, 0)',
    JSON.stringify(customApplied)
  );

  await page.click('#wk-settings-pointer');
  await delay(500);
  const off = await page.evaluate(() => {
    const link = document.querySelector('.wk-header a, .wk-nav a, a');
    return {
      fx: document.querySelectorAll('.wk-pointer-fx, .wk-pointer-ring, .wk-pointer-halo').length,
      customCursor: document.documentElement.classList.contains('wk-custom-cursor'),
      linkCursor: link ? getComputedStyle(link).cursor : '',
      panelOpen: document.querySelector('#wk-settings-layer')?.classList.contains('is-open'),
    };
  });
  const offStored = await popup.evaluate(async () => (await chrome.storage.local.get('wk8.settings'))['wk8.settings']?.pointer);
  check('面板关闭鼠标光圆后动效消失并恢复系统鼠标', off.fx === 0 && !off.customCursor && off.linkCursor !== 'none' && off.panelOpen && offStored === false, JSON.stringify({ ...off, storedPointer: offStored }));

  await page.click('#wk-settings-pointer');
  await delay(450);
  await page.mouse.move(860, 470);
  await delay(100);
  const on = await page.evaluate(() => ({
    canvas: Boolean(document.querySelector('.wk-pointer-fx')),
    ring: Boolean(document.querySelector('.wk-pointer-ring')),
    halo: Boolean(document.querySelector('.wk-pointer-halo')),
    customCursor: document.documentElement.classList.contains('wk-custom-cursor'),
  }));
  const onStored = await popup.evaluate(async () => (await chrome.storage.local.get('wk8.settings'))['wk8.settings']?.pointer);
  check('面板重新打开鼠标光圆后动效恢复', on.canvas && on.ring && !on.halo && on.customCursor && onStored === true, JSON.stringify({ ...on, storedPointer: onStored }));

  await page.keyboard.press('Escape');
  await delay(260);
  const closed = await page.evaluate(() => {
    const layer = document.querySelector('#wk-settings-layer');
    const active = document.activeElement;
    const trigger = document.querySelector('.wk-header [data-wk-settings-toggle]');
    return {
      open: Boolean(layer && layer.classList.contains('is-open')),
      ariaHidden: layer ? layer.getAttribute('aria-hidden') : 'missing',
      focusReturned: Boolean(trigger && active === trigger),
      expanded: trigger ? trigger.getAttribute('aria-expanded') : '',
    };
  });
  check('设置面板 Escape 关闭并归还焦点', !closed.open && closed.ariaHidden === 'true' && closed.focusReturned && closed.expanded === 'false', JSON.stringify(closed));

  const navLink = await page.evaluate(() => {
    const el = Array.from(document.querySelectorAll('.wk-nav-link')).find((node) => node.textContent.trim() === '书库') || document.querySelector('.wk-nav-link');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, width: r.width, height: r.height };
  });
  if (navLink) {
    await page.mouse.move(navLink.x, navLink.y);
    await page
      .waitForFunction(
        (point) => {
          const ring = document.querySelector('.wk-pointer-ring');
          if (!ring) return false;
          const r = ring.getBoundingClientRect();
          return Math.hypot(r.left + r.width / 2 - point.x, r.top + r.height / 2 - point.y) < 1.5;
        },
        { timeout: 2500 },
        navLink
      )
      .catch(() => {});
    await delay(100);
    const navSnap = await page.evaluate(() => {
      const ring = document.querySelector('.wk-pointer-ring');
      const rr = ring.getBoundingClientRect();
      return { width: rr.width, height: rr.height, cx: rr.left + rr.width / 2, cy: rr.top + rr.height / 2 };
    });
    check(
      '顶部导航吸附框匹配可见胶囊尺寸',
      Math.abs(navSnap.width - (navLink.width + 20)) < 2 &&
        Math.abs(navSnap.height - (navLink.height - 8)) < 2 &&
        Math.hypot(navSnap.cx - navLink.x, navSnap.cy - navLink.y) < 2,
      JSON.stringify({ navLink, navSnap, expected: { width: navLink.width + 20, height: navLink.height - 8 } })
    );
  }

  const ownWarnings = browser.__wkErrors.filter((line) => /\[纸间\]/.test(line));
  check('没有纸间自身的运行时报错', ownWarnings.length === 0, ownWarnings.join(' || '));

  console.log(`\n结果：${results.length - failures}/${results.length} 通过，失败 ${failures}`);
  await fs.writeFile(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), failures, results, diagnostics: browser.__wkErrors }, null, 2));
  await fs.writeFile(path.join(OUT, 'results.md'), ['# 纸间 · 鼠标与主题动效回归', '', ...results.map((r) => `- ${r.pass ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ' — ' + r.detail : ''}`), '', `失败：${failures}`].join('\n'));
} catch (error) {
  failures += 1;
  console.error('VERIFY MOTION FAILED:', error);
  try {
    await fs.writeFile(path.join(OUT, 'failure.txt'), String(error && error.stack ? error.stack : error));
  } catch (_) {
    /* ignore */
  }
  process.exitCode = 1;
} finally {
  await browser.close();
  if (failures > 0) process.exitCode = 1;
}
