import fs from 'node:fs/promises';
import path from 'node:path';
import {
  VERIFY,
  delay,
  goto,
  launch,
  newPage,
  openPopup,
  setSettings,
  settle,
  shot,
  useLocalFixtures,
} from './harness.mjs';

const LOCAL = process.env.LOCAL !== '0';
const OUT = path.join(VERIFY, LOCAL ? 'verify-local' : 'verify-live');
await fs.mkdir(OUT, { recursive: true });

const BASE = 'https://www.wenku8.net';
const results = [];
let failures = 0;

function check(name, pass, detail = '') {
  const ok = Boolean(pass);
  results.push({ name, pass: ok, detail: String(detail ?? '') });
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
}

function section(title) {
  console.log(`\n— ${title} —`);
}

const DEFAULTS = {
  enabled: true,
  theme: 'light',
  reader: { theme: 'paper', font: 'serif', fontSize: 19, lineHeight: 2, width: 760, paragraphGap: 0.55, indent: true, align: 'justify' },
};

async function nav(page, pathname) {
  const response = await goto(page, BASE + pathname, { extension: true });
  if (response && response.status() === 429) throw new Error(`429 rate limited: ${pathname}`);
  const blocked = await page.evaluate(() => /rate limited|Error 1015|Just a moment|安全验证/.test(document.body.innerText || '')).catch(() => false);
  if (blocked) throw new Error(`站点风控/限流拦截：${pathname}`);
}

async function clearWkLocal(page) {
  await page.evaluate(() => {
    for (let i = localStorage.length - 1; i >= 0; i -= 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith('wk8.')) localStorage.removeItem(key);
    }
  });
}

async function setInput(page, selector, value) {
  await page.$eval(
    selector,
    (el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    },
    value
  );
  await delay(180);
}

// 截图前清空浏览器自动填充的登录信息，避免账号/密码从验证配置泄漏到截图里。
async function blankAuthFields(page) {
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('.wk-auth-form input')) {
      if (el.type === 'password' || el.name === 'username' || el.name === 'password' || el.autocomplete === 'username') {
        el.value = '';
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  await delay(120);
}

async function openReaderPanel(page) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await delay(250);
  const barVisible = await page.evaluate(() => {
    const reader = document.querySelector('.wk-reader');
    return Boolean(reader && !reader.classList.contains('wk-bars-hidden'));
  });
  if (barVisible) await page.click('.wk-bar-aa');
  else await page.evaluate(() => document.querySelector('.wk-bar-aa')?.click());
  await delay(480);
}

async function navByKeyboard(page, key, expectedPathPart) {
  await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 30000 }), page.keyboard.press(key)]);
  await settle(page, { extension: true });
  if (expectedPathPart) check(`键盘 ${key} 导航到 ${expectedPathPart}`, page.url().includes(expectedPathPart), page.url());
}

async function stored(popup) {
  return popup.evaluate(async () => (await chrome.storage.local.get('wk8.settings'))['wk8.settings']);
}

/** 后台标签页里 ElementHandle.click 的滚动等待可能不返回，交互前先切到前台。 */
async function pclick(popup, page, selector) {
  await popup.bringToFront();
  await delay(100);
  await popup.click(selector);
  await delay(400);
  await page.bringToFront();
  await delay(100);
}

async function pinput(popup, page, selector, value) {
  await popup.bringToFront();
  await delay(100);
  await setInput(popup, selector, value);
  await page.bringToFront();
  await delay(100);
}

