import fs from 'node:fs/promises';
import path from 'node:path';
import { VERIFY, delay, goto, launch, newPage, openPopup, setSettings, shot, useLocalFixtures } from './harness.mjs';

/**
 * 阅读器自定义 / 本地章节进度 / 翻页样式回归（真实 Chrome + 本地真实章节夹具）。
 * 使用独立的 reader-profile，以免影响登录态和此前保存的章节进度。
 */
const OUT = path.join(VERIFY, 'verify-reader');
const PROFILE = path.join(VERIFY, 'reader-profile');
const BASE = 'https://www.wenku8.net';
const CHAPTER = '/novel/3/3057/184159.htm';
await fs.mkdir(OUT, { recursive: true });
const results = [];
let failures = 0;
function check(name, pass, detail = '') {
  const ok = Boolean(pass);
  results.push({ name, pass: ok, detail: String(detail ?? '') });
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
}

async function openPanel(page) {
  await page.bringToFront();
  await page.evaluate(() => window.scrollTo(0, 0));
  await delay(220);
  const visible = await page.evaluate(() => {
    const reader = document.querySelector('.wk-reader');
    return Boolean(reader && !reader.classList.contains('wk-bars-hidden'));
  });
  if (visible) await page.click('.wk-bar-aa');
  else await page.evaluate(() => document.querySelector('.wk-bar-aa')?.click());
  await delay(450);
}

async function closePanel(page) {
  await page.keyboard.press('Escape');
  await delay(450);
}

async function setRange(page, key, value) {
  await page.$eval(
    `[data-reader-range="${key}"]`,
    (el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    },
    value
  );
  await delay(350);
}

async function click(page, selector) {
  await page.click(selector);
  await delay(350);
}

