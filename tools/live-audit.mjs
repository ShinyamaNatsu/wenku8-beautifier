import fs from 'node:fs/promises';
import path from 'node:path';
import { VERIFY, delay, goto, launch, newPage, openPopup, setSettings, shot, settle } from './harness.mjs';

/**
 * 真实站点巡检：只访问页面、截图、记录 DOM 概况，不做表单提交。
 * 用于观察尚未完全重写的页面在纸间外壳下的表现。
 */
const OUT = path.join(VERIFY, 'live-audit');
await fs.mkdir(OUT, { recursive: true });
const custom = process.argv.slice(2);
const targets = custom.length
  ? custom.map((item) => {
      const [key, p] = item.split('=');
      return { key, path: p || key };
    })
  : [
      { key: 'home', path: '/index.php' },
      { key: 'articlelist', path: '/modules/article/articlelist.php' },
      { key: 'toplist', path: '/modules/article/toplist.php?sort=allvisit' },
      { key: 'top', path: '/top.php' },
      { key: 'tags', path: '/modules/article/tags.php' },
      { key: 'reviewslist', path: '/modules/article/reviewslist.php' },
      { key: 'reviews-book', path: '/modules/article/reviews.php?aid=3057' },
      { key: 'register', path: '/register.php' },
      { key: 'userdetail', path: '/userdetail.php' },
      { key: 'bookcase', path: '/modules/article/bookcase.php' },
      { key: 'reviewshow', path: '/modules/article/reviewshow.php?rid=324192' },
    ];

const browser = await launch({ extension: true });
const summary = [];
try {
  const popup = await openPopup(browser);
  await setSettings(popup, { enabled: true, theme: 'light' });
  await popup.close();
  const page = await newPage(browser);
  for (const target of targets) {
    await delay(3200);
    try {
      await goto(page, `https://www.wenku8.net${target.path}`, { extension: true });
      await settle(page, { extension: true });
      const info = await page.evaluate(() => {
        const q = (sel) => document.querySelectorAll(sel).length;
        const main = document.querySelector('#wk-app > main');
        const oldVisible = Array.from(document.querySelectorAll('body > *')).filter((el) => {
          if (el.id === 'wk-app' || ['SCRIPT', 'STYLE', 'LINK', 'NOSCRIPT', 'TEMPLATE'].includes(el.tagName)) return false;
          const style = getComputedStyle(el);
          return style.display !== 'none' && style.visibility !== 'hidden' && el.getClientRects().length > 0;
        }).map((el) => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.classList.length ? '.' + Array.from(el.classList).slice(0, 2).join('.') : ''}`);
        return {
          url: location.pathname + location.search,
          title: document.title,
          bodyClass: document.body.className,
          app: Boolean(document.querySelector('#wk-app')),
          mainClass: main ? main.className : '',
          header: Boolean(document.querySelector('#wk-header')),
          userLinks: Array.from(document.querySelectorAll('.wk-user-name, .wk-user-link')).map((a) => a.textContent.trim()),
          counts: {
            cards: q('.wk-card'),
            catCards: q('.wk-cat-card'),
            reviewRows: q('.wk-review-row'),
            tags: q('.wk-tag-chip'),
            topCards: q('.wk-top-card'),
            replyForms: q('.wk-reply-card'),
            oldBlocks: q('.main .block'),
            oldTables: q('.main table.grid'),
          },
          oldVisible,
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          height: document.documentElement.scrollHeight,
          appText: (document.querySelector('#wk-app')?.innerText || '').replace(/\s+/g, ' ').slice(0, 220),
        };
      });
      info.key = target.key;
      info.rateLimited = await page.evaluate(() => /rate limited|Error 1015|Just a moment|安全验证/.test(document.body.innerText || ''));
      summary.push(info);
      await fs.writeFile(path.join(OUT, `${target.key}.html`), await page.content(), 'utf8');
      await shot(page, OUT, `${target.key}.png`);
      await shot(page, OUT, `${target.key}-full.png`, { fullPage: true });
      console.log(target.key, JSON.stringify({ ...info, appText: undefined }));
      if (info.rateLimited) {
        console.log('RATE LIMITED - stopping');
        break;
      }
    } catch (error) {
      summary.push({ key: target.key, error: String(error).slice(0, 300) });
      console.log('FAILED', target.key, String(error).slice(0, 200));
      break;
    }
  }
  await fs.writeFile(path.join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));
  console.log('own warnings:', browser.__wkErrors.filter((line) => /\[纸间\]/.test(line)).join('\n') || '(none)');
  console.log('AUDIT_DONE');
} catch (error) {
  console.error('AUDIT FAILED:', error);
  process.exitCode = 1;
} finally {
  await browser.close();
}
