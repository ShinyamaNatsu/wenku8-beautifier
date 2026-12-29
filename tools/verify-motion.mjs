import fs from 'node:fs/promises';
import path from 'node:path';
import { VERIFY, delay, goto, launch, newPage, openPopup, setSettings, shot, useLocalFixtures } from './harness.mjs';

/**
 * 鼠标光圆（独立开关、系统鼠标隐藏、移动缩小增亮、可交互吸附）与主题切换波环回归。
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

  const initial = await page.evaluate(() => ({
    fine: matchMedia('(hover: hover) and (pointer: fine)').matches,
    reduce: matchMedia('(prefers-reduced-motion: reduce)').matches,
    canvas: Boolean(document.querySelector('.wk-pointer-fx')),
    ring: Boolean(document.querySelector('.wk-pointer-ring')),
    halo: Boolean(document.querySelector('.wk-pointer-halo')),
    canvasDisplay: document.querySelector('.wk-pointer-fx') ? getComputedStyle(document.querySelector('.wk-pointer-fx')).display : '',
    ringDisplay: document.querySelector('.wk-pointer-ring') ? getComputedStyle(document.querySelector('.wk-pointer-ring')).display : '',
  }));
  check(
    '鼠标移动动画已挂载且不被页面隐藏',
    initial.fine && !initial.reduce && initial.canvas && initial.ring && initial.halo && initial.canvasDisplay !== 'none' && initial.ringDisplay !== 'none',
    JSON.stringify(initial)
  );

  // 连续快速移动，保持 is-moving 状态。
  for (let i = 0; i < 5; i += 1) {
    await page.mouse.move(480 + i * 50, 520);
    await delay(40);
  }
  const moving = await page.evaluate(() => {
    const ring = document.querySelector('.wk-pointer-ring');
    const link = document.querySelector('.wk-header a, .wk-nav a, a');
    return {
      moving: ring ? ring.classList.contains('is-moving') : false,
      width: ring ? parseFloat(getComputedStyle(ring).width) : 0,
      filter: ring ? getComputedStyle(ring).filter : '',
      customCursor: document.documentElement.classList.contains('wk-custom-cursor'),
      bodyCursor: getComputedStyle(document.body).cursor,
      linkCursor: link ? getComputedStyle(link).cursor : '',
    };
  });
  check(
    '移动时圆环缩小并提亮，系统鼠标隐藏',
    moving.moving && moving.width < 20 && /brightness\(1\.[1-9]|brightness\([2-9]/.test(moving.filter) && moving.customCursor && moving.bodyCursor === 'none' && moving.linkCursor === 'none',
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
    const halo = document.querySelector('.wk-pointer-halo');
    const canvas = document.querySelector('.wk-pointer-fx');
    let pixels = 0;
    if (canvas) {
      const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      for (let i = 3; i < data.length; i += 4 * 97) if (data[i] > 0) pixels += 1;
    }
    return {
      ringOpacity: ring ? Number(ring.style.opacity) : 0,
      ringTransform: ring?.style.transform || '',
      haloOpacity: halo ? Number(halo.style.opacity) : 0,
      pixels,
    };
  });
  check(
    '鼠标跟随光环与粒子拖尾实际绘制',
    pointer.ringOpacity > 0.3 && /translate3d/.test(pointer.ringTransform) && pointer.haloOpacity > 0 && pointer.pixels > 0,
    JSON.stringify(pointer)
  );

  // 吸附到首页的胶囊按钮（取对应元素的尺寸与圆角）。
  const target = await page.evaluate(() => {
    const el = document.querySelector('.wk-home-hero-actions .wk-btn') || document.querySelector('.wk-header [data-wk-theme-toggle]') || document.querySelector('[data-wk-theme-toggle]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, width: r.width, height: r.height, radius: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0 };
  });
  if (!target) {
    check('吸附目标存在', false, '未找到主题按钮');
  } else {
    await page.mouse.move(target.x, target.y);
    await delay(320);
    const snap = await page.evaluate(() => {
      const ring = document.querySelector('.wk-pointer-ring');
      const halo = document.querySelector('.wk-pointer-halo');
      const el = document.querySelector('.wk-home-hero-actions .wk-btn') || document.querySelector('.wk-header [data-wk-theme-toggle]') || document.querySelector('[data-wk-theme-toggle]');
      const rr = ring.getBoundingClientRect();
      const er = el.getBoundingClientRect();
      return {
        classes: ring.className,
        ringStyle: { display: getComputedStyle(ring).display, opacity: getComputedStyle(ring).opacity, zIndex: getComputedStyle(ring).zIndex, visibility: getComputedStyle(ring).visibility, opacityAttr: ring.style.opacity },
        ring: { x: rr.left + rr.width / 2, y: rr.top + rr.height / 2, width: rr.width, height: rr.height, radius: parseFloat(getComputedStyle(ring).borderTopLeftRadius) || 0 },
        target: { x: er.left + er.width / 2, y: er.top + er.height / 2, width: er.width, height: er.height, radius: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0 },
        haloOpacity: halo ? Number(halo.style.opacity) : 0,
        targetCursor: getComputedStyle(el).cursor,
      };
    });
    const expectedWidth = snap.target.width + 8;
    const expectedHeight = snap.target.height + 8;
    const expectedRadius = Math.min(expectedWidth / 2, expectedHeight / 2, snap.target.radius + 4);
    const matches =
      /is-snap/.test(snap.classes) &&
      /is-hover/.test(snap.classes) &&
      Math.abs(snap.ring.width - expectedWidth) < 2 &&
      Math.abs(snap.ring.height - expectedHeight) < 2 &&
      Math.abs(snap.ring.radius - expectedRadius) < 2 &&
      Math.hypot(snap.ring.x - snap.target.x, snap.ring.y - snap.target.y) < 2 &&
      snap.haloOpacity < 0.05 &&
      snap.targetCursor === 'none';
    check('悬停可交互按钮时圆环吸附为对应形状', matches, JSON.stringify(snap));
    await shot(page, OUT, 'pointer-snap.png');
  }

  await page.mouse.move(500, 500);
  await delay(80);
  await page.click('[data-wk-theme-toggle]');
  const wave = await page.evaluate(() => ({
    theme: document.documentElement.getAttribute('data-wk-theme'),
    fallback: document.documentElement.classList.contains('wk-theme-fallback'),
    fx: document.querySelectorAll('.wk-theme-fx').length,
    waves: document.querySelectorAll('.wk-theme-wave').length,
    glow: document.querySelectorAll('.wk-theme-glow').length,
    display: document.querySelector('.wk-theme-fx') ? getComputedStyle(document.querySelector('.wk-theme-fx')).display : '',
    animations: document.getAnimations().map((a) => a.animationName || a.transitionProperty).filter((name) => /^wk-theme/.test(name || '')),
  }));
  check(
    '主题切换触发扩散波环与颜色过渡',
    wave.theme === 'dark' && wave.fallback && wave.fx === 1 && wave.waves === 3 && wave.glow === 1 && wave.display !== 'none' && wave.animations.some((name) => /^wk-theme-wave$/.test(name)) && wave.animations.some((name) => /^wk-theme-glow$/.test(name)),
    JSON.stringify(wave)
  );
  await shot(page, OUT, 'theme-fx.png');
  await delay(1200);
  const done = await page.evaluate(() => ({
    fallback: document.documentElement.classList.contains('wk-theme-fallback'),
    fx: document.querySelectorAll('.wk-theme-fx').length,
    theme: document.documentElement.getAttribute('data-wk-theme'),
  }));
  check(
    '主题动画结束后清理浮层并保持深色主题',
    !done.fallback && done.fx === 0 && done.theme === 'dark',
    JSON.stringify(done)
  );
  await shot(page, OUT, 'dark-after-fx.png');

  // 开关：关闭后移除光圆并恢复系统鼠标。
  await popup.bringToFront();
  await delay(100);
  await popup.click('#pp-pointer');
  await delay(550);
  await page.bringToFront();
  await delay(120);
  const off = await page.evaluate(() => {
    const link = document.querySelector('.wk-header a, .wk-nav a, a');
    return {
      fx: document.querySelectorAll('.wk-pointer-fx, .wk-pointer-ring, .wk-pointer-halo').length,
      customCursor: document.documentElement.classList.contains('wk-custom-cursor'),
      linkCursor: link ? getComputedStyle(link).cursor : '',
    };
  });
  const offStored = await popup.evaluate(async () => (await chrome.storage.local.get('wk8.settings'))['wk8.settings']?.pointer);
  check(
    '关闭鼠标光圆后动效消失并恢复系统鼠标',
    off.fx === 0 && !off.customCursor && off.linkCursor !== 'none' && offStored === false,
    JSON.stringify({ ...off, storedPointer: offStored })
  );

  await popup.bringToFront();
  await delay(100);
  await popup.click('#pp-pointer');
  await delay(550);
  await page.bringToFront();
  await page.mouse.move(600, 600);
  await delay(100);
  const on = await page.evaluate(() => ({
    canvas: Boolean(document.querySelector('.wk-pointer-fx')),
    ring: Boolean(document.querySelector('.wk-pointer-ring')),
    halo: Boolean(document.querySelector('.wk-pointer-halo')),
    customCursor: document.documentElement.classList.contains('wk-custom-cursor'),
    cursor: getComputedStyle(document.body).cursor,
  }));
  const onStored = await popup.evaluate(async () => (await chrome.storage.local.get('wk8.settings'))['wk8.settings']?.pointer);
  check(
    '重新打开鼠标光圆后动效恢复',
    on.canvas && on.ring && on.halo && on.customCursor && on.cursor === 'none' && onStored === true,
    JSON.stringify({ ...on, storedPointer: onStored })
  );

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
