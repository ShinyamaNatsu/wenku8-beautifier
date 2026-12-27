/* 纸间 · 书籍详情页重写 */
(() => {
  'use strict';
  const WK = (window.WK = window.WK || {});

  function getBookId() {
    const m = location.pathname.match(/^\/book\/(\d+)\.htm$/i);
    if (m) return m[1];
    if (/\/modules\/article\/articleinfo\.php$/i.test(location.pathname)) {
      return new URLSearchParams(location.search).get('id') || '';
    }
    return '';
  }

  function isBookPath() {
    return Boolean(getBookId());
  }

  function formatLength(raw) {
    const digits = (String(raw).match(/[\d]+/) || [])[0];
    if (!digits) return raw || '';
    const n = Number(digits);
    if (n >= 10000) return `${(n / 10000).toFixed(1)} 万字`;
    return `${n} 字`;
  }

  function parseBook() {
    const bookId = getBookId();
    if (!bookId) throw new Error('不是书籍详情页');
    const content = document.getElementById('content');
    if (!content) throw new Error('未找到书籍信息区域');

    const text = (node) => (node ? node.textContent.replace(/\s+/g, ' ').trim() : '');
    let title = text(content.querySelector('b'));
    if (!title || /作品|动画化|Ai女友|TXT|下载/.test(title) || title.length > 80) {
      title = (document.title.split(' - ')[0] || '').trim();
    }
    if (!title) throw new Error('无法读取书名');

    // 元信息：短单元格里的「标签：值」
    const cells = Array.from(content.querySelectorAll('td'))
      .map((td) => text(td))
      .filter((t) => t && t.length < 120);
    const grab = (label) => {
      const re = new RegExp(`${label}\\s*[:：]\\s*(.+)$`);
      for (const cell of cells) {
        const m = cell.match(re);
        if (m) return m[1].trim();
      }
      return '';
    };
    const category = grab('文库分类');
    const author = grab('小说作者');
    const status = grab('文章状态');
    const updated = grab('最后更新');
    const lengthRaw = grab('全文长度');

    // Tags / 热度 / 动画化
    const hotTexts = Array.from(content.querySelectorAll('.hottext')).map(text);
    const hotText = content.textContent.replace(/\s+/g, ' ');
    const findHot = (label) => hotTexts.find((t) => t.includes(label)) || '';
    let tagLine = findHot('作品Tags');
    if (!tagLine) {
      const m = hotText.match(/作品Tags\s*[:：]\s*([^作]*?)(?=\s*作品热度|$)/);
      if (m) tagLine = m[1];
    }
    const tags = tagLine
      .replace(/^.*?作品Tags\s*[:：]\s*/, '')
      .split(/[\s,，、]+/)
      .map((t) => t.trim())
      .filter((t) => t && !/作品热度|最近章节|内容简介/.test(t))
      .filter((t, i, arr) => arr.indexOf(t) === i)
      .slice(0, 10);

    const heatLineRaw = findHot('作品热度') || (hotText.match(/作品热度\s*[:：][^]*?(?=\s*最近章节|\s*内容简介|$)/) || [''])[0];
    const heatLine = heatLineRaw.replace(/^.*?作品热度\s*[:：]\s*/, '').trim();
    const heatPrimary = (heatLine.match(/^([A-Za-z0-9+]+)\s*级/) || [])[1] || '';
    const animated = /动画化|OVA|剧场版/.test(hotTexts.join(' '));

    // 封面、目录、最新章节
    const coverImg = content.querySelector('img[src*="img.wenku8.com/image"]');
    const cover = coverImg ? WK.dom.upgrade(coverImg.getAttribute('src') || '') : '';

    const novelAnchors = Array.from(content.querySelectorAll('a[href*="/novel/"]'));
    const chapterAnchor = novelAnchors.find((a) => /\/novel\/\d+\/\d+\/\d+\.htm/i.test(a.getAttribute('href') || ''));
    const tocAnchor = novelAnchors.find((a) => /\/novel\/\d+\/\d+\/index\.htm/i.test(a.getAttribute('href') || '')) ||
      Array.from(content.querySelectorAll('a')).find((a) => /小说目录|返回书目/.test(text(a)));
    let tocHref = tocAnchor ? WK.dom.safeHref(tocAnchor.getAttribute('href'), '') : '';
    let categoryId = '';
    const sourceHref = (chapterAnchor && chapterAnchor.getAttribute('href')) || (tocAnchor && tocAnchor.getAttribute('href')) || '';
    const pathMatch = sourceHref.match(/\/novel\/(\d+)\/(\d+)\//);
    if (pathMatch) categoryId = pathMatch[1];
    if (!tocHref && categoryId) tocHref = new URL(`/novel/${categoryId}/${bookId}/index.htm`, location.origin).href;
    const latestHref = chapterAnchor ? WK.dom.safeHref(chapterAnchor.getAttribute('href'), '') : '';
    const latestTitle = chapterAnchor ? text(chapterAnchor) : '';

    // 内容简介：从「内容简介：」标记之后收集
    let summary = [];
    const marker = Array.from(content.querySelectorAll('.hottext')).find((node) => text(node).includes('内容简介'));
    if (marker) {
      let html = '';
      for (let node = marker.nextSibling; node; node = node.nextSibling) {
        html += node.nodeType === 1 ? node.outerHTML : node.textContent || '';
      }
      const cleanLines = (lines) =>
        lines
          .map((l) => l.replace(/^\s*[:：]\s*/, '').trim())
          .filter((l) => l && !/^(最近章节|作品Tags|作品热度|本作已动画化|内容简介)\s*[:：]?/.test(l))
          .filter((l) => !/^本文来自/.test(l));
      summary = cleanLines(WK.dom.htmlToLines(html));
      if (!summary.length && marker.parentElement) {
        const parentHtml = marker.parentElement.innerHTML;
        const idx = parentHtml.indexOf('内容简介');
        if (idx >= 0) summary = cleanLines(WK.dom.htmlToLines(parentHtml.slice(idx + 4)));
      }
    }

    // 操作链接
    const hrefMatching = (needle, fallback = '') => {
      const a = Array.from(document.querySelectorAll('a')).find((link) => (link.getAttribute('href') || '').includes(needle));
      return a ? WK.dom.safeHref(a.getAttribute('href'), fallback) : fallback;
    };
    const addBookcase = hrefMatching('addbookcase.php', new URL(`/modules/article/addbookcase.php?bid=${bookId}`, location.origin).href);
    const vote = hrefMatching('uservote.php', new URL(`/modules/article/uservote.php?id=${bookId}`, location.origin).href);
    const authorLinkEl = Array.from(document.querySelectorAll('a[href*="authorarticle.php"]'))[0];
    const authorLink = authorLinkEl ? WK.dom.safeHref(authorLinkEl.getAttribute('href'), '') : '';

    const downloads = [];
    const seenDownload = new Set();
    for (const a of Array.from(content.querySelectorAll('a[href*="packshow.php"]'))) {
      const href = WK.dom.safeHref(a.getAttribute('href'), '');
      const label = text(a);
      if (href && label && !seenDownload.has(href + label)) {
        seenDownload.add(href + label);
        downloads.push({ href, label });
      }
    }

    // 书评
    const reviews = [];
    const seenReviews = new Set();
    for (const a of Array.from(document.querySelectorAll('a[href*="reviewshow.php"]'))) {
      const href = WK.dom.safeHref(a.getAttribute('href'), '');
      const row = a.closest('tr');
      if (!href || !row || seenReviews.has(href)) continue;
      seenReviews.add(href);
      const cellsText = Array.from(row.cells).map(text);
      const authorEl = row.cells[2] ? row.cells[2].querySelector('a') : null;
      reviews.push({
        href,
        title: text(a),
        stats: cellsText[1] || '',
        author: authorEl ? text(authorEl) : cellsText[2] || '',
        date: cellsText[3] || '',
        pinned: /\[顶\]/.test(row.textContent || ''),
      });
      if (reviews.length >= 5) break;
    }
    const allReviewsEl = Array.from(document.querySelectorAll('a[href*="reviews.php"]')).find((a) => /查看全部|全部吐槽/.test(text(a)));
    const allReviews = allReviewsEl
      ? WK.dom.safeHref(allReviewsEl.getAttribute('href'), '')
      : new URL(`/modules/article/reviews.php?aid=${bookId}&type=all`, location.origin).href;

    // 相关推荐
    const related = [];
    const seenBooks = new Set([bookId]);
    for (const a of Array.from(document.querySelectorAll('a[href*="/book/"]'))) {
      const href = WK.dom.safeHref(a.getAttribute('href'), '');
      const idMatch = href.match(/\/book\/(\d+)\.htm/i);
      const img = a.querySelector('img');
      if (!idMatch || !img) continue;
      const id = idMatch[1];
      if (seenBooks.has(id)) continue;
      seenBooks.add(id);
      const cardTitle = (a.getAttribute('title') || text(a) || img.getAttribute('alt') || '').replace(/\s+/g, ' ').trim();
      const coverSrc = WK.dom.upgrade(img.getAttribute('src') || '');
      if (!cardTitle || !/^https?:\/\//i.test(coverSrc)) continue;
      related.push({ href, id, title: cardTitle, cover: coverSrc });
      if (related.length >= 10) break;
    }

    return {
      bookId,
      title,
      category,
      author,
      status,
      updated,
      length: formatLength(lengthRaw),
      tags,
      heatPrimary,
      heatRaw: heatLine,
      animated,
      cover,
      tocHref,
      latestHref,
      latestTitle,
      summary,
      addBookcase,
      vote,
      authorLink,
      downloads,
      reviews,
      allReviews,
      related,
    };
  }

  function mount(settings) {
    const data = parseBook();
    const { el } = WK.dom;
    const bookId = data.bookId;
    const main = el('main', { class: 'wk-book-page' });

    // 封面
    const coverBox = el('div', { class: `wk-book-cover${data.cover ? '' : ' is-missing'}` });
    coverBox.append(el('div', { class: 'wk-cover-fallback', 'aria-hidden': 'true' }, el('span', {}, data.title.slice(0, 1))));
    if (data.cover) {
      const cover = el('img', {
        src: data.cover,
        alt: `《${data.title}》封面`,
        loading: 'eager',
        decoding: 'async',
      });
      cover.addEventListener('error', () => coverBox.classList.add('is-missing'));
      cover.addEventListener('load', () => coverBox.classList.remove('is-missing'));
      coverBox.append(cover);
    }

    // 信息
    const info = el('div', { class: 'wk-book-info' });
    const eyebrow = el('div', { class: 'wk-eyebrow' });
    eyebrow.append(el('span', { class: 'wk-eyebrow-text' }, '轻小说', el('span', { class: 'wk-dot', 'aria-hidden': 'true' }, '·'), data.category || '轻小说文库'));
    if (data.animated) eyebrow.append(el('span', { class: 'wk-badge wk-badge-amber' }, '动画化'));
    info.append(eyebrow);
    info.append(el('h1', { class: 'wk-book-title' }, data.title));

    const authorLine = el('p', { class: 'wk-book-author' });
    authorLine.append(el('span', { class: 'wk-book-author-label' }, '作者'));
    if (data.authorLink) authorLine.append(el('a', { href: data.authorLink }, data.author || '佚名'));
    else authorLine.append(el('span', {}, data.author || '佚名'));
    info.append(authorLine);

    const stats = [
      ['状态', data.status],
      ['更新', data.updated],
      ['篇幅', data.length],
      ['热度', data.heatPrimary ? `${data.heatPrimary} 级` : ''],
    ].filter(([, value]) => value);
    if (stats.length) {
      const metaGrid = el('dl', { class: 'wk-meta-grid' });
      for (const [label, value] of stats) {
        metaGrid.append(el('div', { class: 'wk-meta-item' }, el('dt', {}, label), el('dd', { title: label === '热度' ? data.heatRaw : null }, value)));
      }
      info.append(metaGrid);
    }

    if (data.tags.length) {
      const tagsBox = el('div', { class: 'wk-tags', 'aria-label': '作品标签' });
      for (const tag of data.tags) tagsBox.append(el('span', { class: 'wk-tag' }, tag));
      info.append(tagsBox);
    }

    const lastRead = WK.reader.readLastRead(bookId);
    const actions = el('div', { class: 'wk-book-actions' });
    const primaryHref = (lastRead && lastRead.url) || data.tocHref;
    if (primaryHref) {
      actions.append(
        el('a', { class: 'wk-btn wk-btn-primary', href: primaryHref },
          el('span', { class: 'wk-icon', html: WK.icon('bookOpen', 18) }),
          el('span', {}, lastRead ? '继续阅读' : '开始阅读')
        )
      );
    }
    if (lastRead && data.tocHref) actions.append(el('a', { class: 'wk-btn', href: data.tocHref }, '查看目录'));
    actions.append(WK.dom.externalAnchor(data.addBookcase, '加入书架', 'wk-btn'));
    actions.append(WK.dom.externalAnchor(data.vote, '推荐本书', 'wk-btn'));
    if (data.downloads.length) {
      const details = el('details', { class: 'wk-download' });
      const list = el('div', { class: 'wk-download-list' });
      for (const download of data.downloads) list.append(WK.dom.externalAnchor(download.href, download.label, 'wk-download-link'));
      details.append(el('summary', { class: 'wk-download-summary' }, el('span', { class: 'wk-icon', html: WK.icon('download', 17) }), '下载电子书'), list);
      actions.append(details);
    }
    info.append(actions);

    if (lastRead && lastRead.chapterTitle) {
      const note = el('p', { class: 'wk-reading-note' },
        el('span', { class: 'wk-icon', html: WK.icon('bookmark', 15) }),
        el('span', {}, '上次读到：'),
        el('a', { href: lastRead.url }, lastRead.chapterTitle)
      );
      if (lastRead.percent > 0) {
        note.append(el('span', { class: 'wk-reading-pct', title: '上一次阅读的章节进度' }, `${lastRead.percent}%`));
      }
      info.append(note);
    } else if (lastRead && lastRead.at) {
      info.append(el('p', { class: 'wk-reading-note' }, el('span', { class: 'wk-icon', html: WK.icon('bookmark', 15) }), '有上次阅读记录'));
    }

    if (data.latestHref) {
      info.append(
        el('a', { class: 'wk-latest', href: data.latestHref },
          el('span', { class: 'wk-latest-label' }, '最新'),
          el('span', { class: 'wk-latest-title' }, data.latestTitle || '最新章节'),
          el('span', { class: 'wk-latest-arrow', html: WK.icon('arrowRight', 16) })
        )
      );
    }

    const hero = el('section', { class: 'wk-book-hero' }, el('div', { class: 'wk-book-cover-col' }, coverBox), info);
    main.append(hero);

    // 简介
    if (data.summary.length) {
      const prose = el('div', { class: 'wk-prose' });
      for (const line of data.summary) prose.append(el('p', {}, line));
      main.append(
        el('section', { class: 'wk-section wk-synopsis' },
          el('div', { class: 'wk-section-head' },
            el('span', { class: 'wk-kicker' }, 'Synopsis'),
            el('h2', { class: 'wk-section-title' }, '内容简介')
          ),
          prose
        )
      );
    }

    // 书评
    if (data.reviews.length) {
      const list = el('ul', { class: 'wk-review-list' });
      for (const review of data.reviews) {
        const meta = el('div', { class: 'wk-review-meta' });
        if (review.author) meta.append(el('span', {}, review.author));
        if (review.date) meta.append(el('span', {}, review.date));
        if (review.stats) meta.append(el('span', { class: 'wk-review-stats' }, review.stats));
        const titleLink = el('a', { class: 'wk-review-title', href: review.href, target: '_blank', rel: 'noopener noreferrer' }, review.title);
        const titleRow = el('div', { class: 'wk-review-title-row' });
        if (review.pinned) titleRow.append(el('span', { class: 'wk-badge wk-badge-red' }, '置顶'));
        titleRow.append(titleLink);
        list.append(el('li', { class: 'wk-review-item' }, titleRow, meta));
      }
      const headLink = el('a', { class: 'wk-section-more', href: data.allReviews, target: '_blank', rel: 'noopener noreferrer' }, '查看全部', el('span', { class: 'wk-icon', html: WK.icon('arrowRight', 15) }));
      main.append(
        el('section', { class: 'wk-section wk-reviews' },
          el('div', { class: 'wk-section-head wk-section-head-row' },
            el('div', {}, el('span', { class: 'wk-kicker' }, 'Reviews'), el('h2', { class: 'wk-section-title' }, '读者吐槽')),
            headLink
          ),
          list
        )
      );
    }

    // 相关推荐
    if (data.related.length) {
      const grid = el('div', { class: 'wk-book-grid' });
      for (const book of data.related) {
        const card = el('a', { class: 'wk-card', href: book.href });
        const coverWrap = el('div', { class: 'wk-card-cover' }, el('div', { class: 'wk-cover-fallback wk-cover-fallback-sm', 'aria-hidden': 'true' }, el('span', {}, book.title.slice(0, 1))));
        const img = el('img', { src: book.cover, alt: `《${book.title}》封面`, loading: 'lazy', decoding: 'async' });
        img.addEventListener('error', () => coverWrap.classList.add('is-missing'));
        img.addEventListener('load', () => coverWrap.classList.remove('is-missing'));
        coverWrap.append(img);
        card.append(coverWrap, el('h3', { class: 'wk-card-title', title: book.title }, book.title));
        grid.append(card);
      }
      main.append(
        el('section', { class: 'wk-section wk-related' },
          el('div', { class: 'wk-section-head' },
            el('span', { class: 'wk-kicker' }, 'More to read'),
            el('h2', { class: 'wk-section-title' }, '也许你会喜欢')
          ),
          grid
        )
      );
    }

    WK.shell.mountRebuilt(main);
  }

  WK.book = { isBookPath, getBookId, mount, _parse: parseBook };
})();
