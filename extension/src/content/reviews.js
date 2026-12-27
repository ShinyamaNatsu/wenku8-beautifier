/* 纸间 · 书评列表与书籍书评页 */
(() => {
  'use strict';
  const WK = (window.WK = window.WK || {});
  const clean = (value) => String(value || '').replace(/\s+/g, ' ').trim();

  function reviewsType() {
    if (/^\/modules\/article\/reviewslist\.php$/i.test(location.pathname)) return 'list';
    if (/^\/modules\/article\/reviews\.php$/i.test(location.pathname)) return 'book';
    return '';
  }

  function isReviewsPath() {
    return Boolean(reviewsType());
  }

  function formatStats(raw) {
    const text = clean(raw);
    const match = text.match(/^(\d+)\s*\/\s*(\d+)$/);
    if (match) return `${match[1]} 回复 · ${match[2]} 查看`;
    return text;
  }

  function parseReviews() {
    const type = reviewsType();
    if (!type) throw new Error('不是书评页');
    const content = document.getElementById('content');
    if (!content) throw new Error('未找到书评内容');

    const items = [];
    const seen = new Set();
    for (const row of Array.from(content.querySelectorAll('table.grid tr'))) {
      const topic = row.querySelector('a[href*="reviewshow.php"]');
      if (!topic) continue;
      const href = WK.dom.safeHref(topic.getAttribute('href'), '');
      if (!href || seen.has(href)) continue;
      seen.add(href);
      const title = clean(topic.getAttribute('title') || topic.textContent) || '（无标题）';
      const bookLink = row.querySelector('a[href*="/book/"]');
      const authorLink = row.querySelector('a[href*="userpage.php"]');
      const cells = Array.from(row.cells).map((cell) => clean(cell.textContent));
      const statsCell = cells.find((text) => /^\d+\s*\/\s*\d+$/.test(text));
      const dateMatch = clean(row.textContent).match(/\d{4}-\d{2}-\d{2}(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?/);
      items.push({
        href,
        title,
        pinned: /\[顶\]/.test(clean(row.textContent)),
        bookTitle: bookLink ? clean(bookLink.textContent) : '',
        bookHref: bookLink ? WK.dom.safeHref(bookLink.getAttribute('href'), '') : '',
        author: authorLink ? clean(authorLink.textContent) : '',
        authorHref: authorLink ? WK.dom.safeHref(authorLink.getAttribute('href'), '') : '',
        stats: statsCell || '',
        date: dateMatch ? dateMatch[0] : '',
      });
    }
    if (!items.length) throw new Error('没有书评内容');

    const pagerSource = document.querySelector('.pagelink, #pagelink');
    let pagination = null;
    let statsText = '';
    if (pagerSource) {
      statsText = clean(pagerSource.querySelector('#pagestats, em')?.textContent);
      pagination = pagerSource.cloneNode(true);
      pagination.removeAttribute('id');
      pagination.classList.remove('pagelink');
      pagination.classList.add('wk-pager');
      pagination.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
    }

    const [current, total] = statsText.split('/').map((n) => Number(n) || 0);

    if (type === 'list') {
      const tabs = [];
      for (const a of Array.from(document.querySelectorAll('.main a[href*="reviewslist.php"]'))) {
        const textValue = clean(a.textContent);
        if (!/全部吐槽|最新回帖/.test(textValue)) continue;
        const href = WK.dom.safeHref(a.getAttribute('href'), '');
        if (href && !tabs.some((tab) => tab.label === textValue)) tabs.push({ label: textValue, href, url: new URL(href) });
      }
      const hasMine = Boolean(document.querySelector('form[name="frmsearch"]'));
      return {
        type,
        title: '书评吐槽',
        subtitle: '来自读者的最新讨论与吐槽。',
        kicker: 'Reviews',
        items,
        tabs,
        hasMine,
        pagination,
        pageStats: { current, total },
      };
    }

    const bookLink = content.querySelector('a[href*="/book/"]');
    const bookTitle = bookLink ? clean(bookLink.textContent) : '';
    const bookHref = bookLink ? WK.dom.safeHref(bookLink.getAttribute('href'), '') : '';
    const replyForm = document.querySelector('form[name="frmreview"]');
    return {
      type,
      title: '书评与吐槽',
      subtitle: '看看大家怎么说。',
      kicker: 'Reviews',
      items,
      bookTitle,
      bookHref,
      replyForm,
      pagination,
      pageStats: { current, total },
    };
  }

  function mount(settings) {
    const data = parseReviews();
    const { el } = WK.dom;
    const main = el('main', { class: 'wk-reviews-page' });

    const head = el('header', { class: 'wk-page-head' });
    const heading = el('div', { class: 'wk-page-heading' });
    heading.append(el('span', { class: 'wk-kicker' }, data.kicker), el('h1', { class: 'wk-page-title' }, data.title));
    if (data.type === 'book' && data.bookHref) {
      heading.append(
        el('p', { class: 'wk-page-sub' },
          '关于 ',
          el('a', { href: data.bookHref }, data.bookTitle || '这本书'),
          ' 的读者讨论'
        )
      );
    } else {
      heading.append(el('p', { class: 'wk-page-sub' }, data.subtitle));
    }
    const meta = el('div', { class: 'wk-catalog-meta' });
    meta.append(el('span', { class: 'wk-catalog-count' }, '本页 ', el('strong', {}, String(data.items.length)), ' 条'));
    if (data.pageStats.total) meta.append(el('span', { class: 'wk-catalog-pages' }, `第 ${data.pageStats.current} / ${data.pageStats.total} 页`));
    head.append(heading, meta);
    main.append(head);

    if (data.type === 'list') {
      const tabs = el('div', { class: 'wk-review-tabs' });
      const hasT1 = new URLSearchParams(location.search).get('t') === '1';
      (data.tabs.length ? data.tabs : [
        { label: '全部吐槽', href: new URL('/modules/article/reviewslist.php', location.origin).href, url: new URL('/modules/article/reviewslist.php', location.origin) },
        { label: '最新回帖', href: new URL('/modules/article/reviewslist.php?t=1', location.origin).href, url: new URL('/modules/article/reviewslist.php?t=1', location.origin) },
      ]).forEach((tab) => {
        const active = tab.label === '最新回帖' ? hasT1 : !hasT1 && !tab.url.searchParams.has('t');
        tabs.append(el('a', { class: `wk-review-tab${active ? ' is-active' : ''}`, href: tab.href, 'aria-current': active ? 'page' : null }, tab.label));
      });
      if (data.hasMine) {
        tabs.append(el('button', {
          class: 'wk-review-tab wk-review-tab-btn',
          type: 'button',
          onclick: () => {
            const form = document.querySelector('form[name="frmsearch"]');
            if (form) form.submit();
          },
        }, '我的吐槽'));
      }
      main.append(tabs);
    }

    const list = el('ul', { class: 'wk-review-rows' });
    data.items.forEach((item) => {
      const li = el('li', { class: 'wk-review-row' });
      const titleLine = el('div', { class: 'wk-review-row-title' });
      if (item.pinned) titleLine.append(el('span', { class: 'wk-badge wk-badge-red' }, '置顶'));
      if (data.type === 'book') titleLine.append(el('a', { class: 'wk-review-row-link', href: item.href }, item.title));
      else titleLine.append(el('a', { class: 'wk-review-row-link', href: item.href }, item.title));
      li.append(titleLine);

      const metaLine = el('div', { class: 'wk-review-row-meta' });
      if (data.type === 'list' && item.bookHref) metaLine.append(el('a', { class: 'wk-review-row-book', href: item.bookHref }, `《${item.bookTitle}》`));
      if (item.author) {
        if (item.authorHref) metaLine.append(el('a', { href: item.authorHref, target: '_blank', rel: 'noopener noreferrer' }, item.author));
        else metaLine.append(el('span', {}, item.author));
      }
      if (item.date) metaLine.append(el('span', {}, item.date));
      if (item.stats) metaLine.append(el('span', { class: 'wk-review-row-stats' }, formatStats(item.stats)));
      li.append(metaLine);
      list.append(li);
    });
    main.append(list);

    if (data.pagination) main.append(el('nav', { class: 'wk-pager-wrap', 'aria-label': '分页' }, data.pagination));

    if (data.type === 'book' && data.replyForm) {
      const form = data.replyForm;
      form.classList.add('wk-reply-card');
      const section = el('section', { class: 'wk-reply-section' });
      const replyHead = el('div', { class: 'wk-section-head' });
      replyHead.append(el('span', { class: 'wk-kicker' }, 'Reply'), el('h2', { class: 'wk-section-title' }, '发表书评'));
      section.append(replyHead, form);
      main.append(section);
    }

    WK.shell.mountRebuilt(main);
  }

  WK.reviews = { isReviewsPath, mount, _parse: parseReviews };
})();
