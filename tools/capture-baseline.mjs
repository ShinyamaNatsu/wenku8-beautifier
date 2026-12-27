import fs from 'node:fs/promises';
import path from 'node:path';
import { VERIFY, delay, goto, launch, newPage, shot, settle } from './harness.mjs';

/**
 * 验证前基线：不加载扩展，用同一个 Chrome 配置访问真实站点，保存“改造前”的页面截图与 HTML。
 * 需要验证配置里已有人工登录状态；不会提交任何表单。
 */
const OUT = path.join(VERIFY, 'baseline-live');
await fs.mkdir(OUT, { recursive: true });
const pages = [
  { key: 'home', path: '/index.php', delay: 0 },
  { key: 'book', path: '/book/3057.htm', delay: 3800 },
  { key: 'toc', path: '/novel/3/3057/index.htm', delay: 3800 },
  { key: 'chapter', path: '/novel/3/3057/184159.htm', delay: 3800 },
  { key: 'illust', path: '/novel/3/3057/125425.htm', delay: 3800 },
];
const browser = await launch({ extension: false });
try {
  const page = await newPage(browser);
  const summary = [];
  for (const item of pages) {
    if (item.delay) await delay(item.delay);
    const response = await goto(page, `https://www.wenku8.net${item.path}`, { extension: false });
    await settle(page, { extension: false });
    const info = await page.evaluate(() => ({
      url: location.href,
      title: document.title,
      hasExtHeader: Boolean(document.querySelector('#wk-header, #wk-app')),
      bodyClass: document.body.className,
      rateLimited: /rate limited|Error 1015|Just a moment|安全验证/.test(document.body.innerText || ''),
      width: document.documentElement.scrollWidth,
      height: document.documentElement.scrollHeight,
    }));
    summary.push({ key: item.key, status: response?.status(), ...info });
    console.log(item.key, JSON.stringify(info));
    if (info.rateLimited) break;
    await fs.writeFile(path.join(OUT, `${item.key}.html`), await page.content(), 'utf8');
    await shot(page, OUT, `${item.key}.png`);
    if (item.key === 'home' || item.key === 'chapter') await shot(page, OUT, `${item.key}-full.png`, { fullPage: true });
  }
  await fs.writeFile(path.join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));
  console.log('BASELINE_DONE');
} catch (error) {
  console.error('BASELINE FAILED:', error);
  process.exitCode = 1;
} finally {
  await browser.close();
}
