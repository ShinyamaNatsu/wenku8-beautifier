import fs from 'node:fs/promises';
import path from 'node:path';
import { VERIFY, delay, goto, launch, newPage, openPopup, setSettings, settle, shot } from './harness.mjs';

/**
 * 真实站点验收：在独立验证配置（已人工登录一次）里，用真实 Google Chrome + 纸间扩展访问真实页面。
 * 不复制/读取密码或 Cookie 值；靠浏览器自身的登录态。每个页面间隔 3.2s，避免触发站点限流。
 */
const OUT = path.join(VERIFY, 'verify-live');
await fs.mkdir(OUT, { recursive: true });
const results = [];
let failures = 0;
let rateLimited = false;
function check(name, pass, detail = '') {
  const ok = Boolean(pass);
  results.push({ name, pass: ok, detail: String(detail ?? '') });
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
}
const BASE = 'https://www.wenku8.net';
async function visit(page, pathname, first = false) {
  if (!first) await delay(3200);
  await goto(page, BASE + pathname, { extension: true });
  const blocked = await page.evaluate(() => /rate limited|Error 1015|Just a moment|安全验证/.test(document.body.innerText || '')).catch(() => false);
  if (blocked) {
    rateLimited = true;
    throw new Error(`站点限流/验证页：${pathname}`);
  }
}

