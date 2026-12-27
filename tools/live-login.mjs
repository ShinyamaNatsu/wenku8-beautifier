import fs from 'node:fs/promises';
import path from 'node:path';
import { VERIFY, delay, goto, launch, newPage, openPopup, setSettings, settle, shot } from './harness.mjs';

/**
 * 一次性人工登录 + 登录后页面采集。
 * Chrome 127+ 的 App-Bound Encryption 让复制的 Cookie 无法解密，因此只能在独立验证配置里人工登录一次。
 * 本脚本不读取、不打印、不保存任何账号密码或 Cookie 值，只在下单后保存页面与截图。
 */
const OUT = path.join(VERIFY, 'live-capture');
const STATE = path.join(VERIFY, 'live-login');
await fs.mkdir(OUT, { recursive: true });
await fs.mkdir(STATE, { recursive: true });

const pages = [
  { key: 'home', path: '/index.php', delay: 0 },
  { key: 'articlelist', path: '/modules/article/articlelist.php', delay: 3200 },
  { key: 'toplist-allvisit', path: '/modules/article/toplist.php?sort=allvisit', delay: 3200 },
  { key: 'toplist-lastupdate', path: '/modules/article/toplist.php?sort=lastupdate', delay: 3200 },
  { key: 'tags', path: '/modules/article/tags.php', delay: 3200 },
  { key: 'reviewslist', path: '/modules/article/reviewslist.php', delay: 3200 },
  { key: 'reviews-book', path: '/modules/article/reviews.php?aid=3057', delay: 3200 },
  { key: 'top', path: '/top.php', delay: 3200 },
  { key: 'articlelist-full', path: '/modules/article/articlelist.php?fullflag=1', delay: 3200 },
  { key: 'book-full', path: '/book/3057.htm', delay: 3200 },
];

const browser = await launch({ extension: true });
let finished = false;
const status = { startedAt: new Date().toISOString(), loggedIn: false, captures: [], cookieNames: [] };

async function writeStatus(extra = {}) {
  Object.assign(status, extra, { updatedAt: new Date().toISOString() });
  await fs.writeFile(path.join(STATE, 'status.json'), JSON.stringify(status, null, 2));
}

