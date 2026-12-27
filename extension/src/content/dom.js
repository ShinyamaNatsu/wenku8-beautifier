/* 纸间 · DOM 工具 */
(() => {
  'use strict';
  const WK = (window.WK = window.WK || {});

  const $ = (sel, root = document) => (root ? root.querySelector(sel) : null);
  const $$ = (sel, root = document) => Array.from((root || document).querySelectorAll(sel));

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [key, value] of Object.entries(attrs)) {
        if (value === null || value === undefined || value === false) continue;
        if (key === 'class') node.className = value;
        else if (key === 'text') node.textContent = value;
        else if (key === 'html') node.innerHTML = value;
        else if (key === 'dataset') Object.assign(node.dataset, value);
        else if (key === 'style' && typeof value === 'object') Object.assign(node.style, value);
        else if (key.startsWith('on') && typeof value === 'function') {
          node.addEventListener(key.slice(2).toLowerCase(), value);
        } else if (value === true) node.setAttribute(key, '');
        else node.setAttribute(key, String(value));
      }
    }
    for (const child of children.flat(Infinity)) {
      if (child === null || child === undefined || child === false) continue;
      node.append(child && child.nodeType ? child : document.createTextNode(String(child)));
    }
    return node;
  }

  function frag(...children) {
    const f = document.createDocumentFragment();
    for (const child of children.flat(Infinity)) {
      if (child === null || child === undefined || child === false) continue;
      f.append(child && child.nodeType ? child : document.createTextNode(String(child)));
    }
    return f;
  }

  function text(sel, root = document) {
    const node = typeof sel === 'string' ? $(sel, root) : sel;
    return node ? node.textContent.replace(/\s+/g, ' ').trim() : '';
  }

  function safeHref(href, fallback = '#') {
    if (!href) return fallback;
    try {
      const url = new URL(href, location.href);
      if (url.protocol === 'http:' || url.protocol === 'https:') return url.href;
    } catch (_) {
      /* ignore */
    }
    return fallback;
  }

  function upgrade(url = '') {
    return String(url).replace(/^http:\/\//i, 'https://');
  }

  function clear(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  function parseHtml(html) {
    const box = document.createElement('div');
    box.innerHTML = String(html == null ? '' : html);
    return box;
  }

  function htmlToLines(html) {
    const box = parseHtml(String(html == null ? '' : html).replace(/<br\s*\/?>/gi, '\n'));
    $$('script, style, noscript', box).forEach((n) => n.remove());
    return (box.textContent || '')
      .replace(/\u00a0/g, ' ')
      .replace(/\r/g, '')
      .split('\n')
      .map((line) => line.replace(/[ \t]+/g, ' ').trim())
      .filter(Boolean);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function clip(value, length) {
    const s = String(value || '').replace(/\s+/g, ' ').trim();
    return s.length > length ? s.slice(0, Math.max(0, length - 1)) + '…' : s;
  }

  /** 在新标签页打开站内动作链接（加入书架、推荐、下载） */
  function externalAnchor(href, label, className = 'wk-btn') {
    return el('a', { class: className, href: safeHref(href), target: '_blank', rel: 'noopener noreferrer' }, label);
  }

  WK.dom = { $, $$, el, frag, text, safeHref, upgrade, clear, parseHtml, htmlToLines, escapeHtml, clip, externalAnchor };
})();