const browser = await launch({ extension: true });
let popup = null;
try {
  popup = await openPopup(browser);
  await popup.setViewport({ width: 380, height: 760, deviceScaleFactor: 1 });
  await setSettings(popup, DEFAULTS);

  const page = await newPage(browser);
  if (LOCAL) await useLocalFixtures(page);

  // ============================================================
  section('登录页');
  await nav(page, '/login.php');
  await clearWkLocal(page);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await settle(page, { extension: true });
  await page.evaluate(() => { window.__wkMarker = 'alive'; });

  check('登录页进入重写模式', await page.evaluate(() => document.body.classList.contains('wk-auth-mode') && Boolean(document.querySelector('.wk-auth'))));
  check('登录页不再显示旧站导航', await page.evaluate(() => {
    if (document.querySelector('.wk-header')) return false;
    return ['.m_top', '.m_head', '.nav', '.m_foot'].every((sel) => {
      const el = document.querySelector(sel);
      return !el || getComputedStyle(el).display === 'none';
    });
  }));
  const loginForm = await page.evaluate(() => {
    const form = document.querySelector('.wk-auth-form');
    return {
      action: form?.getAttribute('action') || '',
      method: (form?.getAttribute('method') || '').toLowerCase(),
      names: Array.from(form?.querySelectorAll('input, select') || []).map((el) => el.getAttribute('name')).filter(Boolean),
      labels: form?.querySelectorAll('.wk-field > label').length || 0,
      notice: document.querySelector('.wk-auth-notice')?.textContent || '',
      noticeOpen: document.querySelector('.wk-auth-notice')?.hasAttribute('open') || false,
    };
  });
  check('表单提交到原站登录接口', loginForm.action.includes('/login.php?do=submit') && loginForm.method === 'post', loginForm.action);
  check('保留用户名 / 密码 / 有效期字段', ['username', 'password', 'usecookie', 'action'].every((n) => loginForm.names.includes(n)), loginForm.names.join(','));
  check('表单有可访问的标签', loginForm.labels >= 3, `${loginForm.labels} labels`);
  check('站点历史公告被保留且默认折叠', /本站正式关闭/.test(loginForm.notice) && loginForm.noticeOpen === false);

  const beforePwd = await page.$eval('#wk-auth-password', (el) => el.type);
  await page.click('.wk-password-toggle');
  const afterPwd = await page.$eval('#wk-auth-password', (el) => el.type);
  check('密码可见性切换生效', beforePwd === 'password' && afterPwd === 'text', `${beforePwd} → ${afterPwd}`);
  await page.click('.wk-password-toggle');
  await blankAuthFields(page);

  await shot(page, OUT, 'login-light.png');
  await page.click('.wk-auth-panel-top [data-wk-theme-toggle]');
  await delay(350);
  check('登录页主题切换即时生效', await page.evaluate(() => document.documentElement.dataset.wkTheme === 'dark' && getComputedStyle(document.body).backgroundColor === 'rgb(14, 17, 18)'), await page.evaluate(() => getComputedStyle(document.body).backgroundColor));
  await page.evaluate(() => { window.__wkMarker = 'alive'; });
  await pclick(popup, page, '#pp-theme-seg button[data-theme="light"]');
  check('弹窗切换浅色时页面不刷新', await page.evaluate(() => window.__wkMarker === 'alive' && document.documentElement.dataset.wkTheme === 'light'));
  await blankAuthFields(page);
  await shot(page, OUT, 'login-light.png');
  // 深色截图：重新切回深色再截
  await pclick(popup, page, '#pp-theme-seg button[data-theme="dark"]');
  await blankAuthFields(page);
  await shot(page, OUT, 'login-dark.png');
  await pclick(popup, page, '#pp-theme-seg button[data-theme="light"]');

  // ============================================================
  section('书籍详情页');
  await nav(page, '/book/3057.htm');
  await page.waitForFunction(() => {
    const img = document.querySelector('.wk-book-cover img');
    return img && img.complete && img.naturalWidth > 0;
  }, { timeout: 9000 }).catch(() => {});
  const book = await page.evaluate(() => ({
    bodyClass: document.body.className,
    title: document.querySelector('.wk-book-title')?.textContent.trim() || '',
    tags: Array.from(document.querySelectorAll('.wk-tag')).map((n) => n.textContent.trim()),
    meta: Array.from(document.querySelectorAll('.wk-meta-item')).map((n) => n.textContent.replace(/\s+/g, ' ').trim()),
    related: document.querySelectorAll('.wk-card').length,
    reviews: document.querySelectorAll('.wk-review-item').length,
    coverOk: (() => { const img = document.querySelector('.wk-book-cover img'); return Boolean(img && img.complete && img.naturalWidth > 0); })(),
    originalHidden: (() => { const el = document.querySelector('.m_head'); return !el || getComputedStyle(el).display === 'none'; })(),
    headerVisible: (() => { const el = document.querySelector('.wk-header'); return Boolean(el && el.getBoundingClientRect().height > 40); })(),
    latest: document.querySelector('.wk-latest')?.getAttribute('href') || '',
    actions: Array.from(document.querySelectorAll('.wk-book-actions .wk-btn')).map((a) => a.textContent.replace(/\s+/g, ' ').trim()),
    actionHrefs: Array.from(document.querySelectorAll('.wk-book-actions .wk-btn')).map((a) => a.getAttribute('href')),
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  }));
  check('书籍页进入重写模式', book.bodyClass.includes('wk-rebuilt'));
  check('书名正确', book.title === '败北女角太多了！(败犬女主太多了！)', book.title);
  check('元信息完整', book.meta.length === 4, book.meta.join(' / '));
  check('标签解析完整', book.tags.length >= 5, book.tags.join(' '));
  check('相关推荐渲染', book.related >= 5, `${book.related} 本`);
  check('书评渲染', book.reviews >= 1, `${book.reviews} 条`);
  check('封面加载成功', book.coverOk);
  check('旧站头部被隐藏且新头部可见', book.originalHidden && book.headerVisible);
  check('操作按钮与链接齐全', book.actions.length >= 3 && book.actionHrefs.every((h) => typeof h === 'string' && h.length > 0), book.actions.join(' | '));
  check('书籍页无横向溢出', book.overflow <= 1, `overflow=${book.overflow}px`);
  await shot(page, OUT, 'book-light.png');

  // 搜索面板
  await page.click('.wk-search-trigger');
  await delay(250);
  const searchOpen = await page.evaluate(() => ({
    hidden: document.querySelector('.wk-search-panel')?.hidden ?? true,
    focused: document.activeElement?.classList.contains('wk-search-input') || false,
    method: document.querySelector('.wk-search-form')?.getAttribute('method'),
    action: document.querySelector('.wk-search-form')?.getAttribute('action') || '',
    types: Array.from(document.querySelectorAll('.wk-search-select option')).map((o) => o.value),
  }));
  check('搜索面板可打开并聚焦输入框', searchOpen.hidden === false && searchOpen.focused, JSON.stringify(searchOpen));
  check('搜索表单指向原站 /so.php（POST）', searchOpen.method === 'post' && searchOpen.action.endsWith('/so.php') && searchOpen.types.includes('author'), searchOpen.action);
  await page.type('.wk-search-input', '败北');
  await shot(page, OUT, 'book-search.png');
  await page.keyboard.press('Escape');
  await delay(200);
  check('Escape 关闭搜索并归还焦点', await page.evaluate(() => document.querySelector('.wk-search-panel').hidden && document.activeElement?.classList.contains('wk-search-trigger')));
  await page.keyboard.press('/');
  await delay(200);
  check('快捷键 / 打开搜索', await page.evaluate(() => document.querySelector('.wk-search-panel').hidden === false));
  await page.keyboard.press('Escape');

  // 下载折叠
  await page.click('.wk-download-summary');
  await delay(200);
  const download = await page.evaluate(() => ({
    open: document.querySelector('.wk-download')?.hasAttribute('open') || false,
    links: Array.from(document.querySelectorAll('.wk-download-link')).map((a) => a.textContent.trim()),
  }));
  check('电子书下载折叠列表可用', download.open && download.links.length >= 2, download.links.join(' | '));
  await shot(page, OUT, 'book-download-open.png');
  await page.click('.wk-download-summary');

  // 头部主题切换 + 深色截图
  await page.click('.wk-header [data-wk-theme-toggle]');
  await delay(350);
  check('头部主题切换为深色', await page.evaluate(() => document.documentElement.dataset.wkTheme === 'dark' && getComputedStyle(document.body).backgroundColor === 'rgb(14, 17, 18)'));
  await shot(page, OUT, 'book-dark.png');
  await pclick(popup, page, '#pp-theme-seg button[data-theme="light"]');
  check('弹窗主题切换同步到书籍页', await page.evaluate(() => document.documentElement.dataset.wkTheme === 'light' && getComputedStyle(document.body).backgroundColor === 'rgb(242, 239, 231)'));

  // ============================================================
  section('小说目录页');
  await nav(page, '/novel/3/3057/index.htm');
  const toc = await page.evaluate(() => ({
    volumes: document.querySelectorAll('.wk-volume').length,
    chapters: document.querySelectorAll('.wk-chapter-item').length,
    openVolumes: document.querySelectorAll('.wk-volume[open]').length,
    current: document.querySelectorAll('.wk-chapter-link.is-current').length,
    chapterFont: parseFloat(getComputedStyle(document.querySelector('.wk-chapter-link .wk-chapter-title')).fontSize),
    continueText: document.querySelector('.wk-toc-continue')?.textContent.replace(/\s+/g, ' ').trim() || '',
    continueHref: document.querySelector('.wk-toc-continue')?.getAttribute('href') || '',
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    coverOk: (() => { const img = document.querySelector('.wk-toc-cover img'); return Boolean(img && img.complete && img.naturalWidth > 0); })(),
  }));
  check('目录卷数与章节数完整', toc.volumes >= 10 && toc.chapters >= 200, `${toc.volumes} 卷 / ${toc.chapters} 章`);
  check('默认只展开第一卷', toc.openVolumes === 1, `open=${toc.openVolumes}`);
  check('章节标题字号正常（无跨页样式污染）', toc.chapterFont > 13 && toc.chapterFont < 20, `${toc.chapterFont}px`);
  check('目录页封面加载成功', toc.coverOk);
  check('目录页无横向溢出', toc.overflow <= 1, `overflow=${toc.overflow}px`);
  await shot(page, OUT, 'toc-light.png');

  await setInput(page, '.wk-toc-search input', '插图');
  await delay(220);
  const filtered = await page.evaluate(() => {
    const items = Array.from(document.querySelectorAll('.wk-chapter-item')).filter((n) => !n.hidden);
    return {
      count: items.length,
      titles: items.map((n) => n.querySelector('.wk-chapter-title')?.textContent || ''),
      emptyHidden: document.querySelector('.wk-toc-empty')?.hidden ?? false,
      open: Array.from(document.querySelectorAll('.wk-volume')).filter((d) => !d.hidden && d.open).length,
    };
  });
  check('章节搜索命中「插图」', filtered.count > 0 && filtered.titles.every((t) => t.includes('插图')), `${filtered.count} 章`);
  check('搜索无结果时显示空状态', await (async () => {
    await setInput(page, '.wk-toc-search input', 'zzzzzz');
    await delay(220);
    return page.evaluate(() => document.querySelector('.wk-toc-empty')?.hidden === false && Array.from(document.querySelectorAll('.wk-chapter-item')).every((n) => n.hidden));
  })());
  await setInput(page, '.wk-toc-search input', '');
  await delay(220);
  check('清空搜索后恢复目录', await page.evaluate(() => {
    const items = Array.from(document.querySelectorAll('.wk-chapter-item')).filter((n) => !n.hidden);
    return items.length >= 200 && document.querySelector('.wk-toc-empty')?.hidden === true;
  }));
  await page.click('.wk-tool-btn[aria-label="全部收起"]');
  await delay(200);
  check('全部收起可用', await page.evaluate(() => document.querySelectorAll('.wk-volume[open]').length === 0));
  await page.click('.wk-tool-btn[aria-label="全部展开"]');
  await delay(200);
  check('全部展开可用', await page.evaluate(() => Array.from(document.querySelectorAll('.wk-volume')).filter((d) => !d.hidden).every((d) => d.open)));

  // ============================================================
  section('阅读器：基础与设置');
  const chapterPath = '/novel/3/3057/184159.htm';
  await page.evaluate(() => localStorage.removeItem('wk8.pos:/novel/3/3057/184159.htm'));
  await nav(page, chapterPath);
  const reader0 = await page.evaluate(() => {
    const article = document.querySelector('.wk-article');
    const sheet = document.querySelector('.wk-reader-sheet');
    return {
      title: document.querySelector('.wk-reader-title')?.textContent.trim() || '',
      paragraphs: document.querySelectorAll('.wk-article .wk-p').length,
      hasOldContent: Boolean(document.querySelector('.wk-article #contentdp')),
      oldHidden: (() => { const el = document.querySelector('#content'); return !el || el.getClientRects().length === 0; })(),
      watermark: /本文来自|最新最全的日本动漫轻小说/.test(document.querySelector('.wk-article')?.innerText || ''),
      prev: document.querySelector('.wk-end-prev')?.getAttribute('href') || '',
      next: document.querySelector('.wk-end-next')?.getAttribute('href') || '',
      toc: document.querySelector('.wk-end-toc')?.getAttribute('href') || '',
      fsize: getComputedStyle(article).fontSize,
      lh: getComputedStyle(article).lineHeight,
      sheetW: Math.round(sheet.getBoundingClientRect().width),
      indent: getComputedStyle(document.querySelector('.wk-p')).textIndent,
      bodyTheme: document.body.dataset.wkReaderTheme,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      progress: document.querySelector('.wk-progress')?.getAttribute('aria-valuenow'),
      barsHidden: document.querySelector('.wk-reader')?.classList.contains('wk-bars-hidden') || false,
    };
  });
  check('章节标题正确', reader0.title.includes('入殿纪念短篇'), reader0.title);
  check('正文段落解析充分', reader0.paragraphs >= 20, `${reader0.paragraphs} 段`);
  check('旧站广告/页眉/水印已移除', reader0.hasOldContent === false && reader0.oldHidden && reader0.watermark === false);
  check('正文宽度、字号与行高符合默认版式', reader0.fsize === '19px' && reader0.lh === '38px' && Math.abs(reader0.sheetW - 760) <= 2, `${reader0.fsize}/${reader0.lh}/${reader0.sheetW}px`);
  check('首行缩进 2em 生效', reader0.indent === '38px', reader0.indent);
  check('默认阅读主题为纸白', reader0.bodyTheme === 'paper' && reader0.bodyBg === 'rgb(242, 239, 231)', `${reader0.bodyTheme}/${reader0.bodyBg}`);
  check('上一章/下一章/目录链接解析', reader0.prev.includes('/novel/3/3057/179980.htm') && reader0.next.includes('/novel/3/3057/125417.htm') && reader0.toc.endsWith('/novel/3/3057/index.htm'), `${reader0.prev} | ${reader0.next}`);
  check('默认字号下不自动收起工具栏', reader0.barsHidden === false);

  await openReaderPanel(page);
  const panel0 = await page.evaluate(() => ({
    open: document.querySelector('.wk-reader')?.classList.contains('is-panel-open') || false,
    hidden: document.querySelector('.wk-reader-panel')?.getAttribute('aria-hidden'),
    focusInside: Boolean(document.activeElement?.closest('.wk-reader-panel')),
    activeTheme: document.querySelector('.wk-theme-option.is-active')?.dataset.readerThemeValue,
    activeFont: document.querySelector('.wk-font-option.is-active')?.dataset.readerFontValue,
    ranges: Array.from(document.querySelectorAll('[data-reader-range]')).map((i) => [i.dataset.readerRange, i.value]),
    switches: Array.from(document.querySelectorAll('[data-reader-toggle]')).map((b) => [b.dataset.readerToggle, b.getAttribute('aria-checked')]),
  }));
  check('Aa 打开阅读设置面板并聚焦', panel0.open && panel0.hidden === 'false' && panel0.focusInside, JSON.stringify(panel0.open));
  check('面板默认值与设置一致', panel0.activeTheme === 'paper' && panel0.activeFont === 'serif' && JSON.stringify(panel0.ranges) === JSON.stringify([['fontSize', '19'], ['lineHeight', '2'], ['letterSpacing', '0.01'], ['width', '760'], ['paragraphGap', '0.55'], ['indentSize', '2']]) && panel0.switches.every(([, v]) => v === 'true'));

  await page.click('[data-reader-theme-value="sepia"]');
  await delay(400);
  check('阅读主题切换为暖黄', await page.evaluate(() => document.body.dataset.wkReaderTheme === 'sepia' && getComputedStyle(document.body).backgroundColor === 'rgb(239, 226, 200)'));
  await page.click('[data-reader-font-value="kai"]');
  await delay(250);
  check('阅读字体切换为楷体', await page.evaluate(() => {
    const reader = document.querySelector('.wk-reader');
    const ff = getComputedStyle(document.querySelector('.wk-article')).fontFamily;
    return reader.dataset.readerFont === 'kai' && /KaiTi|楷体|STKaiti/i.test(ff);
  }));

  await setInput(page, '#wk-set-size', 22);
  await setInput(page, '#wk-set-leading', 2.2);
  await setInput(page, '#wk-set-width', 820);
  await setInput(page, '#wk-set-gap', 0.8);
  await delay(500);
  const tuned = await page.evaluate(() => {
    const article = document.querySelector('.wk-article');
    const sheet = document.querySelector('.wk-reader-sheet');
    return {
      fsize: getComputedStyle(article).fontSize,
      lh: getComputedStyle(article).lineHeight,
      sheetW: Math.round(sheet.getBoundingClientRect().width),
      gap: getComputedStyle(document.querySelector('.wk-p')).marginBottom,
      outs: Array.from(document.querySelectorAll('[data-reader-value]')).map((o) => [o.dataset.readerValue, o.textContent]),
      storedValue: Number(document.querySelector('#wk-set-size').value),
    };
  });
  check('字号/行高/版心滑块即时生效', tuned.fsize === '22px' && tuned.lh === '48.4px' && Math.abs(tuned.sheetW - 820) <= 2, `${tuned.fsize}/${tuned.lh}/${tuned.sheetW}px`);
  check('段落间距滑块生效', tuned.gap === '17.6px', tuned.gap);
  check('滑块数值标签同步', tuned.outs.some(([k, v]) => k === 'fontSize' && v === '22 px') && tuned.outs.some(([k, v]) => k === 'width' && v === '820 px'), JSON.stringify(tuned.outs));

  await page.click('[data-reader-toggle="indent"]');
  await page.click('[data-reader-toggle="align"]');
  await delay(300);
  check('首行缩进与两端对齐开关生效', await page.evaluate(() => {
    const reader = document.querySelector('.wk-reader');
    const p = document.querySelector('.wk-p');
    return reader.dataset.indent === 'false' && reader.dataset.align === 'left' && getComputedStyle(p).textIndent === '0px' && getComputedStyle(p).textAlign === 'left';
  }));

  const stored1 = await stored(popup);
  check('阅读器设置写入 chrome.storage', stored1.reader.fontSize === 22 && stored1.reader.lineHeight === 2.2 && stored1.reader.width === 820 && stored1.reader.font === 'kai' && stored1.reader.theme === 'sepia' && stored1.reader.indent === false && stored1.reader.align === 'left', JSON.stringify(stored1.reader));
  await shot(page, OUT, 'reader-panel.png');

  // 面板打开时方向键不应翻页
  const urlBefore = page.url();
  await page.keyboard.press('ArrowLeft');
  await delay(300);
  check('设置面板打开时方向键不翻页', page.url() === urlBefore);
  await page.keyboard.press('Escape');
  await delay(350);
  check('Escape 关闭设置并归还焦点/滚动', await page.evaluate(() => {
    const reader = document.querySelector('.wk-reader');
    return !reader.classList.contains('is-panel-open') && document.querySelector('.wk-reader-panel').getAttribute('aria-hidden') === 'true' && document.activeElement?.classList.contains('wk-bar-aa') && document.documentElement.style.overflow !== 'hidden';
  }));
  await page.evaluate(() => window.scrollTo(0, 0));
  await delay(250);
  await shot(page, OUT, 'reader-custom.png');

  // 阅读位置保存与恢复
  await page.evaluate(() => window.scrollTo(0, 1400));
  await delay(700);
  const savedPos = await page.evaluate(() => localStorage.getItem('wk8.pos:/novel/3/3057/184159.htm'));
  check('滚动后保存阅读位置', Boolean(savedPos), String(savedPos || '').slice(0, 80));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await settle(page, { extension: true });
  const restored = await page.waitForFunction(() => window.scrollY > 600, { timeout: 3500 }).then(() => true).catch(() => false);
  const afterReload = await page.evaluate(() => ({
    y: window.scrollY,
    fsize: getComputedStyle(document.querySelector('.wk-article')).fontSize,
    theme: document.body.dataset.wkReaderTheme,
    font: document.querySelector('.wk-reader')?.dataset.readerFont,
  }));
  check('刷新后阅读设置与位置恢复', restored && afterReload.fsize === '22px' && afterReload.theme === 'sepia' && afterReload.font === 'kai', JSON.stringify(afterReload));

  // 恢复默认
  await openReaderPanel(page);
  await page.click('[data-reader-reset]');
  await delay(600);
  const reset = await page.evaluate(() => ({
    theme: document.body.dataset.wkReaderTheme,
    font: document.querySelector('.wk-reader')?.dataset.readerFont,
    fsize: getComputedStyle(document.querySelector('.wk-article')).fontSize,
    indent: document.querySelector('.wk-reader')?.dataset.indent,
    align: document.querySelector('.wk-reader')?.dataset.align,
    ranges: Array.from(document.querySelectorAll('[data-reader-range]')).map((i) => [i.dataset.readerRange, i.value]),
  }));
  check('恢复默认重置全部阅读参数', reset.theme === 'paper' && reset.font === 'serif' && reset.fsize === '19px' && reset.indent === 'true' && reset.align === 'justify' && JSON.stringify(reset.ranges) === JSON.stringify([['fontSize', '19'], ['lineHeight', '2'], ['letterSpacing', '0.01'], ['width', '760'], ['paragraphGap', '0.55'], ['indentSize', '2']]), JSON.stringify(reset));
  await page.keyboard.press('Escape');
  await delay(250);

  await navByKeyboard(page, 'ArrowLeft', '/novel/3/3057/179980.htm');
  check('上一章仍使用阅读器渲染', await page.evaluate(() => Boolean(document.querySelector('.wk-reader') && document.querySelector('.wk-article .wk-p'))));
  await navByKeyboard(page, 'ArrowRight', '/novel/3/3057/125417.htm');

  // ============================================================
  section('继续阅读与上次读到');
  await nav(page, '/novel/3/3057/index.htm');
  const tocAfter = await page.evaluate(() => ({
    current: document.querySelectorAll('.wk-chapter-link.is-current').length,
    currentHref: document.querySelector('.wk-chapter-link.is-current')?.getAttribute('href') || '',
    continueText: document.querySelector('.wk-toc-continue')?.textContent.replace(/\s+/g, ' ').trim() || '',
    continueHref: document.querySelector('.wk-toc-continue')?.getAttribute('href') || '',
    lastread: document.querySelector('.wk-toc-lastread')?.textContent.replace(/\s+/g, ' ').trim() || '',
    openVolumeHasCurrent: Boolean(document.querySelector('.wk-volume[open] .wk-chapter-link.is-current')),
  }));
  check('目录页标记上次读到章节', tocAfter.current === 1 && tocAfter.currentHref.includes('125417.htm') && tocAfter.openVolumeHasCurrent, `${tocAfter.current} 个标记`);
  check('目录页“继续阅读”指向上次章节', tocAfter.continueText.includes('继续阅读') && tocAfter.continueHref.includes('125417.htm'), `${tocAfter.continueText} → ${tocAfter.continueHref}`);
  check('目录页显示上次读到信息', tocAfter.lastread.includes('入殿纪念短篇'), tocAfter.lastread);
  await shot(page, OUT, 'toc-continue.png');

  await nav(page, '/book/3057.htm');
  const bookAfter = await page.evaluate(() => ({
    primary: document.querySelector('.wk-btn-primary')?.textContent.replace(/\s+/g, ' ').trim() || '',
    primaryHref: document.querySelector('.wk-btn-primary')?.getAttribute('href') || '',
    note: document.querySelector('.wk-reading-note')?.textContent.replace(/\s+/g, ' ').trim() || '',
    hasTocBtn: Array.from(document.querySelectorAll('.wk-btn')).some((a) => a.textContent.trim() === '查看目录'),
  }));
  check('书籍页“继续阅读”指向上次章节', bookAfter.primary.includes('继续阅读') && bookAfter.primaryHref.includes('125417.htm') && bookAfter.hasTocBtn, `${bookAfter.primary} → ${bookAfter.primaryHref}`);
  check('书籍页展示上次读到信息', bookAfter.note.includes('入殿纪念短篇'), bookAfter.note);
  await shot(page, OUT, 'book-continue.png');

  // ============================================================
  section('插图与灯箱');
  await page.evaluate(() => localStorage.removeItem('wk8.pos:/novel/3/3057/125425.htm'));
  await nav(page, '/novel/3/3057/125425.htm');
  await page.waitForFunction(() => {
    const imgs = Array.from(document.querySelectorAll('.wk-article img'));
    return imgs.length > 0 && imgs.some((i) => i.complete && i.naturalWidth > 0);
  }, { timeout: 10000 }).catch(() => {});
  const illust = await page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll('.wk-article img'));
    return {
      figures: document.querySelectorAll('.wk-figure').length,
      loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length,
      total: imgs.length,
      first: imgs[0]?.getAttribute('src') || '',
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  check('插图章节解析为图片块', illust.figures >= 10 && illust.total === illust.figures, `${illust.figures} 张`);
  check('插图正常加载', illust.loaded > 0, `${illust.loaded}/${illust.total}`);
  check('插图页无横向溢出', illust.overflow <= 1, `overflow=${illust.overflow}px`);
  await shot(page, OUT, 'chapter-illust.png');

  await page.$eval('.wk-figure-open', (el) => el.scrollIntoView({ block: 'center' }));
  await delay(300);
  await page.click('.wk-figure-open');
  await delay(350);
  const lightbox1 = await page.evaluate(() => {
    const box = document.querySelector('.wk-lightbox');
    const img = document.querySelector('.wk-lightbox-img');
    const triggerImg = document.querySelector('.wk-figure-open img');
    return {
      open: box && !box.hidden,
      src: img?.getAttribute('src') || '',
      triggerSrc: triggerImg?.getAttribute('src') || '',
      focusInside: document.activeElement?.closest('.wk-lightbox') !== null,
      overflow: document.documentElement.style.overflow,
    };
  });
  check('点击插图打开灯箱', lightbox1.open && lightbox1.src === lightbox1.triggerSrc && lightbox1.focusInside, lightbox1.src.slice(0, 60));
  await shot(page, OUT, 'lightbox.png');
  await page.click('.wk-lightbox-img');
  await delay(150);
  check('灯箱点击放大', await page.evaluate(() => document.querySelector('.wk-lightbox')?.classList.contains('is-zoomed') === true));
  await page.keyboard.press('Escape');
  await delay(250);
  check('Escape 关闭灯箱并归还焦点', await page.evaluate(() => document.querySelector('.wk-lightbox').hidden === true && document.activeElement?.classList.contains('wk-figure-open')));

  // ============================================================
  section('阅读器工具栏收起与进度');
  await page.evaluate(() => localStorage.removeItem('wk8.pos:/novel/3/3057/184159.htm'));
  await nav(page, '/novel/3/3057/184159.htm');
  await page.evaluate(() => window.scrollTo(0, 0));
  await delay(300);
  await page.evaluate(() => window.scrollTo(0, 950));
  await delay(500);
  const scrolling = await page.evaluate(() => ({
    hidden: document.querySelector('.wk-reader')?.classList.contains('wk-bars-hidden') || false,
    progress: Number(document.querySelector('.wk-progress')?.getAttribute('aria-valuenow') || 0),
    pct: document.querySelector('.wk-bar-pct')?.textContent || '',
  }));
  check('向下滚动自动收起顶栏与底栏', scrolling.hidden === true);
  check('阅读进度随滚动更新', scrolling.progress > 0 && scrolling.pct === `${scrolling.progress}%`, `${scrolling.progress}% (${scrolling.pct})`);
  await page.evaluate(() => window.scrollTo(0, 300));
  await delay(400);
  check('向上滚动恢复工具栏', await page.evaluate(() => !document.querySelector('.wk-reader')?.classList.contains('wk-bars-hidden')));

  // ============================================================
  section('弹窗与全站开关');
  await nav(page, '/book/3057.htm');
  await popup.bringToFront();
  await delay(100);
  await popup.setViewport({ width: 380, height: 760, deviceScaleFactor: 1 });
  await setSettings(popup, { enabled: true, theme: 'light', reader: { fontSize: 19, lineHeight: 2, font: 'serif' } });
  await popup.reload({ waitUntil: 'domcontentloaded' });
  await delay(600);
  const popupInfo = await popup.evaluate(() => ({
    name: document.querySelector('.pp-name')?.textContent || '',
    buttons: document.querySelectorAll('.pp button').length,
    enabled: document.querySelector('#pp-enabled')?.getAttribute('aria-checked'),
    theme: document.documentElement.dataset.wkTheme,
    cover: Boolean(document.querySelector('.pp-mark svg')),
  }));
  check('弹窗品牌与控件完整', popupInfo.name === '纸间' && popupInfo.buttons >= 8 && popupInfo.enabled === 'true' && popupInfo.cover, JSON.stringify(popupInfo));
  await shot(popup, OUT, 'popup-light.png');

  await popup.evaluate(() => { window.__ppMarker = 'alive'; });
  await page.evaluate(() => { window.__wkMarker = 'alive'; });
  await pclick(popup, page, '#pp-theme-seg button[data-theme="dark"]');
  check('弹窗切换深色：弹窗与当前页即时更新', await popup.evaluate(() => document.documentElement.dataset.wkTheme === 'dark' && window.__ppMarker === 'alive') && await page.evaluate(() => document.documentElement.dataset.wkTheme === 'dark' && window.__wkMarker === 'alive'));
  await popup.bringToFront();
  await delay(150);
  await shot(popup, OUT, 'popup-dark.png');
  await pinput(popup, page, '#pp-size', 21);
  check('弹窗阅读器速调写入存储', (await stored(popup)).reader.fontSize === 21 && (await popup.$eval('#pp-size-out', (el) => el.textContent)) === '21 px');
  await pclick(popup, page, '#pp-fonts button[data-font="kai"]');
  check('弹窗字体按钮切换并持久化', (await stored(popup)).reader.font === 'kai' && await popup.$eval('#pp-fonts button[data-font="kai"]', (el) => el.classList.contains('is-active')));

  await pclick(popup, page, '#pp-theme-seg button[data-theme="light"]');
  const beforeDisable = await page.evaluate(() => ({ header: Boolean(document.querySelector('.wk-header')), app: Boolean(document.querySelector('#wk-app')), cls: document.body.className }));
  await pclick(popup, page, '#pp-enabled');
  await delay(1600);
  const disabled = await page.evaluate(() => ({
    header: Boolean(document.querySelector('.wk-header')),
    app: Boolean(document.querySelector('#wk-app')),
    cls: document.body.className,
    enabledAttr: document.documentElement.dataset.wkEnabled || '',
    oldHeadVisible: (() => { const el = document.querySelector('.m_head'); return Boolean(el) && getComputedStyle(el).display !== 'none'; })(),
    booting: document.documentElement.classList.contains('wk-booting'),
    checked: null,
  }));
  const popupOffChecked = await popup.$eval('#pp-enabled', (el) => el.getAttribute('aria-checked'));
  check('关闭全站美化后回到原站界面', beforeDisable.header && beforeDisable.app && !disabled.header && !disabled.app && !/wk-(rebuilt|shell|auth)/.test(disabled.cls) && disabled.enabledAttr === '' && disabled.oldHeadVisible && !disabled.booting, JSON.stringify(disabled));
  check('弹窗开关状态为关闭', popupOffChecked === 'false');
  await page.bringToFront();
  await delay(150);
  await shot(page, OUT, 'book-disabled.png');

  await pclick(popup, page, '#pp-enabled');
  await delay(2000);
  await settle(page, { extension: true });
  const reenabled = await page.evaluate(() => ({ header: Boolean(document.querySelector('.wk-header')), app: Boolean(document.querySelector('#wk-app')), enabledAttr: document.documentElement.dataset.wkEnabled || '', cls: document.body.className }));
  check('重新开启后恢复美化', reenabled.header && reenabled.app && reenabled.enabledAttr === '1' && reenabled.cls.includes('wk-rebuilt'), JSON.stringify(reenabled));

  // ============================================================
  if (LOCAL) {
    section('移动端（390×844）');
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
    await nav(page, '/book/3057.htm');
    const mBook = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth - window.innerWidth, headerH: Math.round(document.querySelector('.wk-header')?.getBoundingClientRect().height || 0), title: document.querySelector('.wk-book-title')?.getBoundingClientRect().width || 0 }));
    check('移动端书籍页无横向溢出', mBook.overflow <= 1, `overflow=${mBook.overflow}px, header=${mBook.headerH}px`);
    await shot(page, OUT, 'mobile-book.png');

    await nav(page, '/novel/3/3057/index.htm');
    const mToc = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth - window.innerWidth, widths: [document.querySelector('.wk-toc-aside')?.getBoundingClientRect().width, document.querySelector('.wk-toc-main')?.getBoundingClientRect().width] }));
    check('移动端目录页无横向溢出', mToc.overflow <= 1, `overflow=${mToc.overflow}px, widths=${mToc.widths.map((n) => Math.round(n || 0)).join('/')}`);
    await shot(page, OUT, 'mobile-toc.png');

    await page.evaluate(() => localStorage.removeItem('wk8.pos:/novel/3/3057/184159.htm'));
    await nav(page, '/novel/3/3057/184159.htm');
    const mRead = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth - window.innerWidth, sheet: Math.round(document.querySelector('.wk-reader-sheet')?.getBoundingClientRect().width || 0), viewport: window.innerWidth }));
    check('移动端阅读页无横向溢出', mRead.overflow <= 1 && mRead.sheet <= mRead.viewport, `overflow=${mRead.overflow}px, sheet=${mRead.sheet}/${mRead.viewport}`);
    await shot(page, OUT, 'mobile-reader.png');
    await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
  }

  // ============================================================
  section('诊断');
  const ownWarnings = browser.__wkErrors.filter((line) => /\[纸间\]/.test(line));
  check('没有纸间自身的运行时报错', ownWarnings.length === 0, ownWarnings.join(' || '));
  const relevantErrors = browser.__wkErrors.filter((line) => !/translateInitilization|Failed to load resource/.test(line) && !LOCAL);
  if (!LOCAL) check('没有非预期控制台错误', relevantErrors.length === 0, relevantErrors.join(' || '));
  console.log(`\n结果：${results.length - failures}/${results.length} 通过，失败 ${failures}`);
  await fs.writeFile(path.join(OUT, 'results.json'), JSON.stringify({ mode: LOCAL ? 'local-fixtures' : 'live', at: new Date().toISOString(), failures, results, diagnostics: browser.__wkErrors }, null, 2));
  await fs.writeFile(path.join(OUT, 'results.md'), [`# 纸间验证报告（${LOCAL ? '本地真实页面夹具' : '真实站点'}）`, '', ...results.map((r) => `- ${r.pass ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ' — ' + r.detail : ''}`), '', `失败：${failures}`].join('\n'));
} catch (error) {
  failures += 1;
  console.error('VERIFY FAILED:', error);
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

export { results, failures, LOCAL };
