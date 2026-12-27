import fs from 'node:fs/promises';
import path from 'node:path';
import { VERIFY, delay, goto, launch, newPage, openPopup, setSettings, shot, useLocalFixtures } from './harness.mjs';

const OUT = path.join(VERIFY, 'preview-pages');
await fs.mkdir(OUT, { recursive: true });
const browser = await launch({ extension: true });
try {
  const popup = await openPopup(browser);
  await setSettings(popup, { enabled: true, theme: 'light' });
  await popup.close();
  const page = await newPage(browser);
  await useLocalFixtures(page);
  const targets = [
    { key: 'home', path: '/index.php' },
    { key: 'articlelist', path: '/modules/article/articlelist.php' },
    { key: 'articlelist-full', path: '/modules/article/articlelist.php?fullflag=1' },
    { key: 'toplist', path: '/modules/article/toplist.php?sort=allvisit' },
    { key: 'toplist-update', path: '/modules/article/toplist.php?sort=lastupdate' },
    { key: 'top', path: '/top.php' },
    { key: 'tags', path: '/modules/article/tags.php' },
    { key: 'reviewslist', path: '/modules/article/reviewslist.php' },
    { key: 'reviews-book', path: '/modules/article/reviews.php?aid=3057' },
  ];
  for (const target of targets) {
    await goto(page, `https://www.wenku8.net${target.path}`, { extension: true });
    const info = await page.evaluate(() => {
      const q = (sel) => document.querySelectorAll(sel).length;
      return {
        url: location.pathname + location.search,
        bodyClass: document.body.className,
        hasApp: Boolean(document.querySelector('#wk-app')),
        mainClass: document.querySelector('#wk-app > main')?.className || '',
        cards: q('.wk-card'),
        catalogCards: q('.wk-cat-card'),
        volumes: q('.wk-volume'),
        tabs: q('.wk-rank-tab'),
        userNames: Array.from(document.querySelectorAll('.wk-user-name, .wk-user-link')).map((a) => a.textContent.trim()),
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        height: document.documentElement.scrollHeight,
        title: document.querySelector('.wk-home-title, .wk-catalog-title, .wk-page-title, .wk-bookshelf .wk-section-title')?.textContent.trim() || '',
        h1: document.querySelector('.wk-page-title')?.textContent.trim() || document.querySelector('.wk-section-title')?.textContent.trim() || '',
        appText: (document.querySelector('#wk-app')?.innerText || '').replace(/\s+/g, ' ').slice(0, 180),
      };
    });
    console.log(target.key, JSON.stringify(info));
    await shot(page, OUT, `${target.key}.png`);
    if (['home', 'articlelist', 'tags', 'reviews-book'].includes(target.key)) {
      await shot(page, OUT, `${target.key}-full.png`, { fullPage: true });
    }
  }
  console.log('own warnings:', browser.__wkErrors.filter((l) => /\[纸间\]/.test(l)).join('\n') || '(none)');
} catch (error) {
  console.error('PREVIEW FAILED:', error);
  process.exitCode = 1;
} finally {
  await browser.close();
}
