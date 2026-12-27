import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'verification', 'live-capture');
const OUT = path.join(ROOT, 'verification', 'fixtures');
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const map = {
  'home.html': 'home-live.html',
  'articlelist.html': 'articlelist-live.html',
  'articlelist-full.html': 'articlelist-full-live.html',
  'toplist-allvisit.html': 'toplist-allvisit-live.html',
  'toplist-lastupdate.html': 'toplist-lastupdate-live.html',
  'tags.html': 'tags-live.html',
  'reviewslist.html': 'reviewslist-live.html',
  'reviews-book.html': 'reviews-book-live.html',
  'top.html': 'top-live.html',
};

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-first-run', '--no-default-browser-check', '--disable-gpu'],
});
await fs.mkdir(OUT, { recursive: true });
try {
  for (const [source, dest] of Object.entries(map)) {
    const page = await browser.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    page.on('request', (request) => {
      if (request.url().startsWith('file:')) request.continue().catch(() => {});
      else request.abort().catch(() => {});
    });
    // 截图抓下来的文件是 UTF-8，但页面里的 meta 仍写着 gbk；用 setContent 以 UTF-8 字符串注入，避免按 gbk 误解码。
    const sourceHtml = await fs.readFile(path.join(SRC, source), 'utf8');
    await page.setContent(sourceHtml, { waitUntil: 'domcontentloaded', timeout: 30000 });
    const cleaned = await page.evaluate(() => {
      for (const node of Array.from(document.querySelectorAll('#wk-header, #wk-footer, #wk-app, .wk-toast, meta#wk-theme-color'))) node.remove();
      for (const node of Array.from(document.querySelectorAll('link[href*="chrome-extension"], style[data-wk], script[src*="chrome-extension"]'))) node.remove();
      const html = document.documentElement;
      for (const attr of ['data-wk-enabled', 'data-wk-theme', 'style']) html.removeAttribute(attr);
      const body = document.body;
      body.className = '';
      for (const attr of ['data-wk-reader-theme', 'style']) body.removeAttribute(attr);
      return '<!doctype html>\n' + html.outerHTML;
    });
    await fs.writeFile(path.join(OUT, dest), cleaned, 'utf8');
    console.log('fixture', dest, Buffer.byteLength(cleaned));
    await page.close();
  }
} finally {
  await browser.close();
}
