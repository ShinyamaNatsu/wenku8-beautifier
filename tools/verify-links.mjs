import fs from 'node:fs/promises';
import path from 'node:path';
import { VERIFY, delay, goto, launch, newPage, openPopup, setSettings, shot, useLocalFixtures } from './harness.mjs';

/**
 * 链接交互回归：悬停不出现下划线，原本以下划线/虚线下划线提示的行动链接改为圆角按钮态。
 * 使用本地真实夹具 + 一个合成的通用外壳页（不读取登录态）。
 */
const OUT = path.join(VERIFY, 'verify-links');
const PROFILE = path.join(VERIFY, 'link-profile');
const BASE = 'https://www.wenku8.net';
await fs.mkdir(OUT, { recursive: true });
const results = [];
let failures = 0;
function check(name, pass, detail = '') {
  const ok = Boolean(pass);
  results.push({ name, pass: ok, detail: String(detail ?? '') });
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
}

async function hover(page, selector) {
  await page.bringToFront();
  await page.hover(selector);
  await delay(320);
}

async function style(page, selector) {
  return page.$eval(selector, (el) => {
    const s = getComputedStyle(el);
    return {
      textDecorationLine: s.textDecorationLine,
      textDecoration: s.textDecoration,
      backgroundColor: s.backgroundColor,
      borderRadius: s.borderRadius,
      boxShadow: s.boxShadow,
      borderTopColor: s.borderTopColor,
    };
  });
}

const genericHtml = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>书架 · 通用外壳测试</title></head>
<body>
<div class="m_top"><div class="fl">轻小说文库欢迎您 [<a href="/login.php">登录</a>]</div><div class="fr"><a href="/other/help.php">用户帮助</a></div></div>
<div class="main">
  <div id="left">
    <div class="block"><div class="blocktitle"><span class="txt">用户设置</span></div><div class="blockcontent"><ul>
      <li><a href="/userdetail.php">用户资料</a></li><li><a href="/modules/article/bookcase.php">我的书架</a></li>
    </ul></div></div>
  </div>
  <div id="centerm"><div id="content">
    <div class="gridtop">您的书架可收藏 600 本，已收藏 2 本，本组有 2 本。 选择分组 <select><option>默认书架</option></select></div>
    <table class="grid" width="100%"><tbody>
      <tr><th>名称</th><th>作者</th><th>最新章节</th><th>操作</th></tr>
      <tr><td class="even"><a href="/book/3057.htm">示例轻小说</a></td><td class="odd"><a href="/authorarticle.php?author=demo">示例作者</a></td><td class="even"><a href="/novel/3/3057/184159.htm">示例最新章节</a></td><td class="even"><a href="#">移除</a></td></tr>
      <tr><td class="even"><a href="/book/3057.htm">第二本书的标题稍微长一点</a></td><td class="odd"><a href="/authorarticle.php?author=demo2">第二作者</a></td><td class="even"><a href="/novel/3/3057/184159.htm">插图</a></td><td class="even"><a href="#">移除</a></td></tr>
    </tbody></table>
  </div></div>
