import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');
export const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const PROFILE = path.join(ROOT, 'verification', 'profile');
export const EXTENSION = path.join(ROOT, 'extension');
export const VERIFY = path.join(ROOT, 'verification');

export const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function launch({ extension = true, width = 1440, height = 1000, profile = PROFILE, extraArgs = [], extensionPath = EXTENSION } = {}) {
  const args = [
    '--enable-unsafe-extension-debugging',
    '--no-first-run',
    '--no-default-browser-check',
    '--lang=zh-CN',
    '--hide-scrollbars',
    '--disable-session-crashed-bubble',
    '--hide-crash-restore-bubble',
    `--window-size=${width},${height}`,
    '--window-position=30,30',
    ...extraArgs,
  ];
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: false,
    pipe: true,
    enableExtensions: Boolean(extension),
    protocolTimeout: 60000,
    ignoreDefaultArgs: ['--enable-automation'],
    userDataDir: profile,
    defaultViewport: { width, height, deviceScaleFactor: 1 },
    args,
  });
  browser.__wkErrors = [];
  if (extension) {
    // 注意：enableExtensions 传路径数组时 puppeteer 不会真正等待安装完成，这里显式安装。
    const id = await browser.installExtension(extensionPath);
    browser.__wkExtensionId = id;
    await delay(300);
  }
  return browser;
}

