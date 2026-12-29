import fs from 'node:fs/promises';
import path from 'node:path';
import { VERIFY, delay, goto, launch, newPage, openPopup, setSettings, shot, useLocalFixtures } from './harness.mjs';

/**
 * 跨页面细节回归：旧搜索结果不再重叠、全站封面 3D 悬停、首页随机推荐瀑布流。
 */
const OUT = path.join(VERIFY, 'verify-polish');
const PROFILE = path.join(VERIFY, 'polish-profile');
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

async function hoverCover(page, selector) {
  await page.evaluate((sel) => document.querySelector(sel)?.scrollIntoView({ block: 'center' }), selector);
  await delay(300);
  const handle = await page.$(selector);
  if (!handle) return { found: false };
  const box = await handle.boundingBox();
  if (!box) return { found: true, box: null };
  await page.mouse.move(box.x + box.width * 0.84, box.y + box.height * 0.2);
  await delay(320);
  return page.evaluate((sel) => {
    const node = document.querySelector(sel);
    return {
      found: true,
      cls: node?.className || '',
      transform: node?.style.transform || '',
      hover3d: node?.classList.contains('wk-hover3d') || false,
    };
  }, selector);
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

  // 首页：随机推荐瀑布流与卡片 3D 悬停
  await goto(page, `${BASE}/index.php`, { extension: true });
  await page.waitForFunction(() => Boolean(document.querySelector('.wk-explore')), { timeout: 15000 });
  await delay(1600);
  const explore = await page.evaluate(() => ({
    cards: document.querySelectorAll('.wk-explore-card').length,
    covers: document.querySelectorAll('.wk-explore-cover').length,
    hoverReady: document.querySelectorAll('.wk-explore-cover.wk-hover3d').length,
    columns: getComputedStyle(document.querySelector('.wk-explore-grid')).columnCount,
    status: document.querySelector('.wk-explore-status')?.textContent || '',
    cardHeights: Array.from(document.querySelectorAll('.wk-explore-card')).slice(0, 8).map((c) => Math.round(c.getBoundingClientRect().height)),
  }));
  check(
    '首页随机推荐以瀑布流加载首批书',
    explore.cards >= 12 &&
      explore.covers === explore.cards &&
      explore.hoverReady === explore.cards &&
      Number(explore.columns) >= 2 &&
      new Set(explore.cardHeights).size >= 2 &&
      explore.status.includes('继续下滑'),
    JSON.stringify(explore)
  );
  const exploreHover = await hoverCover(page, '.wk-explore-cover');
  check(
    '随机推荐封面悬停产生 3D 倾斜',
    exploreHover.found && exploreHover.hover3d && /rotateX/.test(exploreHover.transform) && /rotateY/.test(exploreHover.transform),
    JSON.stringify(exploreHover)
  );
  const homeHover = await hoverCover(page, '.wk-card-cover');
  check(
    '首页书卡封面悬停产生 3D 倾斜',
    homeHover.found && homeHover.hover3d && /rotateX/.test(homeHover.transform) && /rotateY/.test(homeHover.transform),
    JSON.stringify(homeHover)
  );
  await shot(page, OUT, 'home-explore.png', { fullPage: true });

  // 书库与书籍详情
  await goto(page, `${BASE}/modules/article/articlelist.php`, { extension: true });
  await page.waitForFunction(() => Boolean(document.querySelector('.wk-catalog-page')), { timeout: 12000 });
  await delay(500);
  const catalogHover = await hoverCover(page, '.wk-cat-cover');
  check(
    '书库书卡封面悬停产生 3D 倾斜',
    catalogHover.found && catalogHover.hover3d && /rotateX/.test(catalogHover.transform) && /rotateY/.test(catalogHover.transform),
    JSON.stringify(catalogHover)
  );

  await goto(page, `${BASE}/book/3057.htm`, { extension: true });
  await page.waitForFunction(() => Boolean(document.querySelector('.wk-book-page')), { timeout: 12000 });
  await delay(500);
  const bookHover = await hoverCover(page, '.wk-book-cover');
  check(
    '书籍详情封面悬停产生 3D 倾斜',
    bookHover.found && bookHover.hover3d && /rotateX/.test(bookHover.transform) && /rotateY/.test(bookHover.transform),
    JSON.stringify(bookHover)
  );

  // 合成旧搜索结果：固定 136px 的浮动条目在纸间字号下不再溢出覆盖
  const searchResult = await page.evaluate(async () => {
    const item = (i, title) => `<div style="width:373px;height:136px;float:left;margin:5px 0px 5px 5px;">
      <div style="width:95px;float:left;"><a href="/book/${3000 + i}.htm"><img src="https://img.wenku8.com/image/3/${3000 + i}/${3000 + i}s.jpg" height="130" width="90"></a></div>
      <div style="margin-top:2px;">
        <b><a style="font-size:13px;" href="/book/${3000 + i}.htm">${title}</a></b>
        <p>作者:作者名/分类:文库</p>
        <p>更新:2026-12-29/字数:120K/连载中</p>
        <p>Tags:<span style="font-weight:bold;color:#1b74bc;">校园 青春 恋爱 欢乐向</span></p>
        <p>简介:这是一段足够长的简介，用来模拟旧搜索结果里超过固定高度的内容，确认纸条不会被下一行盖住。</p>
        <p><a href="/book/${3000 + i}.htm">我要阅读</a> | <a href="/modules/article/addbookcase.php?bid=${3000 + i}">加入书架</a> | <a href="/modules/article/uservote.php?id=${3000 + i}">推荐本书</a></p>
      </div></div>`;
    const titles = ['想辩倒她大概是不可能的事', '我和班上第二可爱的女生成为朋友', '我们不可能成为恋人！', '败北女角太多了！'];
    const html = `<div class="main"><table class="grid" width="100%"><caption>“可”搜索结果</caption><tbody><tr><td>${titles.map((title, i) => item(i, title)).join('')}<div style="clear:both"></div></td></tr></tbody></table></div>`;
    document.body.className = 'wk-shell';
    document.body.innerHTML = html;
    await new Promise((resolve) => setTimeout(resolve, 350));
    return Array.from(document.querySelectorAll('div[style*="height:136px"][style*="float:left"]')).map((node) => {
      const rect = node.getBoundingClientRect();
      return {
        height: Math.round(rect.height),
        clientHeight: node.clientHeight,
        scrollHeight: node.scrollHeight,
        overflow: node.scrollHeight > node.clientHeight + 2,
      };
    });
  });
  check(
    '旧搜索结果条目不再因固定高度而文字叠加',
    searchResult.length === 4 && searchResult.every((item) => item.height > 136 && !item.overflow),
    JSON.stringify(searchResult)
  );

  // 合成通用页上的书本图片同样获得 3D 悬停
  const genericHover = await hoverCover(page, '.main img');
  check(
    '通用旧页面书本图片悬停产生 3D 倾斜',
    genericHover.found && genericHover.hover3d && /rotateX/.test(genericHover.transform) && /rotateY/.test(genericHover.transform),
    JSON.stringify(genericHover)
  );
  await shot(page, OUT, 'search-generic.png', { fullPage: true });

  const ownWarnings = browser.__wkErrors.filter((line) => /\[纸间\]/.test(line));
  check('没有纸间自身的运行时报错', ownWarnings.length === 0, ownWarnings.join(' || '));

  console.log(`\n结果：${results.length - failures}/${results.length} 通过，失败 ${failures}`);
  await fs.writeFile(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), failures, results, diagnostics: browser.__wkErrors }, null, 2));
  await fs.writeFile(path.join(OUT, 'results.md'), ['# 纸间 · 跨页面细节回归', '', ...results.map((r) => `- ${r.pass ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ' — ' + r.detail : ''}`), '', `失败：${failures}`].join('\n'));
} catch (error) {
  failures += 1;
  console.error('VERIFY POLISH FAILED:', error);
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
