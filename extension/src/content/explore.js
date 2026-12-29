/* 纸间 · 随机推荐：随机翻书库页面，瀑布流 + 无限加载 */
(() => {
  'use strict';
  const WK = (window.WK = window.WK || {});
  const LIST_URL = '/modules/article/articlelist.php';
  const MAX_PAGE_ATTEMPTS = 5;
  const firstChar = (title) => String(title || '书').trim().slice(0, 1) || '书';

  function shuffle(list) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function decodeHtml(buffer, contentType) {
    const ct = String(contentType || '').toLowerCase();
    let charset = 'gbk';
    if (ct.includes('utf-8')) charset = 'utf-8';
    else if (ct.includes('big5')) charset = 'big5';
    try {
      const head = new TextDecoder('latin1').decode(new Uint8Array(buffer.slice(0, 4096)));
      const match = head.match(/charset\s*=\s*["']?([\w-]+)/i);
      if (match) {
        const label = match[1].toLowerCase();
        if (label.includes('utf')) charset = 'utf-8';
        else if (label.includes('big5')) charset = 'big5';
        else if (label.includes('gb')) charset = 'gbk';
      }
    } catch (_) {
      /* 嗅探失败时按站点默认 GBK 解码 */
    }
    try {
      return new TextDecoder(charset).decode(buffer);
    } catch (_) {
      return new TextDecoder('gbk').decode(buffer);
    }
  }

  async function fetchCatalogPage(page) {
    const response = await fetch(`${LIST_URL}?page=${page}`, { credentials: 'same-origin' });
    if (!response.ok) throw new Error(`书库返回了 ${response.status}`);
    const html = decodeHtml(await response.arrayBuffer(), response.headers.get('content-type'));
    const doc = new DOMParser().parseFromString(html, 'text/html');
    if (!doc.querySelector('.main') && !doc.querySelector('table.grid')) {
      throw new Error('书库暂时无法打开');
    }
    const root = doc.getElementById('content') || doc;
    const items = WK.catalog && WK.catalog._parseItems ? WK.catalog._parseItems(root) : [];
    const pageStats = (root.querySelector('.pagelink em, #pagestats, #pagelink em')?.textContent || '').trim();
    const match = pageStats.match(/(\d+)\s*\/\s*(\d+)/);
    const totalPages = match ? Math.max(1, Number(match[2]) || 1) : 1;
    return { items, totalPages, currentPage: match ? Number(match[1]) || page : page };
  }

  const cardCache = new WeakMap();

  function exploreCard(book) {
    const { el } = WK.dom;
    if (cardCache.has(book)) return cardCache.get(book);
    const card = el('article', { class: 'wk-explore-card' });
    const link = el('a', { class: 'wk-explore-link', href: book.href, title: book.title });
    const cover = el('div', { class: `wk-explore-cover${book.cover ? '' : ' is-missing'}` });
    cover.append(
      el('div', { class: 'wk-cover-fallback', 'aria-hidden': 'true' }, el('span', {}, firstChar(book.title)))
    );
    if (book.cover) {
      const img = el('img', { src: book.cover, alt: `《${book.title}》封面`, loading: 'lazy', decoding: 'async' });
      img.addEventListener('error', () => cover.classList.add('is-missing'));
      img.addEventListener('load', () => {
        cover.classList.remove('is-missing');
        cover.classList.add('is-loaded');
      });
      cover.append(img);
    }
    const body = el('div', { class: 'wk-explore-body' });
    body.append(
      el('h3', { class: 'wk-explore-title', title: book.title }, book.title),
      (() => {
        const meta = el('p', { class: 'wk-explore-meta' });
        const parts = [book.author, book.category, book.status].filter(Boolean);
        meta.textContent = parts.join(' · ');
        return meta;
      })()
    );
    if (book.intro) body.append(el('p', { class: 'wk-explore-intro' }, book.intro));
    if (book.tags && book.tags.length) {
      const tags = el('div', { class: 'wk-explore-tags' });
      book.tags.slice(0, 3).forEach((tag) => tags.append(el('span', { class: 'wk-explore-tag' }, tag)));
      body.append(tags);
    }
    link.append(cover, body);
    card.append(link);
    cardCache.set(book, card);
    return card;
  }

  function buildSection() {
    if (!WK.catalog || !WK.catalog._parseItems || !WK.dom) return null;
    const { el } = WK.dom;
    const libraryHref = new URL(LIST_URL, location.origin).href;
    const section = el('section', { class: 'wk-explore', 'aria-labelledby': 'wk-explore-title' });
    const head = el('div', { class: 'wk-explore-head' });
    const heading = el('div', { class: 'wk-explore-heading' });
    heading.append(
      el('span', { class: 'wk-kicker' }, 'Explore'),
      el('h2', { class: 'wk-section-title', id: 'wk-explore-title' }, '随机推荐'),
      el('p', { class: 'wk-explore-sub' }, '瀑布展开，随机翻页，无限探索。')
    );
    const more = el(
      'a',
      { class: 'wk-section-more', href: libraryHref },
      '去完整书库',
      el('span', { class: 'wk-icon', html: WK.icon('arrowRight', 15) })
    );
    head.append(heading, more);
    const grid = el('div', { class: 'wk-explore-grid' });
    const foot = el('div', { class: 'wk-explore-foot' });
    const status = el('span', { class: 'wk-explore-status', 'aria-live': 'polite' }, '正在翻找下一批书…');
    const retry = el('button', { class: 'wk-explore-retry', type: 'button', hidden: true }, '重试');
    foot.append(status, retry);
    const sentinel = el('div', { class: 'wk-explore-sentinel', 'aria-hidden': 'true' });
    section.append(head, grid, foot, sentinel);

    const seen = new Set();
    let initialized = false;
    let totalPages = 1;
    let pageOrder = [];
    let pageCursor = 0;
    let loading = false;
    let failed = false;
    let observer = null;

    function setStatus(message, busy = false, withRetry = false) {
      status.textContent = message;
      status.classList.toggle('is-busy', busy);
      retry.hidden = !withRetry;
    }

    function appendItems(items) {
      const fragment = document.createDocumentFragment();
      let added = 0;
      for (const book of items) {
        if (!book || !book.id || seen.has(book.id)) continue;
        seen.add(book.id);
        fragment.append(exploreCard(book));
        added += 1;
      }
      if (added) grid.append(fragment);
      return added;
    }

    async function initialize() {
      const first = await fetchCatalogPage(1);
      if (!first.items.length) throw new Error('登录后即可从书库随机探索');
      totalPages = first.totalPages;
      initialized = true;
      pageOrder = shuffle(Array.from({ length: totalPages }, (_, index) => index + 1)).filter((page) => page !== 1);
      pageCursor = 0;
      appendItems(first.items);
    }

    async function loadNext() {
      if (loading || failed) return;
      loading = true;
      setStatus('正在翻找下一批书…', true);
      try {
        if (!initialized) {
          await initialize();
        } else {
          let added = 0;
          let attempts = 0;
          while (added === 0 && attempts < MAX_PAGE_ATTEMPTS) {
            attempts += 1;
            if (pageCursor >= pageOrder.length) {
              // 一轮随机页翻完后清空去重，让无限探索可以继续。
              seen.clear();
              pageOrder = shuffle(Array.from({ length: totalPages }, (_, index) => index + 1));
              pageCursor = 0;
            }
            const page = pageOrder[pageCursor++];
            const data = await fetchCatalogPage(page);
            added += appendItems(data.items);
          }
          if (added === 0) {
            setStatus('这次没有翻到新书，再试一次看看。', false, true);
            return;
          }
        }
        setStatus('继续下滑，发现下一批书。');
      } catch (error) {
        failed = true;
        setStatus(error && error.message ? error.message : '探索暂时走丢了，请稍后再试。', false, true);
      } finally {
        loading = false;
      }
    }

    retry.addEventListener('click', () => {
      failed = false;
      loadNext();
    });

    if (window.IntersectionObserver) {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) loadNext();
        },
        { rootMargin: '320px 0px' }
      );
      observer.observe(sentinel);
    } else {
      window.addEventListener('scroll', () => {
        if (loading || failed) return;
        const rect = sentinel.getBoundingClientRect();
        if (rect.top < window.innerHeight + 320) loadNext();
      }, { passive: true });
    }

    // 首次进入先填一批，避免瀑布区长时间空着。
    loadNext();

    return section;
  }

  WK.explore = { buildSection, _fetchCatalogPage: fetchCatalogPage };
})();