const browser = await launch({ extension: true });
try {
  const popup = await openPopup(browser);
  await setSettings(popup, {
    enabled: true,
    theme: 'light',
    reader: { theme: 'paper', font: 'serif', fontSize: 19, lineHeight: 2, width: 760, paragraphGap: 0.55, indent: true, align: 'justify' },
  });
  const rulesets = await popup.evaluate(async () => {
    try {
      return await chrome.declarativeNetRequest.getEnabledRulesets();
    } catch (error) {
      return ['ERROR:' + String(error)];
    }
  });
  check('广告/追踪规则集已启用', rulesets.includes('wk-ads'), rulesets.join(','));
  await popup.close();

  const page = await newPage(browser);
  const blockedAdRequests = [];
  page.on('requestfailed', (request) => {
    const error = request.failure()?.errorText || '';
    if (!/ERR_BLOCKED_BY_CLIENT/.test(error)) return;
    if (!/hm\.baidu\.com|clarity\.ms|444495\.xyz|609999\.xyz|\/js\/style_(728_90|300_250)_|\/configs\/article\/(tongji|pagetop|pagebottom|indextop)/.test(request.url())) return;
    const url = new URL(request.url());
    blockedAdRequests.push(`${url.hostname}${url.pathname}`);
  });

  // ============ 首页 ============
  console.log('\n— 首页（真实站点）—');
  await visit(page, '/index.php', true);
  await page.waitForFunction(() => {
    const img = document.querySelector('.wk-home-avatar img');
    return Boolean(img && img.complete && img.naturalWidth > 0);
  }, { timeout: 9000 }).catch(() => {});
  const home = await page.evaluate(() => ({
    url: location.pathname,
    loggedIn: Boolean((document.querySelector('.wk-user-name')?.textContent || '').trim() && document.querySelector('.wk-user-link.is-logout')),
    cls: document.querySelector('#wk-app > main')?.className || '',
    cards: document.querySelectorAll('.wk-home .wk-card').length,
    updates: document.querySelectorAll('.wk-update-row').length,
    bookshelf: document.querySelectorAll('.wk-bookshelf-item').length,
    tabs: document.querySelectorAll('.wk-rank-tab').length,
    featuredMore: document.querySelector('.wk-home-featured .wk-section-more')?.getAttribute('href') || '',
    avatarOk: (() => { const img = document.querySelector('.wk-home-avatar img'); return Boolean(img && img.complete && img.naturalWidth > 0); })(),
    oldVisible: Array.from(document.querySelectorAll('.m_head, .m_top, .nav')).some((el) => el.getClientRects().length > 0),
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    adResources: performance.getEntriesByType('resource').map((r) => r.name).filter((u) => /hm\.baidu\.com|clarity\.ms|444495\.xyz|609999\.xyz|\/js\/style_(728_90|300_250)_|\/configs\/article\/(tongji|pagetop|pagebottom|indextop)/.test(u)).slice(0, 8),
  }));
  check('真实 Chrome 已登录状态进入首页', home.url === '/index.php' && home.loggedIn);
  check('首页完整重写（封面/更新/书架/榜单）', home.cls === 'wk-home' && home.cards >= 18 && home.updates >= 10 && home.bookshelf >= 1 && home.tabs >= 5, JSON.stringify(home));
  check('首页头像与精选榜外链', home.avatarOk && /\/zt\/sugoi\//.test(home.featuredMore), home.featuredMore);
  check('旧站头部不可见，纸间界面无横向溢出', !home.oldVisible && home.overflow <= 1, `overflow=${home.overflow}px`);
  await delay(1800);
  check('广告与追踪请求在网络层被拦截', blockedAdRequests.length >= 2 && blockedAdRequests.some((u) => u.includes('hm.baidu.com')) && blockedAdRequests.some((u) => u.includes('clarity.ms')), blockedAdRequests.slice(0, 8).join(' | '));
  await shot(page, OUT, 'home-light.png');
  await shot(page, OUT, 'home-light-full.png', { fullPage: true });

  await page.click('.wk-rank-tab[title="本月热点"]');
  await delay(250);
  check('首页榜单 Tab 在真实页面可切换', await page.evaluate(() => {
    const tabs = Array.from(document.querySelectorAll('.wk-rank-tab'));
    return tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true') === 1 && Array.from(document.querySelectorAll('.wk-rank-panel')).filter((p) => !p.hidden).length === 1;
  }));
  await page.click('.wk-rank-tab[title="今日热榜"]');
  await delay(200);
  await page.click('.wk-header [data-wk-theme-toggle]');
  await delay(400);
  check('真实页面深色模式切换', await page.evaluate(() => document.documentElement.dataset.wkTheme === 'dark' && getComputedStyle(document.body).backgroundColor === 'rgb(14, 17, 18)'));
  await shot(page, OUT, 'home-dark.png');
  await page.click('.wk-header [data-wk-theme-toggle]');
  await delay(250);

  // ============ 登录后页面 ============
  console.log('\n— 书库 / 排行 / Tags / 书评 —');
  await visit(page, '/modules/article/articlelist.php');
  const catalog = await page.evaluate(() => ({
    cls: document.querySelector('#wk-app > main')?.className || '',
    title: document.querySelector('.wk-catalog-title')?.textContent.trim() || '',
    cards: document.querySelectorAll('.wk-cat-card').length,
    categoryOptions: document.querySelectorAll('.wk-filter-select select')[0]?.options.length || 0,
    initialOptions: document.querySelectorAll('.wk-filter-select select')[1]?.options.length || 0,
    pager: document.querySelectorAll('.wk-pager a').length,
    stats: document.querySelector('.wk-catalog-pages')?.textContent.trim() || '',
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    oldVisible: Array.from(document.querySelectorAll('.m_head, .m_top, .nav')).some((el) => el.getClientRects().length > 0),
  }));
  check('书库列表重写与筛选控件', catalog.cls === 'wk-catalog-page' && catalog.title === '轻小说书库' && catalog.cards >= 15 && catalog.categoryOptions >= 14 && catalog.initialOptions >= 28, JSON.stringify(catalog));
  check('书库分页与无溢出', catalog.pager >= 10 && catalog.overflow <= 1 && !catalog.oldVisible, catalog.stats);
  await shot(page, OUT, 'catalog-light.png');

  await visit(page, '/modules/article/toplist.php?sort=allvisit');
  const ranking = await page.evaluate(() => ({
    title: document.querySelector('.wk-catalog-title')?.textContent.trim() || '',
    cards: document.querySelectorAll('.wk-cat-card').length,
    pills: document.querySelectorAll('.wk-filter-pill').length,
    active: document.querySelector('.wk-filter-pill.is-active')?.textContent.trim() || '',
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  }));
  check('排行榜重写与排序芯片', ranking.title.includes('总排行榜') && ranking.cards >= 15 && ranking.pills >= 12 && Boolean(ranking.active) && ranking.overflow <= 1, JSON.stringify(ranking));
  await shot(page, OUT, 'ranking-light.png');

  await visit(page, '/modules/article/tags.php');
  const tags = await page.evaluate(() => ({
    title: document.querySelector('.wk-page-title')?.textContent.trim() || '',
    groups: document.querySelectorAll('.wk-tag-group').length,
    chips: document.querySelectorAll('.wk-tag-chip').length,
    guideForm: document.querySelector('.wk-tags-guide summary')?.textContent.trim() || '',
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  }));
  check('Tags 页重写', tags.title === 'Tags 云集' && tags.groups >= 5 && tags.chips >= 35 && tags.guideForm.includes('说明') && tags.overflow <= 1, JSON.stringify(tags));
  await shot(page, OUT, 'tags-light.png');

  const firstTag = await page.$eval('.wk-tag-chip', (el) => ({ label: el.textContent.trim(), href: el.getAttribute('href') || '' }));
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => null),
    page.click('.wk-tag-chip'),
  ]);
  await page.waitForFunction(() => Boolean(document.querySelector('.wk-catalog-page')), { timeout: 8000 }).catch(() => {});
  await delay(350);
  const tagResult = await page.evaluate(() => ({
    url: location.href,
    tagsPage: Boolean(document.querySelector('.wk-tags-page')),
    catalogPage: Boolean(document.querySelector('.wk-catalog-page')),
    title: document.querySelector('.wk-catalog-title')?.textContent.trim() || '',
    cards: document.querySelectorAll('.wk-cat-card').length,
    pills: document.querySelectorAll('.wk-filter-pill').length,
    active: document.querySelector('.wk-filter-pill.is-active')?.textContent.trim() || '',
    navActive: document.querySelector('.wk-nav-link.is-active')?.textContent.trim() || '',
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  }));
  check('真实标签点击进入结果页', tagResult.catalogPage && !tagResult.tagsPage && tagResult.title === firstTag.label && tagResult.cards >= 3 && tagResult.pills >= 4 && tagResult.active === '按更新查看' && tagResult.navActive === 'Tags 云集' && tagResult.overflow <= 1, JSON.stringify({ firstTag, ...tagResult }));
  await shot(page, OUT, 'tags-result-light.png');

  await visit(page, '/modules/article/reviews.php?aid=3057');
  const reviews = await page.evaluate(() => {
    const form = document.querySelector('.wk-reply-card');
    return {
      title: document.querySelector('.wk-page-title')?.textContent.trim() || '',
      rows: document.querySelectorAll('.wk-review-row').length,
      formInApp: Boolean(document.querySelector('#wk-app .wk-reply-card')),
      titleInput: Boolean(form?.querySelector('input[name="ptitle"]')),
      content: Boolean(form?.querySelector('textarea, iframe')),
      submit: Boolean(form?.querySelector('input[type="submit"], button[type="submit"]')),
      pager: document.querySelectorAll('.wk-pager a').length,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  check('书籍书评页重写并保留发帖表单', reviews.title === '书评与吐槽' && reviews.rows >= 15 && reviews.formInApp && reviews.titleInput && reviews.content && reviews.submit && reviews.pager >= 10 && reviews.overflow <= 1, JSON.stringify(reviews));
  await shot(page, OUT, 'reviews-book-light.png');

  // ============ 书籍 / 目录 / 阅读器 ============
  console.log('\n— 书籍 / 目录 / 阅读器 —');
  await visit(page, '/book/3057.htm');
  await page.waitForFunction(() => {
    const img = document.querySelector('.wk-book-cover img');
    return Boolean(img && img.complete && img.naturalWidth > 0);
  }, { timeout: 9000 }).catch(() => {});
  const book = await page.evaluate(() => ({
    cls: document.body.className,
    title: document.querySelector('.wk-book-title')?.textContent.trim() || '',
    tags: document.querySelectorAll('.wk-tag').length,
    related: document.querySelectorAll('.wk-card').length,
    reviews: document.querySelectorAll('.wk-review-item').length,
    coverOk: (() => { const img = document.querySelector('.wk-book-cover img'); return Boolean(img && img.complete && img.naturalWidth > 0); })(),
    userShown: Boolean(document.querySelector('.wk-user-name')),
    oldVisible: Array.from(document.querySelectorAll('.m_head, .m_top, .nav')).some((el) => el.getClientRects().length > 0),
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  }));
  check('书籍页重写（封面/标签/推荐/书评）', book.cls.includes('wk-rebuilt') && book.title === '败北女角太多了！(败犬女主太多了！)' && book.tags >= 5 && book.related >= 5 && book.reviews >= 1 && book.coverOk && book.userShown, JSON.stringify(book));
  check('书籍页旧头部隐藏且无溢出', !book.oldVisible && book.overflow <= 1, `overflow=${book.overflow}px`);
  await shot(page, OUT, 'book-light.png');

  await visit(page, '/novel/3/3057/index.htm');
  const toc = await page.evaluate(() => ({
    cls: document.querySelector('#wk-app > main')?.className || '',
    volumes: document.querySelectorAll('.wk-volume').length,
    chapters: document.querySelectorAll('.wk-chapter-item').length,
    userShown: Boolean(document.querySelector('.wk-user-name')),
    continueText: document.querySelector('.wk-toc-continue')?.textContent.replace(/\s+/g, ' ').trim() || '',
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    oldVisible: Array.from(document.querySelectorAll('.m_head, .m_top, .nav')).some((el) => el.getClientRects().length > 0),
  }));
  check('目录页重写（卷/章/继续阅读/用户名）', toc.cls === 'wk-toc-page' && toc.volumes >= 10 && toc.chapters >= 200 && toc.userShown, JSON.stringify(toc));
  check('目录页无横向溢出且旧头部隐藏', toc.overflow <= 1 && !toc.oldVisible);
  await shot(page, OUT, 'toc-light.png');
  // 搜索过滤
  await page.$eval('.wk-toc-search input', (el) => { el.value = '插图'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await delay(250);
  const filtered = await page.evaluate(() => {
    const visible = Array.from(document.querySelectorAll('.wk-chapter-item')).filter((n) => !n.hidden);
    return { count: visible.length, allMatch: visible.every((n) => (n.querySelector('.wk-chapter-title')?.textContent || '').includes('插图')) };
  });
  check('目录页章节搜索生效', filtered.count >= 5 && filtered.allMatch, `${filtered.count} 章`);
  await page.$eval('.wk-toc-search input', (el) => { el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await delay(200);

  await visit(page, '/novel/3/3057/184159.htm');
  const reader = await page.evaluate(() => ({
    cls: document.body.className,
    paragraphs: document.querySelectorAll('.wk-article .wk-p').length,
    title: document.querySelector('.wk-reader-title')?.textContent.trim() || '',
    fontSize: getComputedStyle(document.querySelector('.wk-article')).fontSize,
    lineHeight: getComputedStyle(document.querySelector('.wk-article')).lineHeight,
    theme: document.body.dataset.wkReaderTheme,
    prev: document.querySelector('.wk-end-prev')?.getAttribute('href') || '',
    next: document.querySelector('.wk-end-next')?.getAttribute('href') || '',
    oldHidden: (() => { const el = document.querySelector('#content'); return !el || el.getClientRects().length === 0; })(),
    watermark: /本文来自|最新最全的日本动漫轻小说/.test(document.querySelector('.wk-article')?.innerText || ''),
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  }));
  check('真实章节进入沉浸阅读器', reader.cls.includes('wk-reader-mode') && reader.title.includes('入殿纪念短篇') && reader.paragraphs >= 20 && reader.fontSize === '19px' && reader.lineHeight === '38px' && reader.theme === 'paper', JSON.stringify(reader));
  check('章节广告/水印移除，上下章链接解析', reader.oldHidden && !reader.watermark && reader.prev.includes('/novel/3/3057/179980.htm') && reader.next.includes('lastchapter.php') && reader.overflow <= 1, `${reader.prev} → ${reader.next}`);
  check('恢复阅读位置时工具栏保持可见', await page.evaluate(() => !document.querySelector('.wk-reader')?.classList.contains('wk-bars-hidden')));
  await page.evaluate(() => window.scrollTo(0, 0));
  await delay(500);
  await shot(page, OUT, 'reader-light.png');

  await page.click('.wk-bar-aa');
  await delay(600);
  await page.click('[data-reader-theme-value="sepia"]');
  await delay(350);
  await page.$eval('#wk-set-size', (el) => { el.value = '21'; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
  await delay(500);
  const tuned = await page.evaluate(() => ({
    theme: document.body.dataset.wkReaderTheme,
    bg: getComputedStyle(document.body).backgroundColor,
    size: getComputedStyle(document.querySelector('.wk-article')).fontSize,
    panelOpen: document.querySelector('.wk-reader')?.classList.contains('is-panel-open') || false,
    storedValue: Number(document.querySelector('#wk-set-size')?.value || 0),
  }));
  check('真实阅读器设置面板可改主题与字号', tuned.panelOpen && tuned.theme === 'sepia' && tuned.size === '21px' && tuned.storedValue === 21, JSON.stringify(tuned));
  await shot(page, OUT, 'reader-panel-light.png');
  await page.click('[data-reader-reset]');
  await delay(500);
  check('真实阅读器恢复默认设置', await page.evaluate(() => document.body.dataset.wkReaderTheme === 'paper' && getComputedStyle(document.querySelector('.wk-article')).fontSize === '19px'));
  await page.keyboard.press('Escape');
  await delay(350);
  // 滚动：进度更新 / 工具栏收起
  await page.$eval('.wk-reader-sheet', (el) => el.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollTo(0, Math.max(700, window.scrollY + 700)));
  await delay(500);
  const scrolled = await page.evaluate(() => ({
    hidden: document.querySelector('.wk-reader')?.classList.contains('wk-bars-hidden') || false,
    progress: Number(document.querySelector('.wk-progress')?.getAttribute('aria-valuenow') || 0),
  }));
  check('真实阅读器滚动收起工具栏并更新进度', scrolled.hidden && scrolled.progress > 0, JSON.stringify(scrolled));
  await shot(page, OUT, 'reader-mid-light.png');

  await visit(page, '/novel/3/3057/125425.htm');
  await page.waitForFunction(() => {
    const imgs = Array.from(document.querySelectorAll('.wk-article img'));
    return imgs.length > 0 && imgs.some((i) => i.complete && i.naturalWidth > 0);
  }, { timeout: 12000 }).catch(() => {});
  const illust = await page.evaluate(() => ({
    figures: document.querySelectorAll('.wk-figure').length,
    loaded: Array.from(document.querySelectorAll('.wk-article img')).filter((i) => i.complete && i.naturalWidth > 0).length,
    first: document.querySelector('.wk-article img')?.getAttribute('src') || '',
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  }));
  check('真实插图章节解析并加载图片', illust.figures >= 10 && illust.loaded > 0 && /^https:\/\//.test(illust.first) && illust.overflow <= 1, JSON.stringify(illust));
  await page.$eval('.wk-figure-open', (el) => el.scrollIntoView({ block: 'center' }));
  await delay(300);
  await page.click('.wk-figure-open');
  await delay(350);
  check('真实插图灯箱可打开', await page.evaluate(() => {
    const box = document.querySelector('.wk-lightbox');
    const img = document.querySelector('.wk-lightbox-img');
    return Boolean(box && !box.hidden && img && img.getAttribute('src') && !img.hidden);
  }));
  await shot(page, OUT, 'illust-lightbox.png');
  await page.keyboard.press('Escape');
  await delay(250);

  // ============ 诊断 ============
  console.log('\n— 诊断 —');
  const ownWarnings = browser.__wkErrors.filter((line) => /\[纸间\]/.test(line));
  check('真实站点没有纸间自身的运行时报错', ownWarnings.length === 0, ownWarnings.join(' || '));
  console.log(`\n结果：${results.length - failures}/${results.length} 通过，失败 ${failures}`);
  await fs.writeFile(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), failures, rateLimited, results, diagnostics: browser.__wkErrors }, null, 2));
  await fs.writeFile(path.join(OUT, 'results.md'), ['# 纸间 · 真实站点验收（Google Chrome + 已登录验证配置）', '', ...results.map((r) => `- ${r.pass ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ' — ' + r.detail : ''}`), '', `失败：${failures}`].join('\n'));
} catch (error) {
  failures += 1;
  console.error('LIVE VERIFY FAILED:', error);
  try {
    await fs.writeFile(path.join(OUT, 'failure.txt'), String(error && error.stack ? error.stack : error));
    await fs.writeFile(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), failures, rateLimited, results, failure: String(error) }, null, 2));
  } catch {
    /* ignore */
  }
  process.exitCode = 1;
} finally {
  await browser.close();
  if (failures > 0) process.exitCode = 1;
}
