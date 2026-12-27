/* 纸间 · 沉浸阅读器 */
(() => {
  'use strict';
  const WK = (window.WK = window.WK || {});
  const READER_THEME_BG = {
    paper: '#f2efe7',
    sepia: '#efe2c8',
    green: '#dce6d1',
    night: '#0e1112',
  };
  const READER_THEMES = [
    { value: 'auto', label: '跟随', title: '跟随站点主题' },
    { value: 'paper', label: '纸白', title: '纸白' },
    { value: 'sepia', label: '暖黄', title: '暖黄' },
    { value: 'green', label: '护眼', title: '护眼' },
    { value: 'night', label: '夜间', title: '夜间' },
  ];
  const FONTS = [
    { value: 'serif', label: '宋体', cls: 'wk-font-preview-serif' },
    { value: 'sans', label: '黑体', cls: 'wk-font-preview-sans' },
    { value: 'kai', label: '楷体', cls: 'wk-font-preview-kai' },
  ];

  function getPathInfo(pathname = location.pathname) {
    const match = pathname.match(/^\/novel\/(\d+)\/(\d+)\/(\d+)\.htm$/i);
    if (!match) return null;
    return { categoryId: match[1], bookId: match[2], chapterId: match[3] };
  }

  function isReaderPath(pathname = location.pathname) {
    return Boolean(getPathInfo(pathname));
  }

  function lastReadKey(bookId) {
    return `wk8.last.${bookId}`;
  }

  function readLastRead(bookId) {
    if (!bookId) return null;
    try {
      const raw = localStorage.getItem(lastReadKey(bookId));
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.url !== 'string') return null;
      const url = WK.dom.safeHref(parsed.url, '');
      if (!url) return null;
      return {
        url,
        chapterTitle: String(parsed.chapterTitle || ''),
        bookTitle: String(parsed.bookTitle || ''),
        tocUrl: WK.dom.safeHref(parsed.tocUrl || '', '') || '',
        at: Number(parsed.at) || 0,
      };
    } catch (_) {
      return null;
    }
  }

  function collectNav(indexFallback) {
    const anchors = Array.from(document.querySelectorAll('#foottext a, #footlink a'));
    const labelOf = (a) => (a.textContent || '').replace(/\s+/g, ' ').trim();
    const pick = (re) => {
      const a = anchors.find((item) => re.test(labelOf(item)));
      if (!a) return null;
      const href = WK.dom.safeHref(a.getAttribute('href'), '');
      return href ? { href, label: labelOf(a) } : null;
    };
    const prev = pick(/上一页|上一章/);
    const next = pick(/下一页|下一章/);
    let toc = pick(/返回书目|返回目录/);
    if (!toc && indexFallback) {
      const href = WK.dom.safeHref(indexFallback, '');
      if (href) toc = { href, label: '返回目录' };
    }
    const book = pick(/返回书页/);
    return { prev, next, toc, book };
  }

  function parseChapter() {
    const contentEl = document.getElementById('content');
    if (!contentEl) throw new Error('未找到章节正文区域');
    const info = getPathInfo();
    if (!info) throw new Error('不是章节页');

    const titleEl = document.getElementById('title');
    const title =
      (titleEl ? titleEl.textContent.replace(/\s+/g, ' ').trim() : '') ||
      (document.title.split(' - ')[0] || '').trim() ||
      '未命名章节';

    const bookAnchor = document.querySelector('#linkleft a[href*="/book/"]');
    const docBook = (document.title.split(' - ')[1] || '').trim();
    const bookTitle = (bookAnchor ? bookAnchor.textContent.replace(/\s+/g, ' ').trim() : '') || docBook || '轻小说文库';
    const bookHref = bookAnchor
      ? WK.dom.safeHref(bookAnchor.getAttribute('href'), new URL(`/book/${info.bookId}.htm`, location.origin).href)
      : new URL(`/book/${info.bookId}.htm`, location.origin).href;

    const indexFallback = new URL('index.htm', location.href).href;
    const nav = collectNav(indexFallback);

    const clone = contentEl.cloneNode(true);
    clone.querySelectorAll('script, style, noscript, iframe, ins, #contentdp, [id^="adv"], .ad').forEach((n) => n.remove());
    const blocks = extractBlocks(clone);
    if (!blocks.length) {
      const fallback = (clone.textContent || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
      if (fallback) blocks.push({ type: 'p', content: document.createTextNode(fallback) });
      else blocks.push({ type: 'note', text: '本章暂时没有正文，可能需要在原站查看。' });
    }
    return { info, title, bookTitle, bookHref, nav, blocks };
  }

  function extractBlocks(source) {
    const allowedInline = new Set([
      'A', 'B', 'STRONG', 'EM', 'I', 'U', 'S', 'DEL', 'SUP', 'SUB', 'SMALL', 'MARK', 'RUBY', 'RT', 'RP', 'CODE', 'KBD',
    ]);
    const blockTags = new Set([
      'P', 'DIV', 'CENTER', 'BLOCKQUOTE', 'SECTION', 'ARTICLE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'TABLE', 'UL', 'OL', 'FIGURE', 'FIGCAPTION', 'DL', 'DT', 'DD',
    ]);
    const skipTags = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'IFRAME', 'INS', 'OBJECT', 'EMBED', 'FORM', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'SVG', 'CANVAS']);
    const blocks = [];
    let current = [];

    function flush() {
      const nodes = [];
      for (const node of current) {
        if (node.nodeType === 3) {
          let t = node.textContent.replace(/\u00a0/g, ' ').replace(/[\t\r\n]+/g, ' ').replace(/ {2,}/g, ' ');
          if (!t.trim()) continue;
          if (!nodes.length) t = t.replace(/^[\s\u3000]+/, '');
          if (t) nodes.push(document.createTextNode(t));
        } else {
          nodes.push(node);
        }
      }
      while (nodes.length) {
        const first = nodes[0];
        if (first.nodeType === 3) {
          const t = first.textContent.replace(/^[\s\u3000]+/, '');
          if (!t) {
            nodes.shift();
            continue;
          }
          first.textContent = t;
        }
        break;
      }
      while (nodes.length) {
        const last = nodes[nodes.length - 1];
        if (last.nodeType === 3) {
          const t = last.textContent.replace(/\s+$/, '');
          if (!t) {
            nodes.pop();
            continue;
          }
          last.textContent = t;
        }
        break;
      }
      if (nodes.some((n) => n.nodeType === 1 || n.textContent.trim())) {
        const frag = document.createDocumentFragment();
        for (const n of nodes) frag.append(n);
        blocks.push({ type: 'p', content: frag });
      }
      current = [];
    }

    function pushImage(img) {
      if (!img) return;
      const raw = img.getAttribute('src') || '';
      const src = WK.dom.upgrade(raw);
      if (!/^https?:\/\//i.test(src)) return;
      const w = Number(img.getAttribute('width'));
      const h = Number(img.getAttribute('height'));
      if ((w && w <= 2) || (h && h <= 2)) return;
      blocks.push({ type: 'img', src, alt: (img.getAttribute('alt') || '').trim() });
    }

    function simpleClone(node) {
      if (node.nodeType === 3) return document.createTextNode(node.textContent);
      if (node.nodeType !== 1) return null;
      const tag = node.tagName;
      if (tag === 'BR') return document.createTextNode(' ');
      if (skipTags.has(tag) || tag === 'IMG') return null;
      if (!allowedInline.has(tag)) {
        const frag = document.createDocumentFragment();
        for (const child of Array.from(node.childNodes)) {
          const sub = simpleClone(child);
          if (sub) frag.append(sub);
        }
        return frag;
      }
      const clone = document.createElement(tag.toLowerCase());
      if (tag === 'A') {
        const href = WK.dom.safeHref(node.getAttribute('href'), '');
        if (href) {
          clone.setAttribute('href', href);
          if (new URL(href).hostname !== location.hostname) {
            clone.setAttribute('target', '_blank');
            clone.setAttribute('rel', 'noopener noreferrer');
          }
        }
      }
      for (const child of Array.from(node.childNodes)) {
        const sub = simpleClone(child);
        if (sub) clone.append(sub);
      }
      return clone;
    }

    function appendInline(node) {
      const tag = node.tagName;
      if (tag === 'IMG') {
        flush();
        pushImage(node);
        return;
      }
      if (tag === 'BR') {
        flush();
        return;
      }
      if (tag === 'DIV' && (node.classList.contains('divimage') || node.querySelector('img.imagecontent'))) {
        flush();
        node.querySelectorAll('img').forEach(pushImage);
        flush();
        return;
      }
      if (!allowedInline.has(tag) || node.querySelector('br, img, p, div, center, table, ul, ol')) {
        walk(node);
        return;
      }
      const clone = simpleClone(node);
      if (clone) current.push(clone);
    }

    function walk(node) {
      for (const child of Array.from(node.childNodes)) {
        if (child.nodeType === 3) {
          const raw = child.textContent;
          const cleaned = raw.replace(/\u00a0/g, ' ');
          if (!cleaned.trim()) {
            if (current.length) current.push(document.createTextNode(' '));
            continue;
          }
          let t = cleaned.replace(/\s+/g, ' ');
          if (!current.length) t = t.replace(/^[\s\u3000]+/, '');
          if (t) current.push(document.createTextNode(t));
          continue;
        }
        if (child.nodeType !== 1) continue;
        const tag = child.tagName;
        if (skipTags.has(tag)) continue;
        if (tag === 'UL' && (child.id === 'contentdp' || child.closest('#contentdp'))) continue;
        if (tag === 'BR') {
          flush();
          continue;
        }
        if (tag === 'HR') {
          flush();
          blocks.push({ type: 'hr' });
          continue;
        }
        if (tag === 'IMG') {
          flush();
          pushImage(child);
          continue;
        }
        if (tag === 'DIV' && (child.classList.contains('divimage') || child.querySelector('img.imagecontent'))) {
          flush();
          child.querySelectorAll('img').forEach(pushImage);
          flush();
          continue;
        }
        if (blockTags.has(tag)) {
          flush();
          walk(child);
          flush();
          continue;
        }
        appendInline(child);
      }
    }

    walk(source);
    flush();
    return blocks;
  }

  function renderBlocks(blocks, article) {
    const { el } = WK.dom;
    for (const block of blocks) {
      if (block.type === 'p') {
        const p = el('p', { class: 'wk-p' });
        p.append(block.content);
        article.append(p);
      } else if (block.type === 'img') {
        const img = el('img', {
          src: block.src,
          alt: block.alt || '插图',
          loading: 'eager',
          decoding: 'async',
        });
        const btn = el('button', { class: 'wk-figure-open', type: 'button', 'aria-label': '查看大图' }, img);
        article.append(el('figure', { class: 'wk-figure' }, btn));
      } else if (block.type === 'hr') {
        article.append(el('hr', { class: 'wk-divider' }));
      } else if (block.type === 'note') {
        article.append(el('p', { class: 'wk-note' }, block.text));
      }
    }
  }

  function createPanel() {
    const { el } = WK.dom;
    const panel = el('aside', {
      class: 'wk-reader-panel',
      id: 'wk-reader-panel',
      'aria-label': '阅读设置',
      'aria-hidden': 'true',
    });
    const closeIcon = WK.icon('close', 18);
    const themeButtons = READER_THEMES.map(
      (t) =>
        `<button type="button" class="wk-theme-option" data-reader-theme-value="${t.value}" aria-pressed="false" title="${t.title}"><span class="wk-swatch wk-swatch-${t.value}"></span><span class="wk-theme-label">${t.label}</span></button>`
    ).join('');
    const fontButtons = FONTS.map(
      (f) =>
        `<button type="button" class="wk-font-option ${f.cls}" data-reader-font-value="${f.value}" aria-pressed="false">${f.label}</button>`
    ).join('');
    panel.innerHTML = `
      <div class="wk-panel-head">
        <div>
          <span class="wk-panel-kicker">Reading</span>
          <h2 class="wk-panel-title">阅读设置</h2>
        </div>
        <div class="wk-panel-head-actions">
          <button class="wk-text-btn" type="button" data-reader-reset>恢复默认</button>
          <button class="wk-panel-close" type="button" data-reader-close aria-label="关闭阅读设置">${closeIcon}</button>
        </div>
      </div>
      <div class="wk-panel-scroll">
        <section class="wk-panel-section">
          <div class="wk-field-label">背景主题</div>
          <div class="wk-theme-options" role="group" aria-label="阅读背景">${themeButtons}</div>
        </section>
        <section class="wk-panel-section">
          <div class="wk-field-label">字体</div>
          <div class="wk-font-options" role="group" aria-label="阅读字体">${fontButtons}</div>
        </section>
        <section class="wk-panel-section">
          <div class="wk-field-head"><label for="wk-set-size">字号</label><output data-reader-value="fontSize" for="wk-set-size"></output></div>
          <input id="wk-set-size" class="wk-range" type="range" min="16" max="30" step="1" data-reader-range="fontSize">
        </section>
        <section class="wk-panel-section">
          <div class="wk-field-head"><label for="wk-set-leading">行高</label><output data-reader-value="lineHeight" for="wk-set-leading"></output></div>
          <input id="wk-set-leading" class="wk-range" type="range" min="1.5" max="2.4" step="0.05" data-reader-range="lineHeight">
        </section>
        <section class="wk-panel-section">
          <div class="wk-field-head"><label for="wk-set-width">版心宽度</label><output data-reader-value="width" for="wk-set-width"></output></div>
          <input id="wk-set-width" class="wk-range" type="range" min="600" max="920" step="20" data-reader-range="width">
        </section>
        <section class="wk-panel-section">
          <div class="wk-field-head"><label for="wk-set-gap">段落间距</label><output data-reader-value="paragraphGap" for="wk-set-gap"></output></div>
          <input id="wk-set-gap" class="wk-range" type="range" min="0.2" max="1" step="0.05" data-reader-range="paragraphGap">
        </section>
        <section class="wk-panel-section wk-switch-section">
          <button type="button" class="wk-switch-row" data-reader-toggle="indent" role="switch" aria-checked="true">
            <span class="wk-switch"><span class="wk-switch-knob"></span></span>
            <span class="wk-switch-label">首行缩进</span>
          </button>
          <button type="button" class="wk-switch-row" data-reader-toggle="align" role="switch" aria-checked="true">
            <span class="wk-switch"><span class="wk-switch-knob"></span></span>
            <span class="wk-switch-label">两端对齐</span>
          </button>
        </section>
      </div>
      <div class="wk-panel-foot"><kbd>←</kbd><kbd>→</kbd> 翻页<span>·</span><kbd>Esc</kbd> 关闭</div>
    `;
    return panel;
  }

  function formatValue(key, value) {
    if (key === 'fontSize') return `${Math.round(Number(value))} px`;
    if (key === 'lineHeight') return Number(value).toFixed(2);
    if (key === 'width') return `${Math.round(Number(value))} px`;
    if (key === 'paragraphGap') return `${Number(value).toFixed(2)} em`;
    return String(value);
  }

  function mount(settings) {
    const data = parseChapter();
    const { el } = WK.dom;

    // 关闭旧站的方向键翻页，全部交给阅读器接管。
    try {
      document.onkeydown = null;
    } catch (_) {
      /* ignore */
    }

    const nav = data.nav;
    const tocHref = (nav.toc && nav.toc.href) || new URL('index.htm', location.href).href;

    const progress = el('div', {
      class: 'wk-progress',
      role: 'progressbar',
      'aria-label': '本章阅读进度',
      'aria-valuemin': '0',
      'aria-valuemax': '100',
      'aria-valuenow': '0',
    }, el('span', { class: 'wk-progress-fill' }));

    const pct = el('span', { class: 'wk-bar-pct', 'aria-hidden': 'true' }, '0%');
    const settingsBtn = el(
      'button',
      {
        class: 'wk-bar-aa',
        type: 'button',
        'aria-label': '打开阅读设置',
        'aria-expanded': 'false',
        'aria-controls': 'wk-reader-panel',
        title: '阅读设置',
      },
      'Aa'
    );

    const barLeft = el('div', { class: 'wk-bar-left' });
    barLeft.append(
      el('a', { class: 'wk-bar-link wk-bar-back', href: tocHref, 'aria-label': '返回目录' }, el('span', { class: 'wk-icon', html: WK.icon('arrowLeft', 18) }), el('span', {}, '目录')),
      el('span', { class: 'wk-bar-sep', 'aria-hidden': 'true' }),
      el('a', { class: 'wk-bar-book', href: data.bookHref, title: data.bookTitle }, data.bookTitle)
    );
    const bar = el('header', { class: 'wk-reader-bar' }, barLeft, el('div', { class: 'wk-bar-right' }, pct, settingsBtn));

    const article = el('article', { class: 'wk-article', 'aria-label': '正文' });
    renderBlocks(data.blocks, article);

    const bookLine = el('div', { class: 'wk-chapter-bookline' });
    bookLine.append(el('a', { href: data.bookHref }, data.bookTitle), el('span', { class: 'wk-chapter-dot', 'aria-hidden': 'true' }, '·'), el('span', {}, '正文'));
    const chapterHead = el('header', { class: 'wk-chapter-head' }, bookLine, el('h1', { class: 'wk-reader-title' }, data.title));

    const endNav = el('nav', { class: 'wk-end-nav', 'aria-label': '章节导航' });
    const endItem = (kind, item, label, iconName) => {
      const icon = el('span', { class: 'wk-icon', html: WK.icon(iconName, 18) });
      const texts = el('span', { class: 'wk-end-text' },
        el('span', { class: 'wk-end-kicker' }, kind === 'prev' ? 'Previous' : kind === 'next' ? 'Next' : 'Contents'),
        el('span', { class: 'wk-end-label' }, label)
      );
      const children = kind === 'next' ? [texts, icon] : [icon, texts];
      if (item && item.href) return el('a', { class: `wk-end-item wk-end-${kind}`, href: item.href }, children);
      return el('span', { class: `wk-end-item wk-end-${kind} is-disabled`, 'aria-disabled': 'true' }, children);
    };
    endNav.append(
      endItem('prev', nav.prev, '上一章', 'arrowLeft'),
      endItem('toc', { href: tocHref }, '目录', 'toc'),
      endItem('next', nav.next, '下一章', 'arrowRight')
    );
    const endSection = el('footer', { class: 'wk-chapter-end' },
      el('div', { class: 'wk-end-ornament', html: WK.icons.sparkle(18) }),
      el('p', { class: 'wk-end-mark' }, '本章完'),
      endNav,
      el('p', { class: 'wk-end-hint' }, '← → 翻页')
    );

    const sheet = el('div', { class: 'wk-reader-sheet' }, chapterHead, article, endSection);
    const main = el('main', { class: 'wk-reader-main' }, sheet);

    const dock = el('nav', { class: 'wk-reader-dock', 'aria-label': '章节导航' });
    const dockItem = (kind, item, label, iconName) => {
      if (item && item.href) {
        return el('a', { class: 'wk-dock-btn', href: item.href, 'aria-label': label, title: label }, el('span', { class: 'wk-icon', html: WK.icon(iconName, 19) }));
      }
      return el('span', { class: 'wk-dock-btn is-disabled', 'aria-disabled': 'true', title: label }, el('span', { class: 'wk-icon', html: WK.icon(iconName, 19) }));
    };
    dock.append(
      dockItem('prev', nav.prev, '上一章', 'arrowLeft'),
      dockItem('toc', { href: tocHref }, '目录', 'toc'),
      dockItem('next', nav.next, '下一章', 'arrowRight')
    );

    const panel = createPanel();
    const scrim = el('div', { class: 'wk-reader-scrim', hidden: true });
    const lightbox = el('div', { class: 'wk-lightbox', role: 'dialog', 'aria-modal': 'true', 'aria-label': '插图预览', hidden: true },
      el('button', { class: 'wk-lightbox-close', type: 'button', 'aria-label': '关闭预览' }, el('span', { class: 'wk-icon', html: WK.icon('close', 22) })),
      el('img', { class: 'wk-lightbox-img', alt: '' })
    );

    const readerRoot = el('div', { class: 'wk-reader', id: 'wk-reader' }, progress, bar, main, dock, scrim, panel, lightbox);

    document.body.classList.remove('wk-shell');
    document.body.classList.add('wk-rebuilt', 'wk-reader-mode');
    const app = WK.shell.createAppElement();
    app.append(readerRoot);
    document.body.append(app);

    const closeBtn = panel.querySelector('[data-reader-close]');
    const scrimEl = scrim;
    const lightboxImg = lightbox.querySelector('.wk-lightbox-img');
    const lightboxClose = lightbox.querySelector('.wk-lightbox-close');
    const progressFill = progress.querySelector('.wk-progress-fill');
    const blocksSelector = ':scope > .wk-p, :scope > .wk-figure, :scope > .wk-divider, :scope > .wk-note';

    let panelOpen = false;
    let lightboxOpen = false;
    let barsHidden = false;
    let lastY = window.scrollY || 0;
    let ticking = false;
    let readyToSave = false;
    let suppressSave = false;
    let restoring = false;
    let restoreStop = null;
    let restoreTimer = 0;
    let saveTimer = 0;
    let lastFocus = null;
    let savedOverflow = '';

    const posKey = `wk8.pos:${location.pathname}`;
    const getBlocks = () => Array.from(article.querySelectorAll(blocksSelector));

    function setBarsHidden(hidden) {
      if (barsHidden === hidden) return;
      barsHidden = hidden;
      readerRoot.classList.toggle('wk-bars-hidden', hidden);
    }

    function updateProgressAndBars() {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      const ratio = Math.min(1, Math.max(0, y / max));
      const percent = Math.round(ratio * 100);
      progressFill.style.width = `${(ratio * 100).toFixed(2)}%`;
      progress.setAttribute('aria-valuenow', String(percent));
      pct.textContent = `${percent}%`;
      // 恢复上次阅读位置时的跳动不算“向下滚动”，不要把工具栏藏起来。
      if (!panelOpen && !lightboxOpen && !restoring) {
        if (y > lastY + 6 && y > 160) setBarsHidden(true);
        else if (y < lastY - 6 || y < 64) setBarsHidden(false);
      }
      lastY = y;
    }

    function capturePosition() {
      const list = getBlocks();
      if (!list.length) return null;
      const ref = 120;
      let chosen = null;
      let off = 0;
      for (let i = 0; i < list.length; i += 1) {
        const rect = list[i].getBoundingClientRect();
        if (rect.bottom > ref) {
          chosen = i;
          off = Math.min(1, Math.max(0, (ref - rect.top) / Math.max(1, rect.height)));
          break;
        }
      }
      if (chosen === null) {
        chosen = list.length - 1;
        const rect = list[chosen].getBoundingClientRect();
        off = Math.min(1, Math.max(0, (ref - rect.top) / Math.max(1, rect.height)));
      }
      return { i: chosen, off: Number(off.toFixed(4)), at: Date.now() };
    }

    function savePositionNow() {
      try {
        if ((window.scrollY || 0) < 8) {
          localStorage.removeItem(posKey);
          return;
        }
        const pos = capturePosition();
        if (pos) localStorage.setItem(posKey, JSON.stringify(pos));
      } catch (_) {
        /* ignore */
      }
    }

    function queueSavePosition() {
      if (!readyToSave || suppressSave) return;
      window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(savePositionNow, 260);
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        updateProgressAndBars();
        queueSavePosition();
      });
    }

    function updatePanelControls(current) {
      const r = current.reader;
      panel.querySelectorAll('[data-reader-theme-value]').forEach((btn) => {
        const active = btn.dataset.readerThemeValue === r.theme;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      panel.querySelectorAll('[data-reader-font-value]').forEach((btn) => {
        const active = btn.dataset.readerFontValue === r.font;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      panel.querySelectorAll('[data-reader-range]').forEach((input) => {
        const key = input.dataset.readerRange;
        if (Object.prototype.hasOwnProperty.call(r, key)) {
          const value = String(r[key]);
          if (input.value !== value) input.value = value;
          const output = panel.querySelector(`[data-reader-value="${key}"]`);
          if (output) output.textContent = formatValue(key, r[key]);
        }
      });
      panel.querySelectorAll('[data-reader-toggle]').forEach((btn) => {
        const key = btn.dataset.readerToggle;
        const checked = key === 'indent' ? r.indent === true : r.align === 'justify';
        btn.classList.toggle('is-on', checked);
        btn.setAttribute('aria-checked', checked ? 'true' : 'false');
      });
    }

    function applyReaderSettings(current) {
      const r = current.reader;
      const resolved = WK.settings.resolvedReaderTheme(current);
      document.body.dataset.wkReaderTheme = resolved;
      readerRoot.dataset.readerFont = r.font;
      readerRoot.dataset.indent = r.indent ? 'true' : 'false';
      readerRoot.dataset.align = r.align;
      readerRoot.style.setProperty('--wk-reader-size', `${r.fontSize}px`);
      readerRoot.style.setProperty('--wk-reader-leading', String(r.lineHeight));
      readerRoot.style.setProperty('--wk-reader-width', `${r.width}px`);
      readerRoot.style.setProperty('--wk-reader-gap', `${r.paragraphGap}em`);
      const bg = READER_THEME_BG[resolved] || READER_THEME_BG.paper;
      document.documentElement.style.backgroundColor = bg;
      let meta = document.head && document.head.querySelector('meta#wk-theme-color');
      if (!meta) {
        meta = document.createElement('meta');
        meta.id = 'wk-theme-color';
        meta.name = 'theme-color';
        (document.head || document.documentElement).append(meta);
      }
      meta.content = bg;
      updatePanelControls(current);
    }

    function openPanel() {
      if (panelOpen || lightboxOpen) return;
      panelOpen = true;
      setBarsHidden(false);
      scrimEl.hidden = false;
      panel.setAttribute('aria-hidden', 'false');
      readerRoot.classList.add('is-panel-open');
      settingsBtn.setAttribute('aria-expanded', 'true');
      savedOverflow = document.documentElement.style.overflow;
      document.documentElement.style.overflow = 'hidden';
      window.setTimeout(() => closeBtn && closeBtn.focus({ preventScroll: true }), 30);
    }

    function closePanel(returnFocus = true) {
      if (!panelOpen) return;
      panelOpen = false;
      scrimEl.hidden = true;
      panel.setAttribute('aria-hidden', 'true');
      readerRoot.classList.remove('is-panel-open');
      settingsBtn.setAttribute('aria-expanded', 'false');
      document.documentElement.style.overflow = savedOverflow || '';
      lastY = window.scrollY || 0;
      if (returnFocus) {
        setBarsHidden(false);
        settingsBtn.focus({ preventScroll: true });
      }
    }

    function openLightbox(trigger) {
      const img = trigger && trigger.querySelector('img');
      if (!img) return;
      lastFocus = trigger;
      lightboxOpen = true;
      lightboxImg.src = img.currentSrc || img.src;
      lightboxImg.alt = img.alt || '插图';
      lightbox.hidden = false;
      lightbox.classList.remove('is-zoomed');
      readerRoot.classList.add('is-lightbox-open');
      setBarsHidden(false);
      document.documentElement.style.overflow = 'hidden';
      window.setTimeout(() => lightboxClose.focus({ preventScroll: true }), 30);
    }

    function closeLightbox() {
      if (!lightboxOpen) return;
      lightboxOpen = false;
      lightbox.hidden = true;
      lightbox.classList.remove('is-zoomed');
      lightboxImg.removeAttribute('src');
      lightboxImg.removeAttribute('alt');
      readerRoot.classList.remove('is-lightbox-open');
      document.documentElement.style.overflow = savedOverflow || '';
      if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus({ preventScroll: true });
      lastY = window.scrollY || 0;
    }

    function onKeyDown(event) {
      const target = event.target;
      const typing = Boolean(
        target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable)
      );
      // 旧站在 document 上挂了方向键 / 回车翻页。这里在 window 捕获阶段拦下，
      // 但不 preventDefault，让面板里的滑块、按钮和输入框保留原生键盘行为。
      const legacyKey = event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'Enter';
      if (legacyKey) event.stopImmediatePropagation();
      if (lightboxOpen) {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopImmediatePropagation();
          closeLightbox();
        }
        return;
      }
      if (panelOpen) {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopImmediatePropagation();
          closePanel();
        }
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey || typing) return;
      if (event.key === 'ArrowLeft' && nav.prev && nav.prev.href) {
        event.preventDefault();
        event.stopImmediatePropagation();
        location.href = nav.prev.href;
      } else if (event.key === 'ArrowRight' && nav.next && nav.next.href) {
        event.preventDefault();
        event.stopImmediatePropagation();
        location.href = nav.next.href;
      }
    }

    // 设置面板事件
    settingsBtn.addEventListener('click', () => (panelOpen ? closePanel() : openPanel()));
    scrimEl.addEventListener('click', () => closePanel());
    panel.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      if (target.closest('[data-reader-close]')) {
        closePanel();
        return;
      }
      if (target.closest('[data-reader-reset]')) {
        const defaults = JSON.parse(JSON.stringify(WK.settings.DEFAULTS.reader));
        WK.settings.save({ reader: defaults }).catch(() => {});
        return;
      }
      const themeBtn = target.closest('[data-reader-theme-value]');
      if (themeBtn) {
        WK.settings.save({ reader: { theme: themeBtn.dataset.readerThemeValue } }).catch(() => {});
        return;
      }
      const fontBtn = target.closest('[data-reader-font-value]');
      if (fontBtn) {
        WK.settings.save({ reader: { font: fontBtn.dataset.readerFontValue } }).catch(() => {});
        return;
      }
      const toggle = target.closest('[data-reader-toggle]');
      if (toggle) {
        const key = toggle.dataset.readerToggle;
        const base = WK.settings.current || settings;
        if (key === 'indent') WK.settings.save({ reader: { indent: !base.reader.indent } }).catch(() => {});
        else if (key === 'align') WK.settings.save({ reader: { align: base.reader.align === 'justify' ? 'left' : 'justify' } }).catch(() => {});
      }
    });

    const handleRange = (event, commit) => {
      const input = event.target instanceof Element ? event.target.closest('[data-reader-range]') : null;
      if (!input) return;
      const key = input.dataset.readerRange;
      const value = Number(input.value);
      const base = WK.settings.current || settings;
      const preview = WK.settings.normalize({ ...base, reader: { ...base.reader, [key]: value } });
      applyReaderSettings(preview);
      if (commit) {
        WK.settings.save({ reader: { [key]: value } }).catch(() => {});
      }
    };
    panel.addEventListener('input', (event) => handleRange(event, false));
    panel.addEventListener('change', (event) => handleRange(event, true));

    // 插图预览
    article.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target.closest('.wk-figure-open') : null;
      if (target) openLightbox(target);
    });
    lightboxClose.addEventListener('click', closeLightbox);
    lightbox.addEventListener('click', (event) => {
      if (event.target === lightbox) closeLightbox();
      else if (event.target === lightboxImg) lightbox.classList.toggle('is-zoomed');
    });

    // 键盘
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    window.addEventListener('pagehide', () => {
      if (readyToSave) savePositionNow();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && readyToSave) savePositionNow();
    });
    bar.addEventListener('focusin', () => setBarsHidden(false));
    dock.addEventListener('focusin', () => setBarsHidden(false));
    window.addEventListener('mousemove', (event) => {
      if (event.clientY < 90 && barsHidden) setBarsHidden(false);
    }, { passive: true });
    window.addEventListener('touchstart', (event) => {
      const touch = event.touches && event.touches[0];
      if (touch && touch.clientY < 110 && barsHidden) setBarsHidden(false);
    }, { passive: true });

    // 记录“上次读到”
    try {
      const payload = {
        url: location.href,
        chapterTitle: data.title,
        bookTitle: data.bookTitle,
        tocUrl: tocHref,
        at: Date.now(),
      };
      localStorage.setItem(lastReadKey(data.info.bookId), JSON.stringify(payload));
    } catch (_) {
      /* ignore */
    }

    try {
      history.scrollRestoration = 'manual';
    } catch (_) {
      /* ignore */
    }

    applyReaderSettings(settings);
    updateProgressAndBars();

    // 恢复本章上次的阅读位置（以段落为锚点，图片加载后再校正）。
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(posKey) || 'null');
    } catch (_) {
      saved = null;
    }
    const imageCleanups = [];
    if (saved && Number.isInteger(saved.i)) {
      restoring = true;
      suppressSave = true;
      const applySaved = () => {
        if (!restoring) return;
        const list = getBlocks();
        if (!list.length) return;
        const index = Math.min(list.length - 1, Math.max(0, saved.i));
        const block = list[index];
        if (!block) return;
        const rect = block.getBoundingClientRect();
        const top = (window.scrollY || 0) + rect.top;
        const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        const target = Math.max(0, Math.min(max, top + (Number(saved.off) || 0) * Math.max(1, rect.height) - 120));
        window.scrollTo(0, target);
      };
      restoreStop = () => {
        if (!restoring) return;
        restoring = false;
        suppressSave = false;
        readyToSave = true;
        window.clearTimeout(restoreTimer);
        for (const cleanup of imageCleanups) cleanup();
        window.removeEventListener('wheel', restoreStop);
        window.removeEventListener('touchstart', restoreStop);
        window.removeEventListener('pointerdown', restoreStop);
        window.removeEventListener('keydown', restoreStop);
        lastY = window.scrollY || 0;
        updateProgressAndBars();
      };
      for (const img of article.querySelectorAll('img')) {
        if (img.complete) continue;
        const handler = () => applySaved();
        img.addEventListener('load', handler);
        imageCleanups.push(() => img.removeEventListener('load', handler));
      }
      window.addEventListener('wheel', restoreStop, { passive: true });
      window.addEventListener('touchstart', restoreStop, { passive: true });
      window.addEventListener('pointerdown', restoreStop, { passive: true });
      window.addEventListener('keydown', restoreStop, { passive: true });
      requestAnimationFrame(() => {
        applySaved();
        requestAnimationFrame(applySaved);
      });
      restoreTimer = window.setTimeout(() => {
        applySaved();
        restoreStop();
      }, 4200);
    } else {
      readyToSave = true;
    }

    return {
      applySettings: (next) => applyReaderSettings(next),
    };
  }

  WK.reader = {
    isReaderPath,
    getPathInfo,
    readLastRead,
    lastReadKey,
    mount,
    _extractBlocks: extractBlocks,
  };
})();
