import fs from 'node:fs/promises';
import path from 'node:path';
import { VERIFY, delay, goto, launch, newPage, openPopup, setSettings, shot, useLocalFixtures } from './harness.mjs';

/**
 * 我的书架：现代 3D 书架、真本书翻出吸附、整理与导航动效回归。
 * 使用合成书架夹具（32 本、两个分组），不包含真实用户书名。
 */
const OUT = path.join(VERIFY, 'verify-shelf');
const PROFILE = path.join(VERIFY, 'shelf-profile');
const BASE = 'https://www.wenku8.net';
const BOOKCASE = '/modules/article/bookcase.php';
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
  await goto(page, `${BASE}/login.php`, { extension: true });
  await page.evaluate(() => {
    localStorage.setItem('wk8.user', JSON.stringify({
      loggedIn: true,
      name: '读者',
      links: [{ label: '退出登录', href: '/login.php?action=logout' }],
      utility: [{ label: '联系管理员', href: '/newmessage.php?tosys=1' }, { label: '用户帮助', href: '/other/help.php' }],
      at: Date.now(),
    }));
  });
  await goto(page, `${BASE}${BOOKCASE}`, { extension: true });
  await page.waitForFunction(() => Boolean(document.querySelector('.wk-shelf-page')), { timeout: 12000 });
  await delay(500);

  const initial = await page.evaluate(() => {
    const books = Array.from(document.querySelectorAll('.wk-shelf-book'));
    const cover = document.querySelector('.wk-shelf-cover-img');
    return {
      page: Boolean(document.querySelector('.wk-shelf-page')),
      navActive: document.querySelector('.wk-nav-link.is-active')?.textContent.trim() || '',
      navShelves: Array.from(document.querySelectorAll('.wk-nav-link')).some((a) => a.textContent.trim() === '书架'),
      books: books.length,
      rows: document.querySelectorAll('.wk-shelf-row').length,
      selectedCount: document.querySelectorAll('.wk-shelf-book.is-selected').length,
      selectedIndex: books.findIndex((b) => b.classList.contains('is-selected')),
      firstTitle: books[0]?.title || '',
      displayedTitle: document.querySelector('.wk-shelf-title')?.textContent.trim() || '',
      coverSrc: cover?.getAttribute('src') || '',
      stageRead: document.querySelector('.wk-shelf-primary')?.getAttribute('href') || '',
      stageDetail: document.querySelector('.wk-shelf-detail')?.getAttribute('href') || '',
      groups: Array.from(document.querySelectorAll('.wk-shelf-group')).map((a) => ({ label: a.textContent.trim(), active: a.classList.contains('is-active'), href: a.getAttribute('href') || '' })),
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  check(
    '书架页面重建、导航高亮与 32 本书分组',
    initial.page && initial.navShelves && initial.navActive === '书架' && initial.books === 32 && initial.rows === 2 && initial.groups.length === 6 && initial.groups[0].active && initial.groups[0].label === '默认书架' && initial.overflow <= 1,
    JSON.stringify({ page: initial.page, navActive: initial.navActive, books: initial.books, rows: initial.rows, groups: initial.groups.map((g) => g.label), overflow: initial.overflow })
  );
  check(
    '首位书籍自动选中并吸附到展示区',
    initial.selectedCount === 1 &&
      initial.selectedIndex === 0 &&
      initial.displayedTitle === initial.firstTitle &&
      /\/image\/3\/3057\/3057s\.jpg$/.test(initial.coverSrc) &&
      initial.stageRead.includes('/readbookcase.php?aid=3057') &&
      initial.stageDetail.includes('/book/3057.htm'),
    JSON.stringify({ title: initial.displayedTitle, cover: initial.coverSrc, read: initial.stageRead, detail: initial.stageDetail })
  );
  const volume = await page.evaluate(() => {
    const cover = document.querySelector('.wk-shelf-cover');
    const fly = document.querySelector('.wk-shelf-cover-fly');
    return {
      transformStyle: cover ? getComputedStyle(cover).transformStyle : '',
      faces: Array.from(document.querySelectorAll('.wk-book3d-face')).map((f) => f.className.split(' ').pop()),
      body: Boolean(document.querySelector('.wk-shelf-cabinet')),
    };
  });
  check(
    '书本是真 3D 体积（六面，非平面卡片）',
    volume.transformStyle === 'preserve-3d' &&
      ['wk-book3d-front', 'wk-book3d-back', 'wk-book3d-spine', 'wk-book3d-pages', 'wk-book3d-top', 'wk-book3d-bottom'].every((name) => volume.faces.includes(name)),
    JSON.stringify(volume)
  );
  await shot(page, OUT, 'shelf-light.png', { fullPage: true });

  // 悬停选中：展示区的真 3D 书本绕 Y 轴翻出并吸附
  const books = await page.$$('.wk-shelf-book');
  const target = books[4];
  const targetBox = await target.boundingBox();
  await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 2);
  await delay(90);
  const hovered = await page.evaluate(() => {
    const list = Array.from(document.querySelectorAll('.wk-shelf-book'));
    const fly = document.querySelector('.wk-shelf-cover-fly');
    const selected = document.querySelector('.wk-shelf-book.is-selected');
    return {
      selectedIndex: list.findIndex((b) => b.classList.contains('is-selected')),
      title: document.querySelector('.wk-shelf-title')?.textContent.trim() || '',
      expectedTitle: list[4]?.title || '',
      selectedCount: document.querySelectorAll('.wk-shelf-book.is-selected').length,
      selectedTransform: selected ? getComputedStyle(selected).transform : '',
      flying: fly ? fly.getAnimations().length : 0,
      meta: document.querySelector('.wk-shelf-meta')?.textContent.replace(/\s+/g, ' ').trim().slice(0, 180) || '',
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  check(
    '悬停书脊触发选中与 3D 吸附',
    hovered.selectedIndex === 4 &&
      hovered.selectedCount === 1 &&
      hovered.title === hovered.expectedTitle &&
      hovered.flying > 0 &&
      hovered.selectedTransform !== 'none' &&
      hovered.meta.includes('05 / 32') &&
      hovered.overflow <= 1,
    JSON.stringify(hovered)
  );
  const snap3d = await page.evaluate(() => {
    const fly = document.querySelector('.wk-shelf-cover-fly');
    const anim = fly?.getAnimations()[0];
    const frames = anim?.effect?.getKeyframes?.().map((frame) => frame.transform || '') || [];
    return { flying: Boolean(anim), first: frames[0] || '', hasFlip: frames.some((frame) => /rotateY\((?:[6-9]\d)deg\)/.test(frame)), lateral: frames[0] ? /translate3d\((?!0px,)/.test(frames[0]) : false };
  });
  check(
    '选中吸附是绕 Y 轴的 3D 翻书动画，不是横向平移',
    snap3d.flying && snap3d.hasFlip && !snap3d.lateral,
    JSON.stringify(snap3d)
  );
  await shot(page, OUT, 'shelf-hover.png', { fullPage: true });

  // 封面跟随指针的 3D 倾斜
  const cover = await page.$('.wk-shelf-cover-tilt');
  const coverBox = await cover.boundingBox();
  await page.mouse.move(coverBox.x + coverBox.width * 0.9, coverBox.y + coverBox.height * 0.12);
  await delay(180);
  const tilt = await page.evaluate(() => {
    const node = document.querySelector('.wk-shelf-cover-tilt');
    return {
      tiltX: node?.style.getPropertyValue('--wk-tilt-x') || '',
      tiltY: node?.style.getPropertyValue('--wk-tilt-y') || '',
      tilting: node?.classList.contains('is-tilting') || false,
    };
  });
  check(
    '展示封面随指针 3D 倾斜',
    tilt.tilting && tilt.tiltX !== '' && tilt.tiltY !== '' && tilt.tiltX !== '0deg' && tilt.tiltY !== '0deg',
    JSON.stringify(tilt)
  );
  await shot(page, OUT, 'shelf-tilt.png', { fullPage: true });

  // 方向键在书脊间移动选中
  await page.focus('.wk-shelf-book.is-selected');
  await page.keyboard.press('ArrowRight');
  await delay(180);
  const keyboard = await page.evaluate(() => {
    const list = Array.from(document.querySelectorAll('.wk-shelf-book'));
    const selected = document.querySelector('.wk-shelf-book.is-selected');
    return {
      selectedIndex: list.findIndex((b) => b.classList.contains('is-selected')),
      title: document.querySelector('.wk-shelf-title')?.textContent.trim() || '',
      expectedTitle: list[5]?.title || '',
      focusedIndex: list.indexOf(document.activeElement),
    };
  });
  check(
    '书脊方向键切换选中与焦点',
    keyboard.selectedIndex === 5 && keyboard.focusedIndex === 5 && keyboard.title === keyboard.expectedTitle,
    JSON.stringify(keyboard)
  );

  // 整理模式
  await page.click('.wk-shelf-manage-toggle');
  await delay(220);
  const manageOn = await page.evaluate(() => ({
    barHidden: document.querySelector('.wk-shelf-manage')?.hidden,
    cabManage: document.querySelector('.wk-shelf-cabinet')?.classList.contains('is-managing'),
    roles: Array.from(document.querySelectorAll('.wk-shelf-book')).slice(0, 2).map((b) => b.getAttribute('role')),
    applyDisabled: document.querySelector('.wk-shelf-manage-apply')?.disabled,
    count: document.querySelector('.wk-shelf-manage-count')?.textContent.trim() || '',
  }));
  check(
    '进入整理模式：勾选框、批量操作栏与禁用确认',
    manageOn.barHidden === false && manageOn.cabManage && manageOn.roles.every((role) => role === 'checkbox') && manageOn.applyDisabled === true && manageOn.count === '已选 0 本',
    JSON.stringify(manageOn)
  );
  await page.click('.wk-shelf-book.is-selected');
  await delay(160);
  const manageChecked = await page.evaluate(() => ({
    checked: document.querySelectorAll('.wk-shelf-book.is-checked').length,
    count: document.querySelector('.wk-shelf-manage-count')?.textContent.trim() || '',
    applyDisabled: document.querySelector('.wk-shelf-manage-apply')?.disabled,
    ariaChecked: document.querySelector('.wk-shelf-book.is-checked')?.getAttribute('aria-checked'),
  }));
  await shot(page, OUT, 'shelf-manage.png', { fullPage: true });
  await page.click('.wk-shelf-manage-toggle');
  await delay(200);
  const manageOff = await page.evaluate(() => ({
    barHidden: document.querySelector('.wk-shelf-manage')?.hidden,
    cabManage: document.querySelector('.wk-shelf-cabinet')?.classList.contains('is-managing'),
    checked: document.querySelectorAll('.wk-shelf-book.is-checked').length,
    roles: Array.from(document.querySelectorAll('.wk-shelf-book')).slice(0, 2).map((b) => ({ role: b.getAttribute('role'), pressed: b.getAttribute('aria-pressed') })),
  }));
  check(
    '点选书籍勾选后退出整理模式并恢复浏览态',
    manageChecked.checked === 1 &&
      manageChecked.count === '已选 1 本' &&
      manageChecked.applyDisabled === false &&
      manageChecked.ariaChecked === 'true' &&
      manageOff.barHidden === true &&
      manageOff.cabManage === false &&
      manageOff.checked === 0 &&
      manageOff.roles.every((role) => role.role === null && (role.pressed === 'true' || role.pressed === 'false')),
    JSON.stringify({ manageChecked, manageOff })
  );

  // 切换到空分组
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 30000 }),
    page.click('.wk-shelf-group[href*="classid=1"]'),
  ]);
  await page.waitForFunction(() => Boolean(document.querySelector('.wk-shelf-page')), { timeout: 12000 });
  await delay(350);
  const empty = await page.evaluate(() => ({
    books: document.querySelectorAll('.wk-shelf-book').length,
    emptyText: document.querySelector('.wk-shelf-empty')?.textContent.replace(/\s+/g, ' ').trim() || '',
    activeGroup: document.querySelector('.wk-shelf-group.is-active')?.textContent.trim() || '',
    manage: Boolean(document.querySelector('.wk-shelf-manage-toggle')),
    navActive: document.querySelector('.wk-nav-link.is-active')?.textContent.trim() || '',
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  }));
  check(
    '分组切换进入空书架状态',
    empty.books === 0 && empty.emptyText.includes('这一层还空着') && empty.activeGroup === '第1组书架' && empty.manage === false && empty.navActive === '书架' && empty.overflow <= 1,
    JSON.stringify(empty)
  );
  await shot(page, OUT, 'shelf-empty.png', { fullPage: true });

  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 30000 }),
    page.click('.wk-shelf-group[href*="classid=0"]'),
  ]);
  await page.waitForFunction(() => Boolean(document.querySelector('.wk-shelf-page')), { timeout: 12000 });
  await delay(350);

  // 导航栏指针追光与弹簧动效
  const nav = await page.$('.wk-nav');
  const navBox = await nav.boundingBox();
  await page.mouse.move(navBox.x + navBox.width * 0.45, navBox.y + navBox.height / 2);
  await delay(450);
  const navEffect = await page.evaluate(() => {
    const node = document.querySelector('.wk-nav');
    const style = getComputedStyle(node, '::before');
    return {
      glowing: node?.classList.contains('is-glowing') || false,
      opacity: style.opacity,
      navX: node?.style.getPropertyValue('--wk-nav-x') || '',
    };
  });
  await page.mouse.move(20, 20);
  check('导航栏指针追光生效', navEffect.glowing && Number(navEffect.opacity) > 0.4 && navEffect.navX !== '', JSON.stringify(navEffect));

  // 移动端：页面不溢出，书层在卡片内横向滚动
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await goto(page, `${BASE}${BOOKCASE}`, { extension: true });
  await page.waitForFunction(() => Boolean(document.querySelector('.wk-shelf-page')), { timeout: 12000 });
  await delay(450);
  const mobile = await page.evaluate(() => {
    const row = document.querySelector('.wk-shelf-row-books');
    const stage = document.querySelector('.wk-shelf-stage');
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      books: document.querySelectorAll('.wk-shelf-book').length,
      rowScrollable: Boolean(row && row.scrollWidth > row.clientWidth + 20),
      stageWidth: Math.round(stage?.getBoundingClientRect().width || 0),
      viewport: window.innerWidth,
    };
  });
  check(
    '移动端书架不溢出且书层内部横向滚动',
    mobile.overflow <= 1 && mobile.books === 32 && mobile.rowScrollable && mobile.stageWidth <= mobile.viewport,
    JSON.stringify(mobile)
  );
  await shot(page, OUT, 'shelf-mobile.png', { fullPage: true });

  // 深色主题
  await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
  await setSettings(popup, { theme: 'dark' });
  await goto(page, `${BASE}${BOOKCASE}`, { extension: true });
  await page.waitForFunction(() => Boolean(document.querySelector('.wk-shelf-page')), { timeout: 12000 });
  await delay(450);
  const dark = await page.evaluate(() => ({
    theme: document.documentElement.getAttribute('data-wk-theme'),
    page: Boolean(document.querySelector('.wk-shelf-page')),
    titleColor: getComputedStyle(document.querySelector('.wk-shelf-title')).color,
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  }));
  check('书架支持深色主题且无溢出', dark.theme === 'dark' && dark.page && dark.titleColor === 'rgb(232, 228, 218)' && dark.overflow <= 1, JSON.stringify(dark));
  await shot(page, OUT, 'shelf-dark.png', { fullPage: true });
  await setSettings(popup, { theme: 'light' });

  const ownWarnings = browser.__wkErrors.filter((line) => /\[纸间\]/.test(line));
  check('没有纸间自身的运行时报错', ownWarnings.length === 0, ownWarnings.join(' || '));

  console.log(`\n结果：${results.length - failures}/${results.length} 通过，失败 ${failures}`);
  await fs.writeFile(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), failures, results, diagnostics: browser.__wkErrors }, null, 2));
  await fs.writeFile(path.join(OUT, 'results.md'), ['# 纸间 · 我的书架回归', '', ...results.map((r) => `- ${r.pass ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ' — ' + r.detail : ''}`), '', `失败：${failures}`].join('\n'));
} catch (error) {
  failures += 1;
  console.error('VERIFY SHELF FAILED:', error);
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