try {
  const popup = await openPopup(browser);
  await setSettings(popup, {
    enabled: true,
    theme: 'light',
    reader: { theme: 'paper', font: 'serif', fontSize: 19, lineHeight: 2, width: 760, paragraphGap: 0.55, indent: true, align: 'justify' },
  });
  await popup.close();

  const page = await newPage(browser);
  const cdp = await page.createCDPSession();
  await cdp.send('Network.enable');
  const cookieNames = async () => {
    const { cookies } = await cdp.send('Network.getAllCookies');
    return cookies.filter((c) => /wenku8\.net$/i.test(c.domain)).map((c) => c.name);
  };

  await goto(page, 'https://www.wenku8.net/index.php', { extension: true });
  let names = await cookieNames();
  status.cookieNames = names;
  console.log('initial url:', page.url());
  console.log('initial wenku8 cookie names:', names.join(', ') || '(none)');

  let loggedIn = !page.url().includes('/login.php') && names.includes('jieqiUserInfo');
  if (!loggedIn) {
    // 让登录页更好认，并预先选好一年有效期（仅验证配置里的这一次登录）。
    await page
      .$eval('select[name="usecookie"]', (el) => {
        el.value = '315360000';
        el.dispatchEvent(new Event('change', { bubbles: true }));
      })
      .catch(() => {});
    await page.evaluate(() => {
      document.title = '纸间验证窗口 · 请在此登录轻小说文库';
    }).catch(() => {});
    await page.focus('#wk-auth-username').catch(() => {});
    await page.bringToFront();
    console.log('WAITING_FOR_LOGIN: 请在弹出的「纸间验证窗口」里完成登录；脚本不会读取或保存账号密码。');
    await writeStatus({ waiting: true, url: page.url() });

    const started = Date.now();
    while (Date.now() - started < 20 * 60 * 1000) {
      await delay(1000);
      try {
        names = await cookieNames();
        if (names.includes('jieqiUserInfo')) {
          loggedIn = true;
          break;
        }
      } catch {
        /* 登录跳转过程中执行上下文可能短暂变化 */
      }
    }
    if (!loggedIn) {
      console.log('LOGIN_TIMEOUT');
      await writeStatus({ loggedIn: false, error: 'login_timeout' });
      process.exitCode = 2;
      finished = true;
      throw new Error('login timeout');
    }
    console.log('LOGIN_DETECTED');
    await delay(1800);
    await settle(page, { extension: true });
    if (!/\/index\.php/i.test(page.url())) {
      await goto(page, 'https://www.wenku8.net/index.php', { extension: true });
    }
  } else {
    console.log('ALREADY_LOGGED_IN');
  }

  names = await cookieNames();
  status.loggedIn = true;
  status.cookieNames = names;
  await writeStatus({ loggedIn: true });
  console.log('logged-in cookie names:', names.join(', '));

  for (const item of pages) {
    try {
      if (item.delay) await delay(item.delay);
      await goto(page, `https://www.wenku8.net${item.path}`, { extension: true });
      const info = await page.evaluate(() => ({
        url: location.href,
        title: document.title,
        bodyClass: document.body.className,
        header: Boolean(document.querySelector('.wk-header')),
        app: Boolean(document.querySelector('#wk-app')),
        userLinks: Array.from(document.querySelectorAll('.wk-user-link')).map((a) => a.textContent.trim()),
        loginForm: Boolean(document.querySelector('input[name="username"]')),
        rateLimited: /rate limited|Error 1015|Just a moment|安全验证/.test(document.body.innerText || ''),
        text: (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 260),
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      }));
      status.captures.push({ key: item.key, path: item.path, ...info });
      if (info.rateLimited) {
        console.log('RATE_LIMITED on', item.key, '- stopping captures');
        await fs.writeFile(path.join(STATE, 'status.json'), JSON.stringify(status, null, 2));
        break;
      }
      const html = await page.content();
      await fs.writeFile(path.join(OUT, `${item.key}.html`), html, 'utf8');
      await shot(page, OUT, `${item.key}.png`);
      if (item.key === 'home' || item.key === 'articlelist') {
        await shot(page, OUT, `${item.key}-full.png`, { fullPage: true });
      }
      if (item.key === 'home') {
        const structure = await page.evaluate(() => ({
          userLinks: Array.from(document.querySelectorAll('.m_top a, .wk-user-link')).map((a) => ({ text: a.textContent.replace(/\s+/g, ' ').trim(), href: a.getAttribute('href') })).slice(0, 20),
          mains: Array.from(document.querySelectorAll('.main')).map((m) => ({
            id: m.id || '',
            cls: m.className,
            children: m.children.length,
            text: (m.innerText || '').replace(/\s+/g, ' ').slice(0, 180),
            boxes: Array.from(m.children).slice(0, 12).map((c) => ({ tag: c.tagName, id: c.id || '', cls: typeof c.className === 'string' ? c.className : '', w: Math.round(c.getBoundingClientRect().width), h: Math.round(c.getBoundingClientRect().height), text: (c.innerText || '').replace(/\s+/g, ' ').slice(0, 80) })),
          })),
        }));
        await fs.writeFile(path.join(STATE, 'home-structure.json'), JSON.stringify(structure, null, 2));
      }
      console.log('captured', item.key, '|', info.title, '| userLinks:', info.userLinks.join(','), '| overflow:', info.overflow);
    } catch (error) {
      status.captures.push({ key: item.key, path: item.path, error: String(error).slice(0, 300) });
      console.log('capture failed', item.key, String(error).slice(0, 200));
    }
  }

  await writeStatus({ done: true });
  console.log('LIVE_CAPTURE_DONE');
  finished = true;
} catch (error) {
  console.log('LIVE_LOGIN_FAILED:', error.message);
  await writeStatus({ error: String(error).slice(0, 300), done: true }).catch(() => {});
  process.exitCode = 1;
} finally {
  if (!finished) await writeStatus({ done: true }).catch(() => {});
  await browser.close();
}