</div>
<div class="m_foot"><b>轻小说文库</b>测试页面</div>
</body></html>`;

await fs.rm(PROFILE, { recursive: true, force: true });
await fs.mkdir(PROFILE, { recursive: true });
let browser = null;
try {
  browser = await launch({ extension: true, profile: PROFILE });
  const popup = await openPopup(browser);
  await setSettings(popup, { enabled: true, theme: 'dark' });
  await popup.close();

  const page = await newPage(browser);
  await useLocalFixtures(page);

  // 登录页：注册 / 找回密码链接与返回链接改成按钮态
  await goto(page, `${BASE}/login.php`, { extension: true });
  await delay(650);
  const authLinks = await style(page, '.wk-auth-links a');
  await hover(page, '.wk-auth-links a');
  const authHover = await style(page, '.wk-auth-links a');
  await hover(page, '.wk-auth-back');
  const backHover = await style(page, '.wk-auth-back');
  check(
    '登录页辅助链接悬停无下划线且为圆角按钮',
    authLinks.textDecorationLine === 'none' && authHover.textDecorationLine === 'none' && authHover.backgroundColor !== 'rgba(0, 0, 0, 0)' && authHover.borderRadius !== '0px' && backHover.textDecorationLine === 'none' && backHover.backgroundColor !== 'rgba(0, 0, 0, 0)',
    JSON.stringify({ authLinks, authHover, backHover })
  );
  await shot(page, OUT, 'login-link-buttons.png');

  // 书籍详情：作者链接是实体按钮，悬停不出现下划线
  await goto(page, `${BASE}/book/3057.htm`, { extension: true });
  const authorRest = await style(page, '.wk-book-author a');
  await hover(page, '.wk-book-author a');
  const authorHover = await style(page, '.wk-book-author a');
  check(
    '书籍作者链接是圆角按钮且悬停无下划线',
    authorRest.textDecorationLine === 'none' && authorHover.textDecorationLine === 'none' && authorHover.borderRadius === '999px' && authorHover.backgroundColor !== authorRest.backgroundColor && authorHover.borderTopColor !== authorRest.borderTopColor,
    JSON.stringify({ authorRest, authorHover })
  );
  await shot(page, OUT, 'book-author-button.png');

  // 目录页：返回书页 / 加入书架 / 推荐本书是按钮
  await goto(page, `${BASE}/novel/3/3057/index.htm`, { extension: true });
  await hover(page, '.wk-toc-sidelinks a');
  const tocHover = await style(page, '.wk-toc-sidelinks a');
  check(
    '目录侧链是圆角按钮且悬停无下划线',
    tocHover.textDecorationLine === 'none' && tocHover.borderRadius === '999px' && tocHover.backgroundColor !== 'rgba(0, 0, 0, 0)',
    JSON.stringify(tocHover)
  );
  await shot(page, OUT, 'toc-side-buttons.png');

  // 通用外壳页（旧表格页面）：悬停给圆角按钮底板，不出现下划线
  const genericPage = await newPage(browser);
  const genericUrl = `${BASE}/other/help.php`;
  await genericPage.setRequestInterception(true);
  genericPage.on('request', async (request) => {
    try {
      if (request.isNavigationRequest() && request.frame() === genericPage.mainFrame() && request.url() === genericUrl) {
        await request.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: genericHtml });
        return;
      }
      await request.abort();
    } catch {
      /* ignore */
    }
  });
  await goto(genericPage, genericUrl, { extension: true });
  await genericPage
    .waitForFunction(() => document.body.classList.contains('wk-shell') && Boolean(document.querySelector('#wk-header')), { timeout: 8000 })
    .catch(() => {});
  const genericRest = await genericPage.evaluate(() => {
    const links = Array.from(document.querySelectorAll('.main a'));
    return {
      shell: document.body.classList.contains('wk-shell'),
      count: links.length,
      allNoUnderline: links.every((a) => getComputedStyle(a).textDecorationLine === 'none'),
      first: links[0] ? getComputedStyle(links[0]).textDecorationLine : '',
    };
  });
  await hover(genericPage, '.main table.grid a');
  const genericHover = await style(genericPage, '.main table.grid a');
  check(
    '通用旧页面中的链接不显示下划线',
    genericRest.shell && genericRest.count >= 6 && genericRest.allNoUnderline,
    JSON.stringify(genericRest)
  );
  check(
    '通用旧页面书链悬停为圆角按钮态',
    genericHover.textDecorationLine === 'none' && genericHover.backgroundColor !== 'rgba(0, 0, 0, 0)' && genericHover.borderRadius === '8px' && genericHover.boxShadow !== 'none',
    JSON.stringify(genericHover)
  );
  await shot(genericPage, OUT, 'generic-help-hover.png');

  const ownWarnings = browser.__wkErrors.filter((line) => /\[纸间\]/.test(line));
  check('没有纸间自身的运行时报错', ownWarnings.length === 0, ownWarnings.join(' || '));

  console.log(`\n结果：${results.length - failures}/${results.length} 通过，失败 ${failures}`);
  await fs.writeFile(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), failures, results, diagnostics: browser.__wkErrors }, null, 2));
  await fs.writeFile(path.join(OUT, 'results.md'), ['# 纸间 · 链接按钮化验证', '', ...results.map((r) => `- ${r.pass ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ' — ' + r.detail : ''}`), '', `失败：${failures}`].join('\n'));
} catch (error) {
  failures += 1;
  console.error('VERIFY LINKS FAILED:', error);
  try {
    await fs.writeFile(path.join(OUT, 'failure.txt'), String(error && error.stack ? error.stack : error));
    await fs.writeFile(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), failures, results, failure: String(error) }, null, 2));
  } catch (_) {
    /* ignore */
  }
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (failures > 0) process.exitCode = 1;
}