await fs.rm(PROFILE, { recursive: true, force: true });
await fs.mkdir(PROFILE, { recursive: true });
const browser = await launch({ extension: true, profile: PROFILE });
try {
  const popup = await openPopup(browser);
  await setSettings(popup, {
    enabled: true,
    theme: 'light',
    reader: {
      theme: 'paper',
      font: 'serif',
      fontSize: 19,
      lineHeight: 2,
      width: 760,
      paragraphGap: 0.55,
      indent: true,
      indentSize: 2,
      align: 'justify',
      letterSpacing: 0.01,
      fontWeight: 400,
      autoHideBars: true,
      pageMode: 'scroll',
      pageTurn: 'slide',
    },
  });
  await popup.close();
  const page = await newPage(browser);
  await useLocalFixtures(page);

  // ---------- 新的自定义设置 ----------
  await goto(page, `${BASE}${CHAPTER}`, { extension: true });
  await openPanel(page);
  await shot(page, OUT, 'panel-top.png');
  const activity = await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('wk8.activity.v1') || 'null');
    const recent = data && Array.isArray(data.recent) ? data.recent[0] : null;
    const day = recent && recent.day;
    return {
      recent,
      dayCount: data && day && data.days && data.days[day] ? data.days[day].n : 0,
      total: data && data.days ? Object.values(data.days).reduce((sum, entry) => sum + (Number(entry.n) || 0), 0) : 0,
    };
  });
  check(
    '打开章节写入本地阅读足迹',
    Boolean(
      activity.recent &&
        activity.recent.bookId === '3057' &&
        activity.recent.chapterId === '184159' &&
        activity.recent.bookTitle &&
        activity.recent.chapterTitle &&
        /\/novel\/3\/3057\/184159\.htm$/.test(activity.recent.href) &&
        /^\d{4}-\d{2}-\d{2}$/.test(activity.recent.day) &&
        activity.dayCount === 1 &&
        activity.total === 1
    ),
    JSON.stringify(activity)
  );
  const panel = await page.evaluate(() => ({
    weights: Array.from(document.querySelectorAll('[data-reader-weight-value]')).map((b) => b.dataset.readerWeightValue),
    pageModes: Array.from(document.querySelectorAll('[data-reader-pagemode-value]')).map((b) => b.dataset.readerPagemodeValue),
    pageTurns: Array.from(document.querySelectorAll('[data-reader-pageturn-value]')).map((b) => b.dataset.readerPageturnValue),
    ranges: Array.from(document.querySelectorAll('[data-reader-range]')).map((el) => el.dataset.readerRange),
    toggles: Array.from(document.querySelectorAll('[data-reader-toggle]')).map((b) => b.dataset.readerToggle),
    animHidden: document.querySelector('[data-reader-pageanim-section]')?.hidden,
    hint: document.querySelector('[data-reader-hint]')?.textContent || '',
  }));
  check(
    '设置面板新增字重 / 字距 / 缩进量 / 自动隐藏 / 翻页控件',
    ['400', '500', '600'].every((v) => panel.weights.includes(v)) &&
      ['scroll', 'paged'].every((v) => panel.pageModes.includes(v)) &&
      ['slide', 'fade', 'none'].every((v) => panel.pageTurns.includes(v)) &&
      ['letterSpacing', 'indentSize'].every((v) => panel.ranges.includes(v)) &&
      panel.toggles.includes('autoHideBars'),
    JSON.stringify(panel)
  );
  check('滚动模式下翻页动画组默认隐藏且快捷键提示区分模式', panel.animHidden === true && panel.hint === '切换章节', JSON.stringify(panel));

  await setRange(page, 'letterSpacing', 0.08);
  await setRange(page, 'indentSize', 2.5);
  await click(page, '[data-reader-weight-value="600"]');
  await delay(300);
  const typography = await page.evaluate(() => {
    const article = document.querySelector('.wk-article');
    const p = document.querySelector('.wk-p');
    return {
      weight: document.querySelector('.wk-reader')?.dataset.readerWeight,
      fontWeight: getComputedStyle(article).fontWeight,
      indent: parseFloat(getComputedStyle(p).textIndent),
      letterSpacing: parseFloat(getComputedStyle(article).letterSpacing),
      fontActive: document.querySelector('[data-reader-weight-value="600"]')?.classList.contains('is-active'),
    };
  });
  check('字距滑块生效（0.08em）', Math.abs(typography.letterSpacing - 0.08 * 19) < 0.2, JSON.stringify(typography));
  check('首行缩进量滑块生效（2.5em）', Math.abs(typography.indent - 2.5 * 19) < 0.2, String(typography.indent));
  check('字重按钮切换生效（600）', typography.weight === '600' && typography.fontWeight === '600' && typography.fontActive);

  // autoHideBars 关闭后滚动不应收起工具栏
  await click(page, '[data-reader-toggle="autoHideBars"]');
  await closePanel(page);
  await page.evaluate(() => window.scrollTo(0, Math.max(700, document.documentElement.scrollHeight * 0.35)));
  await delay(550);
  const autoHideOff = await page.evaluate(() => document.querySelector('.wk-reader')?.classList.contains('wk-bars-hidden'));
  check('关闭自动隐藏后滚动不收起工具栏', autoHideOff === false);
  await page.evaluate(() => window.scrollTo(0, 0));
  await delay(250);

  // ---------- 分页阅读与翻页样式 ----------
  await openPanel(page);
  await click(page, '[data-reader-pagemode-value="paged"]');
  const pagedPanel = await page.evaluate(() => ({
    animHidden: document.querySelector('[data-reader-pageanim-section]')?.hidden,
    hint: document.querySelector('[data-reader-hint]')?.textContent || '',
  }));
  const pagedUiVisible = pagedPanel.animHidden === false && pagedPanel.hint === '翻页';
  await closePanel(page);
  await page.waitForFunction(() => /^\d+\/\d+$/.test(document.querySelector('.wk-bar-pct')?.textContent || ''), { timeout: 8000 }).catch(() => {});
  const paged1 = await page.evaluate(() => {
    const sheet = document.querySelector('.wk-reader-sheet');
    const viewport = document.querySelector('.wk-reader-viewport');
    return {
      mode: document.querySelector('.wk-reader')?.dataset.pageMode,
      bodyClass: document.body.classList.contains('wk-reader-paged'),
      pct: document.querySelector('.wk-bar-pct')?.textContent || '',
      viewportWidth: Math.round(viewport?.getBoundingClientRect().width || 0),
      sheetWidth: Math.round(sheet?.getBoundingClientRect().width || 0),
      overflow: viewport ? getComputedStyle(viewport).overflow : '',
      controls: getComputedStyle(document.querySelector('.wk-page-controls')).display,
      columns: getComputedStyle(sheet).columnWidth,
      transform: getComputedStyle(sheet).transform,
    };
  });
  const match = paged1.pct.match(/^(\d+)\/(\d+)$/);
  const pageTotal = match ? Number(match[2]) : 0;
  check('切换到左右分页并进入分页版式', paged1.mode === 'paged' && paged1.bodyClass && pagedUiVisible && pageTotal > 1 && paged1.controls !== 'none', JSON.stringify(paged1));
  check('分页视口只显示一页宽并裁剪相邻列', paged1.overflow === 'hidden' && Math.abs(paged1.viewportWidth - paged1.sheetWidth) <= 1 && paged1.columns !== 'auto', JSON.stringify(paged1));
  await shot(page, OUT, 'paged-default.png');

  // 逐页前进 + 键盘翻页
  const before1 = await page.evaluate(() => ({
    pct: document.querySelector('.wk-bar-pct')?.textContent || '',
    x: new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.wk-reader-sheet')).transform).m41,
  }));
  await page.click('.wk-page-next');
  await delay(450);
  const after1 = await page.evaluate(() => ({
    pct: document.querySelector('.wk-bar-pct')?.textContent || '',
    x: new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.wk-reader-sheet')).transform).m41,
    nextTitle: document.querySelector('.wk-page-next')?.title || '',
  }));
  check('点击下一页前进一页', after1.pct !== before1.pct && after1.x < before1.x - 100, JSON.stringify({ before1, after1 }));
  await page.keyboard.press('ArrowRight');
  await delay(450);
  const afterKey = await page.evaluate(() => document.querySelector('.wk-bar-pct')?.textContent || '');
  check('方向键在分页模式翻到下一页', afterKey !== after1.pct, `${after1.pct} → ${afterKey}`);

  // 验证三种翻页动画的实时行为（滑动 / 淡入 / 无动画）
  const styleChecks = {};
  for (const style of ['slide', 'fade', 'none']) {
    await openPanel(page);
    await click(page, `[data-reader-pageturn-value="${style}"]`);
    await closePanel(page);
    const pctBefore = await page.evaluate(() => document.querySelector('.wk-bar-pct')?.textContent || '');
    const isLast = await page.evaluate(() => {
      const parts = (document.querySelector('.wk-bar-pct')?.textContent || '').split('/').map(Number);
      return parts.length === 2 && parts[0] >= parts[1];
    });
    if (isLast) {
      // 到最后页时翻页按钮会变成“上一章”；这里用上一页保持在本章内。
      await page.click('.wk-page-prev');
    } else {
      await page.click('.wk-page-next');
    }
    const transition = await page.$eval('.wk-reader-sheet', (el) => ({
      transition: el.style.transition || '',
      opacity: el.style.opacity || '',
    }));
    await delay(450);
    const pctAfter = await page.evaluate(() => document.querySelector('.wk-bar-pct')?.textContent || '');
    styleChecks[style] = { transition, pctBefore, pctAfter };
  }
  check(
    '三种翻页动画都可选择且产生对应动效',
    styleChecks.slide.transition.transition.includes('transform') &&
      styleChecks.fade.transition.transition.includes('opacity') &&
      styleChecks.none.transition.transition === 'none' &&
      styleChecks.none.transition.opacity === '' &&
      styleChecks.slide.pctBefore !== styleChecks.slide.pctAfter &&
      styleChecks.fade.pctBefore !== styleChecks.fade.pctAfter &&
      styleChecks.none.pctBefore !== styleChecks.none.pctAfter,
    JSON.stringify(styleChecks)
  );

  // 当前页保存 + 刷新恢复（本地章节进度）
  await delay(700);
  const beforeReload = await page.evaluate(() => {
    const pathKey = `wk8.pos:${location.pathname}`;
    const map = JSON.parse(localStorage.getItem('wk8.progress.3057') || '{}');
    const last = JSON.parse(localStorage.getItem('wk8.last.3057') || 'null');
    return {
      pct: document.querySelector('.wk-bar-pct')?.textContent || '',
      pos: JSON.parse(localStorage.getItem(pathKey) || 'null'),
      chapter: map['184159'] || null,
      last,
    };
  });
  check('翻页后把章节进度写入本地存储', Boolean(beforeReload.pos && Number.isFinite(beforeReload.pos.page) && beforeReload.pos.pages === pageTotal && beforeReload.chapter && beforeReload.chapter.percent > 0 && beforeReload.last && beforeReload.last.percent === beforeReload.chapter.percent), JSON.stringify(beforeReload));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await delay(1600);
  const afterReload = await page.evaluate(() => ({
    pct: document.querySelector('.wk-bar-pct')?.textContent || '',
    mode: document.querySelector('.wk-reader')?.dataset.pageMode,
    bodyClass: document.body.classList.contains('wk-reader-paged'),
    pos: JSON.parse(localStorage.getItem(`wk8.pos:${location.pathname}`) || 'null'),
  }));
  check('刷新后恢复到上次章节页', afterReload.mode === 'paged' && afterReload.bodyClass && afterReload.pct === beforeReload.pct, JSON.stringify({ before: beforeReload.pct, after: afterReload }));

  // 目录和书籍页展示本地章节进度
  const percent = beforeReload.chapter.percent;
  await goto(page, `${BASE}/novel/3/3057/index.htm`, { extension: true });
  const toc = await page.evaluate(() => {
    const link = document.querySelector('.wk-chapter-link[href*="184159"]');
    const pct = link?.querySelector('.wk-chapter-progress-pct')?.textContent || '';
    const lastCard = document.querySelector('.wk-toc-lastread');
    const bar = lastCard?.querySelector('.wk-toc-lastread-progress > span');
    return {
      pct,
      lastLabel: lastCard?.querySelector('.wk-toc-lastread-label')?.textContent || '',
      barWidth: bar ? bar.getAttribute('style') || '' : '',
      current: link?.classList.contains('is-current') || false,
    };
  });
  check('目录展示逐章本地进度与上次读到百分比', toc.pct === `${percent}%` && toc.lastLabel.includes(`${percent}%`) && toc.barWidth.includes(`${percent}%`) && toc.current, JSON.stringify(toc));
  await goto(page, `${BASE}/book/3057.htm`, { extension: true });
  const book = await page.evaluate(() => ({
    pct: document.querySelector('.wk-reading-note .wk-reading-pct')?.textContent || '',
    primary: document.querySelector('.wk-book-actions .wk-btn-primary')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  check('书籍页展示上次阅读百分比', book.pct === `${percent}%` && book.primary.includes('继续阅读'), JSON.stringify(book));

  // 切回滚动模式
  await goto(page, `${BASE}${CHAPTER}`, { extension: true });
  await openPanel(page);
  await click(page, '[data-reader-pagemode-value="scroll"]');
  await closePanel(page);
  await delay(700);
  const backScroll = await page.evaluate(() => ({
    mode: document.querySelector('.wk-reader')?.dataset.pageMode,
    pagedBody: document.body.classList.contains('wk-reader-paged'),
    pct: document.querySelector('.wk-bar-pct')?.textContent || '',
    controls: getComputedStyle(document.querySelector('.wk-page-controls')).display,
    scrollY: window.scrollY,
  }));
  check('切回滚动模式恢复正文滚动与百分比进度', backScroll.mode === 'scroll' && !backScroll.pagedBody && /^\d+%$/.test(backScroll.pct) && backScroll.controls === 'none', JSON.stringify(backScroll));

  // 滚动模式同样保存逐章进度、段落锚点，并在刷新后恢复
  await page.evaluate(() => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo(0, Math.max(600, max * 0.42));
  });
  await delay(750);
  const scrollSaved = await page.evaluate(() => {
    const pos = JSON.parse(localStorage.getItem(`wk8.pos:${location.pathname}`) || 'null');
    const map = JSON.parse(localStorage.getItem('wk8.progress.3057') || '{}');
    const last = JSON.parse(localStorage.getItem('wk8.last.3057') || 'null');
    return {
      pct: document.querySelector('.wk-bar-pct')?.textContent || '',
      pos,
      chapter: map['184159'] || null,
      last,
      y: Math.round(window.scrollY),
    };
  });
  check(
    '滚动模式写入段落锚点与逐章百分比',
    Boolean(scrollSaved.pos && Number.isInteger(scrollSaved.pos.i) && Number.isFinite(scrollSaved.pos.off) && scrollSaved.chapter && scrollSaved.chapter.percent > 0 && scrollSaved.last && scrollSaved.last.percent === scrollSaved.chapter.percent),
    JSON.stringify(scrollSaved)
  );
  await page.reload({ waitUntil: 'domcontentloaded' });
  await delay(1600);
  const scrollRestored = await page.evaluate(() => ({
    mode: document.querySelector('.wk-reader')?.dataset.pageMode,
    y: Math.round(window.scrollY),
    pct: document.querySelector('.wk-bar-pct')?.textContent || '',
    pos: JSON.parse(localStorage.getItem(`wk8.pos:${location.pathname}`) || 'null'),
  }));
  check('刷新后滚动模式回到上次章节位置', scrollRestored.mode === 'scroll' && scrollRestored.y > 200 && scrollRestored.pos && scrollRestored.pos.ratio > 0, JSON.stringify(scrollRestored));

  const popup2 = await openPopup(browser);
  const stored = await popup2.evaluate(async () => {
    const obj = await chrome.storage.local.get('wk8.settings');
    return (obj && obj['wk8.settings'] && obj['wk8.settings'].reader) || null;
  });
  await popup2.close();
  check(
    '新增的阅读设置持久化到 chrome.storage',
    stored &&
      Math.abs(stored.letterSpacing - 0.08) < 0.001 &&
      Math.abs(stored.indentSize - 2.5) < 0.001 &&
      stored.fontWeight === 600 &&
      stored.autoHideBars === false &&
      stored.pageMode === 'scroll' &&
      stored.pageTurn === 'none',
    JSON.stringify(stored)
  );

  // 移动端分页：只显示一页宽、无横向溢出，翻页按钮隐藏以留出阅读区
  await page.setViewport({ width: 390, height: 844 });
  await openPanel(page);
  await click(page, '[data-reader-pagemode-value="paged"]');
  await closePanel(page);
  await page.waitForFunction(() => /^\d+\/\d+$/.test(document.querySelector('.wk-bar-pct')?.textContent || ''), { timeout: 8000 }).catch(() => {});
  await delay(650);
  const mobilePaged = await page.evaluate(() => {
    const viewport = document.querySelector('.wk-reader-viewport');
    const sheet = document.querySelector('.wk-reader-sheet');
    return {
      pct: document.querySelector('.wk-bar-pct')?.textContent || '',
      mode: document.querySelector('.wk-reader')?.dataset.pageMode,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      viewportWidth: Math.round(viewport?.getBoundingClientRect().width || 0),
      sheetWidth: Math.round(sheet?.getBoundingClientRect().width || 0),
      controls: getComputedStyle(document.querySelector('.wk-page-controls')).display,
      windowWidth: window.innerWidth,
    };
  });
  check(
    '移动端分页模式无横向溢出且只显示一页宽',
    mobilePaged.mode === 'paged' && /^\d+\/\d+$/.test(mobilePaged.pct) && mobilePaged.overflow <= 0 && mobilePaged.controls === 'none' && Math.abs(mobilePaged.viewportWidth - mobilePaged.sheetWidth) <= 1 && mobilePaged.viewportWidth <= mobilePaged.windowWidth,
    JSON.stringify(mobilePaged)
  );
  await shot(page, OUT, 'mobile-paged.png');

  const ownWarnings = browser.__wkErrors.filter((line) => /\[纸间\]/.test(line));
  check('没有纸间自身的运行时报错', ownWarnings.length === 0, ownWarnings.join(' || '));

  console.log(`\n结果：${results.length - failures}/${results.length} 通过，失败 ${failures}`);
  await fs.writeFile(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), failures, results, diagnostics: browser.__wkErrors }, null, 2));
  await fs.writeFile(path.join(OUT, 'results.md'), ['# 纸间 · 阅读器自定义 / 本地进度 / 翻页样式验证', '', ...results.map((r) => `- ${r.pass ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ' — ' + r.detail : ''}`), '', `失败：${failures}`].join('\n'));
} catch (error) {
  failures += 1;
  console.error('VERIFY READER FAILED:', error);
  try {
    await fs.writeFile(path.join(OUT, 'failure.txt'), String(error && error.stack ? error.stack : error));
    await fs.writeFile(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), failures, results, failure: String(error) }, null, 2));
  } catch (_) {
    /* ignore */
  }
  process.exitCode = 1;
} finally {
  await browser.close();
  if (failures > 0) process.exitCode = 1;
}