export async function newPage(browser, { width = 1440, height = 1000 } = {}) {
  const page = await browser.newPage();
  const version = (await browser.version()).replace(/^.*?Chrome\//, '');
  const ua = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${version} Safari/537.36`;
  await page.setUserAgent(ua);
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  page.on('pageerror', (err) => {
    const message = `[pageerror] ${page.url()} :: ${String(err).slice(0, 400)}`;
    browser.__wkErrors.push(message);
    console.log(message);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (/favicon|Failed to load resource/.test(text)) return;
      const message = `[console] ${page.url()} :: ${text.slice(0, 300)}`;
      browser.__wkErrors.push(message);
      console.log(message);
    } else if ((msg.type() === 'warn' || msg.type() === 'warning') && /\[纸间\]/.test(msg.text())) {
      const message = `[纸间 warn] ${page.url()} :: ${msg.text().slice(0, 400)}`;
      browser.__wkErrors.push(message);
      console.log(message);
    }
  });
  installAutoFront(page);
  return page;
}

/**
 * 后台标签页里 Puppeteer 的 scrollIntoViewIfNeeded 依赖 IntersectionObserver，可能一直不返回。
 * 在每次真实点击 / 输入 / 截图前把目标标签页切到前台，避免测试脚本自己卡死。
 */
function installAutoFront(page) {
  const wrap = (method, before) => {
    const original = page[method].bind(page);
    page[method] = async (...args) => {
      await before();
      return original(...args);
    };
  };
  const front = async () => {
    await page.bringToFront().catch(() => {});
    await delay(40);
  };
  wrap('click', front);
  wrap('type', front);
  wrap('screenshot', front);
}

export async function settle(page, { extension = true, timeout = 25000 } = {}) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const title = await page.title().catch(() => '');
    const challenged =
      /请稍候|Just a moment|安全验证|验证成功/.test(title) ||
      (await page.$('#challenge-running,#challenge-stage,iframe[src*="challenge"]').catch(() => null));
    if (!challenged) break;
    await delay(600);
  }
  if (extension) {
    await page
      .waitForFunction(() => !document.documentElement.classList.contains('wk-booting'), { timeout: 8000 })
      .catch(() => {});
  }
  await delay(700);
}

export async function goto(page, url, { extension = true, waitUntil = 'domcontentloaded', timeout = 60000 } = {}) {
  const response = await page.goto(url, { waitUntil, timeout });
  await settle(page, { extension });
  return response;
}

export async function extensionId(browser) {
  if (browser.__wkExtensionId) return browser.__wkExtensionId;
  const extensions = await browser.extensions();
  for (const [id, info] of extensions) {
    if (info && typeof info.name === 'string' && info.name.includes('纸间')) return id;
  }
  const first = extensions.keys().next().value;
  return first || '';
}

/** 通过扩展页面（popup 的 origin）直接改存储，作为测试场景的前置准备。 */
export const FIXTURE_DIR = path.join(VERIFY, 'fixtures');

/** 把已抓取的真实页面保存为本地夹具，用于不打扰站点的交互回归。 */
export async function ensureFixtures() {
  await fs.mkdir(FIXTURE_DIR, { recursive: true });
  const map = {
    'login.html': ['research/utf8_login_page.html', false],
    'book-3057.html': ['research/utf8_book_3057.html', false],
    'toc-3057.html': ['research/utf8_novel_3057_index.html', false],
    'chapter-184159.html': ['research/utf8_novel_3057_184159.html', false],
    'chapter-illust-125425.html': ['research/utf8_novel_3057_125425.html', false],
    'home-live.html': ['verification/fixtures/home-live.html', true],
    'articlelist-live.html': ['verification/fixtures/articlelist-live.html', true],
    'articlelist-full-live.html': ['verification/fixtures/articlelist-full-live.html', true],
    'toplist-allvisit-live.html': ['verification/fixtures/toplist-allvisit-live.html', true],
    'toplist-lastupdate-live.html': ['verification/fixtures/toplist-lastupdate-live.html', true],
    'tags-live.html': ['verification/fixtures/tags-live.html', true],
    'tags-result-live.html': ['verification/fixtures/tags-result-live.html', true],
    'reviewslist-live.html': ['verification/fixtures/reviewslist-live.html', true],
    'reviews-book-live.html': ['verification/fixtures/reviews-book-live.html', true],
    'top-live.html': ['verification/fixtures/top-live.html', true],
  };
  for (const [name, [source, prebuilt]] of Object.entries(map)) {
    const dest = path.join(FIXTURE_DIR, name);
    try {
      await fs.access(dest);
      if (!prebuilt) continue;
    } catch {
      if (prebuilt) {
        // 清洗后的真实页面夹具由 make-fixtures.mjs 生成；不存在时跳过，由测试按需生成。
        continue;
      }
      let html = await fs.readFile(path.join(ROOT, source), 'utf8');
      // 夹具里没有 lastchapter.php 的重定向逻辑，改成确定的下一章地址方便本地交互测试。
      html = html.replace(/https:\/\/www\.wenku8\.net\/modules\/article\/lastchapter\.php\?aid=3057&dynamic=0/g, '125417.htm');
      await fs.writeFile(dest, html, 'utf8');
    }
  }
}

function fixtureFor(url) {
  const u = new URL(url);
  if (u.hostname !== 'www.wenku8.net' && u.hostname !== 'wenku8.net') return null;
  const p = u.pathname;
  if (p === '/login.php') return 'login.html';
  if (p === '/' || p === '/index.php') return 'home-live.html';
  if (p === '/book/3057.htm' || p === '/modules/article/articleinfo.php') return 'book-3057.html';
  if (p === '/novel/3/3057/index.htm') return 'toc-3057.html';
  if (p === '/novel/3/3057/125425.htm') return 'chapter-illust-125425.html';
  if (/^\/novel\/3\/3057\/\d+\.htm$/.test(p)) return 'chapter-184159.html';
  if (p === '/modules/article/articlelist.php') {
    return u.searchParams.get('fullflag') === '1' ? 'articlelist-full-live.html' : 'articlelist-live.html';
  }
  if (p === '/modules/article/toplist.php') {
    return u.searchParams.get('sort') === 'lastupdate' ? 'toplist-lastupdate-live.html' : 'toplist-allvisit-live.html';
  }
  if (p === '/top.php') return 'top-live.html';
  if (p === '/tags.php' || p === '/modules/article/tags.php') {
    // 带 t 的是某个标签的筛选结果页，与 Tags 云集索引页是两种布局。
    return u.searchParams.get('t') ? 'tags-result-live.html' : 'tags-live.html';
  }
  if (p === '/modules/article/bookcase.php' || p === '/bookcase.php') {
    return u.searchParams.get('classid') === '1' ? 'bookcase-empty-live.html' : 'bookcase-live.html';
  }
  if (p === '/modules/article/reviewslist.php') return 'reviewslist-live.html';
  if (p === '/modules/article/reviews.php') return 'reviews-book-live.html';
  return null;
}

/**
 * 本地夹具模式：文档用真实抓取的 HTML，样式/脚本请求全部中断，只放行封面与插图域名。
 * 仅用于界面回归，不作为最终真实站点的验证结论。
 */
export async function useLocalFixtures(page) {
  await ensureFixtures();
  const cache = new Map();
  await page.setRequestInterception(true);
  page.on('request', async (request) => {
    try {
      if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
        const file = fixtureFor(request.url());
        if (file) {
          if (!cache.has(file)) cache.set(file, await fs.readFile(path.join(FIXTURE_DIR, file), 'utf8'));
          await request.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: cache.get(file) });
          return;
        }
        await request.abort();
        return;
      }
      // 首页随机推荐会 fetch 书库列表；本地夹具模式下同样按路径返回对应夹具。
      if (request.resourceType() === 'fetch' || request.resourceType() === 'xhr') {
        const file = fixtureFor(request.url());
        if (file) {
          if (!cache.has(file)) cache.set(file, await fs.readFile(path.join(FIXTURE_DIR, file), 'utf8'));
          await request.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: cache.get(file) });
          return;
        }
      }
      if (request.resourceType() === 'image' && /^https:\/\/(?:img\.wenku8\.com|pic\.777743\.xyz|avatar\.wenku8\.com)\//.test(request.url())) {
        await request.continue();
        return;
      }
      await request.abort();
    } catch {
      /* 页面关闭时可能已失效 */
    }
  });
}

export async function openPopup(browser) {
  const id = await extensionId(browser);
  if (!id) throw new Error('找不到已加载的扩展');
  const page = await newPage(browser, { width: 380, height: 760 });
  await page.goto(`chrome-extension://${id}/src/popup/popup.html`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => Boolean(window.WK && window.WK.settings && window.WK.settings.current), { timeout: 8000 }).catch(() => {});
  await delay(400);
  return page;
}

export async function setSettings(popup, patch) {
  await popup.evaluate(async (p) => {
    const key = 'wk8.settings';
    const cur = (await chrome.storage.local.get(key))[key] || {};
    const next = {
      ...cur,
      ...p,
      reader: { ...(cur.reader || {}), ...(p.reader || {}) },
    };
    await chrome.storage.local.set({ [key]: next });
  }, patch);
  await delay(350);
}

export async function screenshot(page, file, { fullPage = false } = {}) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file, fullPage });
  return file;
}

export async function shot(page, dir, name, opts = {}) {
  return screenshot(page, path.join(dir, name), opts);
}
