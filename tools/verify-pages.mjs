import fs from 'node:fs/promises';
import path from 'node:path';
import { VERIFY, delay, goto, launch, newPage, openPopup, setSettings, shot, useLocalFixtures } from './harness.mjs';

/**
 * 登录后新增页面的本地真实夹具回归：首页、书库、排行榜、热度、Tags、书评。
 * 文档来自主动登录后的真实页面抓取，只把样式/脚本/图片换成受控夹具，不让站点承受反复请求。
 */
const OUT = path.join(VERIFY, 'verify-pages');
await fs.mkdir(OUT, { recursive: true });
const results = [];
let failures = 0;
function check(name, pass, detail = '') {
  const ok = Boolean(pass);
  results.push({ name, pass: ok, detail: String(detail ?? '') });
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
  return ok;
}
const BASE = 'https://www.wenku8.net';

async function nav(page, pathname) {
  await goto(page, BASE + pathname, { extension: true });
}

const browser = await launch({ extension: true });
try {
  const popup = await openPopup(browser);
  await setSettings(popup, { enabled: true, theme: 'light' });
  const page = await newPage(browser);
  await useLocalFixtures(page);
  const errors = browser.__wkErrors;

  // 清掉上一次测试留下的本地记录，让首页榜单/默认状态可重复。
  await nav(page, '/login.php');
  await page.evaluate(() => {
    for (let i = localStorage.length - 1; i >= 0; i -= 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith('wk8.')) localStorage.removeItem(key);
    }
  });

  // ============ 首页 ============
  console.log('\n— 首页 —');
  await nav(page, '/index.php');
  await page.waitForFunction(() => {
    const img = document.querySelector('.wk-home-avatar img');
    return Boolean(img && img.complete && img.naturalWidth > 0);
  }, { timeout: 8000 }).catch(() => {});
  const home = await page.evaluate(() => ({
    cls: document.querySelector('#wk-app > main')?.className || '',
    bodyClass: document.body.className,
    title: document.querySelector('.wk-home-title')?.textContent.trim() || '',
    userNames: Array.from(document.querySelectorAll('.wk-user-name')).map((n) => n.textContent.trim()),
    logout: Array.from(document.querySelectorAll('.wk-user-link.is-logout')).map((n) => n.textContent.trim()),
    avatarOk: (() => { const img = document.querySelector('.wk-home-avatar img'); return Boolean(img && img.complete && img.naturalWidth > 0); })(),
    cards: document.querySelectorAll('.wk-home .wk-card').length,
    featured: document.querySelectorAll('.wk-home-featured .wk-feature-grid .wk-card').length,
    shelves: document.querySelectorAll('.wk-home-center .wk-shelf').length,
    updates: document.querySelectorAll('.wk-update-row').length,
    bookshelf: document.querySelectorAll('.wk-bookshelf-item').length,
    tabs: Array.from(document.querySelectorAll('.wk-rank-tab')).map((b) => b.textContent.trim()),
    awards: document.querySelectorAll('.wk-award-years a').length,
    bulletin: document.querySelectorAll('.wk-bulletin-list li').length,
    activityExists: Boolean(document.querySelector('.wk-activity')),
    activityCells: document.querySelectorAll('.wk-activity-cell[data-date]').length,
    activityDaysInYear: (() => {
      const year = new Date().getFullYear();
      return new Date(year, 1, 29).getMonth() === 1 ? 366 : 365;
    })(),
    activityYears: Array.from(document.querySelectorAll('.wk-activity-year')).map((b) => b.textContent.trim()),
    activityEmpty: document.querySelector('.wk-activity-empty')?.textContent.replace(/\s+/g, ' ').trim() || '',
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    moreHref: document.querySelector('.wk-home-featured .wk-section-more')?.getAttribute('href') || '',
  }));
  check('首页进入纸间重写版', home.cls === 'wk-home' && home.bodyClass.includes('wk-rebuilt'));
  const displayName = home.userNames[0] || '';
  const hasGreeting = /晚上好|早上好|下午好|夜深了/.test(home.title);
  check('英雄区称呼与登录用户名', hasGreeting && Boolean(displayName) && home.title.includes(displayName), 'greeting matches the signed-in user');
  check('顶栏显示用户名与退出入口', Boolean(displayName) && home.logout.includes('退出登录'), 'signed-in name + logout entry');
  check('头像加载成功', home.avatarOk);
  check('三组书封 + 最近更新 + 榜单/书架/大赏齐全', home.cards === 18 && home.featured === 6 && home.shelves === 3 && home.updates === 15 && home.bookshelf === 7 && home.tabs.length === 5 && home.awards >= 15 && home.bulletin === 5, JSON.stringify({ cards: home.cards, featured: home.featured, shelves: home.shelves, updates: home.updates, bookshelf: home.bookshelf, tabs: home.tabs.join('/'), awards: home.awards, bulletin: home.bulletin }));
  check('首页无横向溢出', home.overflow <= 1, `overflow=${home.overflow}px`);
  check('精选榜外链有效', home.moreHref.includes('/zt/sugoi/'), home.moreHref);
  check(
    '首页阅读足迹空状态与全年热力图',
    home.activityExists &&
      home.activityCells === home.activityDaysInYear &&
      home.activityYears.length === 1 &&
      home.activityYears[0] === String(new Date().getFullYear()) &&
      /还没有留下阅读足迹/.test(home.activityEmpty),
    JSON.stringify({ cells: home.activityCells, days: home.activityDaysInYear, years: home.activityYears, empty: home.activityEmpty })
  );
  await shot(page, OUT, 'home-light.png');
  await shot(page, OUT, 'home-full-light.png', { fullPage: true });

  // 榜单切换交互
  await page.click('.wk-rank-tab[title="本月热点"]');
  await delay(220);
  const tabState1 = await page.evaluate(() => {
    const tabs = Array.from(document.querySelectorAll('.wk-rank-tab'));
    const panels = Array.from(document.querySelectorAll('.wk-rank-panel'));
    return { selected: tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true'), visiblePanels: panels.filter((p) => !p.hidden).length, selectedLabel: tabs.find((t) => t.getAttribute('aria-selected') === 'true')?.textContent.trim() };
  });
  check('首页榜单 Tab 点击切换', tabState1.selected === 1 && tabState1.visiblePanels === 1 && tabState1.selectedLabel === '本月', JSON.stringify(tabState1));
  await page.focus('.wk-rank-tab[aria-selected="true"]');
  await page.keyboard.press('ArrowRight');
  await delay(200);
  const tabState2 = await page.evaluate(() => Array.from(document.querySelectorAll('.wk-rank-tab')).findIndex((t) => t.getAttribute('aria-selected') === 'true'));
  check('首页榜单 Tab 支持方向键', tabState2 === 2, `selected=${tabState2}`);

  // 阅读足迹：读取本地数据、按年聚合、年份切换
  const seeded = await page.evaluate(() => {
    const pad = (n) => String(n).padStart(2, '0');
    const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const now = new Date();
    const year = now.getFullYear();
    const prev = year - 1;
    const today = key(now);
    const data = {
      v: 1,
      days: {
        [today]: { n: 8, b: { '3057': 5, '3058': 3 } },
        [`${prev}-06-15`]: { n: 1, b: { '3057': 1 } },
        [`${prev}-06-16`]: { n: 6, b: { '3057': 6 } },
      },
      books: {
        '3057': { title: '狼与香辛料', href: '/book/3057.htm', count: 12, lastAt: Date.now() },
        '3058': { title: '文学少女', href: '/book/3058.htm', count: 3, lastAt: Date.now() },
      },
      recent: [
        { at: Date.now(), day: today, bookId: '3057', bookTitle: '狼与香辛料', chapterId: '184159', chapterTitle: '第一话 麦穗', href: '/novel/3/3057/184159.htm' },
        { at: Date.now() - 1000, day: today, bookId: '3058', bookTitle: '文学少女', chapterId: '200001', chapterTitle: '序章', href: '/novel/3/3058/200001.htm' },
      ],
    };
    localStorage.setItem('wk8.activity.v1', JSON.stringify(data));
    return { year: String(year), prev: String(prev), today, month: `${now.getMonth() + 1} 月` };
  });
  await goto(page, `${BASE}/index.php`, { extension: true });
  const activityView = await page.evaluate((seed) => {
    const cell = document.querySelector(`.wk-activity-cell[data-date="${seed.today}"]`);
    return {
      summary: document.querySelector('.wk-activity-summary')?.textContent.replace(/\s+/g, ' ').trim() || '',
      years: Array.from(document.querySelectorAll('.wk-activity-year')).map((b) => ({ text: b.textContent.trim(), active: b.getAttribute('aria-selected') === 'true' })),
      cell: cell ? { level: cell.dataset.level, count: cell.dataset.count, title: cell.title } : null,
      months: Array.from(document.querySelectorAll('.wk-activity-month')).map((month) => ({
        head: month.querySelector('.wk-activity-month-head')?.textContent.replace(/\s+/g, ' ').trim() || '',
        books: Array.from(month.querySelectorAll('.wk-activity-book')).map((book) => book.textContent.replace(/\s+/g, ' ').trim()),
      })),
      recent: Array.from(document.querySelectorAll('.wk-activity-recent-item')).map((item) => item.textContent.replace(/\s+/g, ' ').trim()),
      chartLabel: document.querySelector('.wk-activity-chart')?.getAttribute('aria-label') || '',
      empty: Boolean(document.querySelector('.wk-activity-empty')),
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  }, seeded);
  check(
    '阅读足迹读取本地数据并渲染热力图',
    activityView.summary.includes('共阅读 8 次') &&
      activityView.summary.includes('活跃 1 天') &&
      activityView.years.some((year) => year.text === seeded.year && year.active) &&
      activityView.years.some((year) => year.text === seeded.prev && !year.active) &&
      activityView.cell &&
      activityView.cell.level === '4' &&
      activityView.cell.count === '8' &&
      activityView.cell.title.includes('阅读 8 次') &&
      activityView.chartLabel.includes('共阅读 8 次') &&
      !activityView.empty &&
      activityView.overflow <= 1,
    JSON.stringify({ summary: activityView.summary, years: activityView.years, cell: activityView.cell, chartLabel: activityView.chartLabel, empty: activityView.empty })
  );
  check(
    '阅读活动按月份与作品统计频次，最近打开保留章节记录',
    activityView.months.length === 1 &&
      activityView.months[0].head.includes(seeded.month) &&
      activityView.months[0].head.includes('8 次 · 2 本') &&
      activityView.months[0].books.some((book) => book.includes('狼与香辛料') && book.includes('5 次')) &&
      activityView.months[0].books.some((book) => book.includes('文学少女') && book.includes('3 次')) &&
      activityView.recent.length === 2 &&
      activityView.recent.some((item) => item.includes('第一话 麦穗')) &&
      activityView.recent.some((item) => item.includes('序章')),
    JSON.stringify({ months: activityView.months, recent: activityView.recent })
  );
  await page.click(`.wk-activity-year[data-year="${seeded.prev}"]`);
  await delay(180);
  const previousActivity = await page.evaluate((seed) => {
    const cell = document.querySelector(`.wk-activity-cell[data-date="${seed.prev}-06-16"]`);
    return {
      summary: document.querySelector('.wk-activity-summary')?.textContent.replace(/\s+/g, ' ').trim() || '',
      active: document.querySelector('.wk-activity-year[aria-selected="true"]')?.textContent.trim() || '',
      months: Array.from(document.querySelectorAll('.wk-activity-month')).map((month) => ({
        head: month.querySelector('.wk-activity-month-head')?.textContent.replace(/\s+/g, ' ').trim() || '',
        books: Array.from(month.querySelectorAll('.wk-activity-book')).map((book) => book.textContent.replace(/\s+/g, ' ').trim()),
      })),
      cell: cell ? { level: cell.dataset.level, count: cell.dataset.count } : null,
      chartLabel: document.querySelector('.wk-activity-chart')?.getAttribute('aria-label') || '',
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  }, seeded);
  check(
    '阅读足迹年份切换重新聚合数据',
    previousActivity.summary.includes('共阅读 7 次') &&
      previousActivity.summary.includes('活跃 2 天') &&
      previousActivity.active === seeded.prev &&
      previousActivity.months.length === 1 &&
      previousActivity.months[0].head.includes('6 月') &&
      previousActivity.months[0].books.some((book) => book.includes('狼与香辛料') && book.includes('7 次')) &&
      previousActivity.cell &&
      previousActivity.cell.level === '3' &&
      previousActivity.cell.count === '6' &&
      previousActivity.chartLabel.includes(seeded.prev) &&
      previousActivity.overflow <= 1,
    JSON.stringify(previousActivity)
  );
  await page.click(`.wk-activity-year[data-year="${seeded.year}"]`);
  await delay(160);
  const activityShot = await page.$('.wk-activity');
  if (activityShot) await activityShot.screenshot({ path: path.join(OUT, 'activity-light.png') });

  // 深色截图
  await page.click('.wk-header [data-wk-theme-toggle]');
  await delay(300);
  await shot(page, OUT, 'home-dark.png');
  await page.click('.wk-header [data-wk-theme-toggle]');
  await delay(250);

  // ============ 书库 / 排行榜 ============
  console.log('\n— 书库与排行榜 —');
  await nav(page, '/modules/article/articlelist.php');
  const catalog = await page.evaluate(() => ({
    cls: document.querySelector('#wk-app > main')?.className || '',
    title: document.querySelector('.wk-catalog-title')?.textContent.trim() || '',
    cards: document.querySelectorAll('.wk-cat-card').length,
    cardCovers: Array.from(document.querySelectorAll('.wk-cat-cover img')).filter((i) => i.complete && i.naturalWidth > 0).length,
    cats: Array.from(document.querySelectorAll('.wk-filter-select select')[0]?.options || []).map((o) => o.textContent.trim()),
    initials: Array.from(document.querySelectorAll('.wk-filter-select select')[1]?.options || []).map((o) => o.textContent.trim()),
    toggle: document.querySelector('.wk-filter-toggle')?.textContent.trim() || '',
    pagerLinks: document.querySelectorAll('.wk-pager a').length,
    pagerStrong: document.querySelector('.wk-pager strong')?.textContent.trim() || '',
    pagerInput: Boolean(document.querySelector('.wk-pager kbd input')),
    firstTitle: document.querySelector('.wk-cat-title a')?.textContent.trim() || '',
    firstTitleAttr: document.querySelector('.wk-cat-title a')?.getAttribute('title') || '',
    stats: document.querySelector('.wk-catalog-pages')?.textContent.trim() || '',
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    header: document.querySelector('#wk-header')?.getBoundingClientRect().height > 40,
  }));
  check('书库进入纸间重写版', catalog.cls === 'wk-catalog-page' && catalog.header);
  check('书库标题、卡片、封面', catalog.title === '轻小说书库' && catalog.cards === 20 && catalog.cardCovers >= 10, `${catalog.title} / ${catalog.cards} 本 / ${catalog.cardCovers} 封面`);
  check('分类与首字母筛选完整', catalog.cats.length >= 14 && catalog.initials.length >= 28 && catalog.toggle === '完结全本', `${catalog.cats.length} 类 / ${catalog.initials.length} 字母`);
  check('分页与跳页控件存在', catalog.pagerLinks >= 10 && catalog.pagerStrong === '1' && catalog.pagerInput, `${catalog.pagerLinks} 个链接 / ${catalog.stats}`);
  check('卡片标题保留完整书名属性', catalog.firstTitleAttr.length > 0 && catalog.firstTitleAttr === catalog.firstTitle, catalog.firstTitleAttr);
  check('书库无横向溢出', catalog.overflow <= 1, `overflow=${catalog.overflow}px`);
  await shot(page, OUT, 'catalog-light.png');

  // 完结全本切换
  await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 30000 }), page.click('.wk-filter-toggle')]);
  await delay(600);
  const full = await page.evaluate(() => ({
    title: document.querySelector('.wk-catalog-title')?.textContent.trim() || '',
    toggle: document.querySelector('.wk-filter-toggle')?.textContent.trim() || '',
    toggleHref: document.querySelector('.wk-filter-toggle')?.getAttribute('href') || '',
    active: document.querySelector('.wk-filter-toggle')?.classList.contains('is-active') || false,
    cards: document.querySelectorAll('.wk-cat-card').length,
  }));
  check('完结全本筛选生效', full.title === '完结全本' && full.active && full.toggle.includes('已筛选') && full.cards === 20, JSON.stringify(full));

  // 排行榜
  await nav(page, '/modules/article/toplist.php?sort=allvisit');
  const ranking = await page.evaluate(() => ({
    title: document.querySelector('.wk-catalog-title')?.textContent.trim() || '',
    sub: document.querySelector('.wk-catalog-sub')?.textContent.trim() || '',
    pills: Array.from(document.querySelectorAll('.wk-filter-pill')).map((a) => a.textContent.trim()),
    active: document.querySelector('.wk-filter-pill.is-active')?.textContent.trim() || '',
    cards: document.querySelectorAll('.wk-cat-card').length,
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  }));
  check('排行榜标题、副标题与排序芯片', ranking.title.includes('总排行榜') && ranking.sub === '按总访问量排序' && ranking.pills.length === 13 && ranking.active === '总排行榜', `${ranking.title} / ${ranking.active} / ${ranking.pills.length} 项`);
  check('排行榜卡片与无溢出', ranking.cards === 20 && ranking.overflow <= 1);

  // ============ 热度排名 ============
  console.log('\n— 热度排名 —');
  await nav(page, '/top.php');
  const top = await page.evaluate(() => ({
    title: document.querySelector('.wk-page-title')?.textContent.trim() || '',
    groups: document.querySelectorAll('.wk-top-card').length,
    names: Array.from(document.querySelectorAll('.wk-top-card-head h2')).slice(0, 3).map((n) => n.textContent.trim()),
    items: document.querySelectorAll('.wk-top-item').length,
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  }));
  check('热度页分组与榜单条目', top.title === '热度排名' && top.groups >= 3 && top.items >= 45, `${top.groups} 组 / ${top.items} 条`);
  check('热度页无横向溢出', top.overflow <= 1);
  await shot(page, OUT, 'top-light.png');

  // ============ Tags ============
  console.log('\n— Tags —');
  await nav(page, '/modules/article/tags.php');
  const tags = await page.evaluate(() => ({
    title: document.querySelector('.wk-page-title')?.textContent.trim() || '',
    groups: document.querySelectorAll('.wk-tag-group').length,
    chips: document.querySelectorAll('.wk-tag-chip').length,
    guide: document.querySelector('.wk-tags-guide')?.hasAttribute('open') || false,
    defs: document.querySelectorAll('.wk-tag-def').length,
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  }));
  check('Tags 分组与标签云', tags.title === 'Tags 云集' && tags.groups >= 5 && tags.chips >= 35, `${tags.groups} 组 / ${tags.chips} 个标签`);
  check('Tags 使用说明默认折叠', !tags.guide && tags.defs >= 10, `${tags.defs} 条释义`);
  await page.click('.wk-tags-guide summary');
  await delay(200);
  check('Tags 使用说明可展开', await page.evaluate(() => document.querySelector('.wk-tags-guide')?.hasAttribute('open') === true));
  check('Tags 页无横向溢出', tags.overflow <= 1);
  check('顶部导航含 Tags 云集入口', await page.evaluate(() => Array.from(document.querySelectorAll('.wk-nav-link')).some((a) => a.textContent.trim() === 'Tags 云集' && /\/tags\.php$/.test(a.getAttribute('href') || ''))));
  await shot(page, OUT, 'tags-open.png');
  await page.click('.wk-tags-guide summary');

  // ============ Tag 筛选结果 ============
  console.log('\n— Tag 筛选结果 —');
  const campusChip = await page.evaluate(() => {
    const a = Array.from(document.querySelectorAll('.wk-tag-chip')).find((el) => el.textContent.trim() === '校园');
    return a ? { text: a.textContent.trim(), href: a.getAttribute('href') || '' } : null;
  });
  check('找到「校园」标签入口', Boolean(campusChip && /tags\.php\?t=/.test(campusChip.href)), campusChip?.href || '');
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 30000 }),
    page.evaluate(() => Array.from(document.querySelectorAll('.wk-tag-chip')).find((el) => el.textContent.trim() === '校园')?.click()),
  ]);
  await delay(650);
  const tagResult = await page.evaluate(() => ({
    url: location.href,
    cls: document.body.className,
    catalogPage: Boolean(document.querySelector('.wk-catalog-page')),
    tagsPage: Boolean(document.querySelector('.wk-tags-page')),
    title: document.querySelector('.wk-catalog-title')?.textContent.trim() || '',
    kicker: document.querySelector('.wk-catalog-kicker, .wk-kicker')?.textContent.trim() || '',
    sub: document.querySelector('.wk-catalog-sub')?.textContent.trim() || '',
    cards: document.querySelectorAll('.wk-cat-card').length,
    pills: Array.from(document.querySelectorAll('.wk-filter-pill')).map((a) => a.textContent.trim()),
    active: document.querySelector('.wk-filter-pill.is-active')?.textContent.trim() || '',
    navActive: document.querySelector('.wk-nav-link.is-active')?.textContent.trim() || '',
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  }));
  check('点击标签进入标签结果页', tagResult.catalogPage && !tagResult.tagsPage && tagResult.title === campusChip?.text, JSON.stringify({ url: tagResult.url, title: tagResult.title, kicker: tagResult.kicker, sub: tagResult.sub }));
  check('标签结果卡片与排序栏', tagResult.cards === 4 && tagResult.pills.length === 4 && tagResult.active === '按更新查看' && tagResult.navActive === 'Tags 云集', `${tagResult.cards} 本 / ${tagResult.pills.join(' / ')} / active=${tagResult.active}`);
  check('标签结果页无横向溢出', tagResult.overflow <= 1, `overflow=${tagResult.overflow}px`);
  await shot(page, OUT, 'tags-result.png');
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 30000 }),
    page.evaluate(() => Array.from(document.querySelectorAll('.wk-filter-pill')).find((a) => a.textContent.trim() === '按热门查看')?.click()),
  ]);
  await delay(650);
  const tagSorted = await page.evaluate(() => ({
    url: location.href,
    cards: document.querySelectorAll('.wk-cat-card').length,
    active: document.querySelector('.wk-filter-pill.is-active')?.textContent.trim() || '',
    pills: document.querySelectorAll('.wk-filter-pill').length,
  }));
  check('标签结果排序切换', /(?:[?&])v=1(?:&|$)/.test(tagSorted.url) && tagSorted.active === '按热门查看' && tagSorted.pills === 4 && tagSorted.cards === 4, JSON.stringify(tagSorted));

  // ============ 书评列表 ============
  console.log('\n— 书评 —');
  await nav(page, '/modules/article/reviewslist.php');
  const reviews = await page.evaluate(() => ({
    title: document.querySelector('.wk-page-title')?.textContent.trim() || '',
    rows: document.querySelectorAll('.wk-review-row').length,
    tabs: Array.from(document.querySelectorAll('.wk-review-tab')).map((n) => n.textContent.trim()),
    active: document.querySelector('.wk-review-tab.is-active')?.textContent.trim() || '',
    pinned: document.querySelectorAll('.wk-review-row .wk-badge-red').length,
    bookLinks: document.querySelectorAll('.wk-review-row-book').length,
    stats: document.querySelector('.wk-review-row-stats')?.textContent.trim() || '',
    pager: document.querySelectorAll('.wk-pager a').length,
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  }));
  check('书评列表重写与筛选标签', reviews.title === '书评吐槽' && reviews.rows === 20 && reviews.tabs.includes('我的吐槽') && reviews.active === '全部吐槽' && reviews.pinned >= 1 && reviews.bookLinks >= 19, JSON.stringify({ rows: reviews.rows, tabs: reviews.tabs }));
  check('书评统计格式与分页', /回复/.test(reviews.stats) && /查看/.test(reviews.stats) && reviews.pager >= 10, reviews.stats);
  check('书评列表无横向溢出', reviews.overflow <= 1);
  await shot(page, OUT, 'reviews-list.png');

  await nav(page, '/modules/article/reviews.php?aid=3057');
  const bookReviews = await page.evaluate(() => {
    const form = document.querySelector('.wk-reply-card');
    return {
      title: document.querySelector('.wk-page-title')?.textContent.trim() || '',
      sub: document.querySelector('.wk-page-sub')?.textContent.replace(/\s+/g, ' ').trim() || '',
      rows: document.querySelectorAll('.wk-review-row').length,
      formInApp: Boolean(document.querySelector('#wk-app .wk-reply-card')),
      formAction: form?.getAttribute('action') || '',
      formMethod: form?.getAttribute('method') || '',
      titleInput: Boolean(form?.querySelector('input[name="ptitle"]')),
      contentInput: Boolean(form?.querySelector('textarea, iframe')),
      submit: Boolean(form?.querySelector('input[type="submit"], button[type="submit"]')),
      pager: document.querySelectorAll('.wk-pager a').length,
      originalFormHidden: (() => { const old = document.querySelector('form[name="frmreview"]'); return !old || old.closest('#wk-app') !== null; })(),
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  check('书籍书评页重写', bookReviews.title === '书评与吐槽' && bookReviews.rows === 20 && bookReviews.sub.includes('败北女角'), `${bookReviews.rows} 条`);
  check('发表书评表单被保留在纸间页面内', bookReviews.formInApp && bookReviews.formAction.includes('/modules/article/reviews.php?aid=3057') && bookReviews.formMethod.toLowerCase() === 'post' && bookReviews.titleInput && bookReviews.contentInput && bookReviews.submit, JSON.stringify({ action: bookReviews.formAction, titleInput: bookReviews.titleInput, content: bookReviews.contentInput, submit: bookReviews.submit }));
  check('书评分页与无溢出', bookReviews.pager >= 10 && bookReviews.overflow <= 1);
  await shot(page, OUT, 'reviews-book.png');
  await page.$eval('.wk-reply-section', (el) => el.scrollIntoView({ block: 'start' }));
  await delay(250);
  await shot(page, OUT, 'reviews-book-reply.png');

  // ============ 移动端 ============
  console.log('\n— 移动端 390×844 —');
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  for (const item of [
    { key: 'home', path: '/index.php' },
    { key: 'catalog', path: '/modules/article/articlelist.php' },
    { key: 'top', path: '/top.php' },
    { key: 'tags', path: '/modules/article/tags.php' },
    { key: 'reviews', path: '/modules/article/reviewslist.php' },
    { key: 'reviews-book', path: '/modules/article/reviews.php?aid=3057' },
  ]) {
    await nav(page, item.path);
    const info = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth - window.innerWidth, app: Boolean(document.querySelector('#wk-app')) }));
    check(`移动端 ${item.key} 无横向溢出`, info.overflow <= 1 && info.app, `overflow=${info.overflow}px`);
    await shot(page, OUT, `mobile-${item.key}.png`);
  }
  await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });

  // 深色截图
  await setSettings(popup, { theme: 'dark' });
  await nav(page, '/index.php');
  await shot(page, OUT, 'home-dark.png');
  await nav(page, '/modules/article/articlelist.php');
  await shot(page, OUT, 'catalog-dark.png');
  await nav(page, '/modules/article/tags.php');
  await shot(page, OUT, 'tags-dark.png');
  await setSettings(popup, { theme: 'light' });

  console.log('\n— 诊断 —');
  const ownWarnings = errors.filter((line) => /\[纸间\]/.test(line));
  check('没有纸间自身的运行时报错', ownWarnings.length === 0, ownWarnings.join(' || '));
  console.log(`\n结果：${results.length - failures}/${results.length} 通过，失败 ${failures}`);
  await fs.writeFile(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), failures, results, diagnostics: errors }, null, 2));
  await fs.writeFile(path.join(OUT, 'results.md'), ['# 纸间 · 登录后页面回归（本地真实夹具）', '', ...results.map((r) => `- ${r.pass ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ' — ' + r.detail : ''}`), '', `失败：${failures}`].join('\n'));
} catch (error) {
  failures += 1;
  console.error('VERIFY PAGES FAILED:', error);
  try {
    await fs.writeFile(path.join(OUT, 'failure.txt'), String(error && error.stack ? error.stack : error));
  } catch {
    /* ignore */
  }
  process.exitCode = 1;
} finally {
  await browser.close();
  if (failures > 0) process.exitCode = 1;
}
