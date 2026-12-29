/* 纸间 · 书库列表 / 排行榜页重写 */
(() => {
  'use strict';
  const WK = (window.WK = window.WK || {});

  const SORT_SUBTITLES = {
    allvisit: '按总访问量排序',
    allvote: '按总推荐票排序',
    monthvisit: '按本月访问量排序',
    monthvote: '按本月推荐票排序',
    weekvisit: '按本周访问量排序',
    weekvote: '按本周推荐票排序',
    dayvisit: '按今日访问量排序',
    dayvote: '按今日推荐票排序',
    postdate: '按入库时间排序',
    lastupdate: '按最近更新时间排序',
    goodnum: '按总收藏数排序',
    size: '按字数排序',
    anime: '已动画化的作品',
  };

  function isTagResultsPath() {
    return /^(?:\/modules\/article)?\/tags\.php$/i.test(location.pathname) && /[?&]t=[^&]/i.test(location.search);
  }

  function catalogType() {
    // 标签结果页：/tags.php?t=...；空的 ?t= 仍然是 Tags 云集索引，由 tags.js 负责。
    if (isTagResultsPath()) return 'tag';
    if (/^\/modules\/article\/articlelist\.php$/i.test(location.pathname)) return 'library';
    if (/^\/modules\/article\/toplist\.php$/i.test(location.pathname)) return 'ranking';
    return '';
  }

  function isCatalogPath() {
    return Boolean(catalogType());
  }

  const clean = (value) => String(value || '').replace(/\s+/g, ' ').trim();
  const strip = (label) => clean(label).replace(/^[\[【(（]+|[\]】)）]+$/g, '').trim();

  function parseItems(content) {
    const roots = [];
    for (const td of Array.from(content.querySelectorAll('table.grid td'))) {
      for (const child of Array.from(td.children)) {
        if (child.tagName !== 'DIV') continue;
        if (!child.querySelector('img') || !child.querySelector('p')) continue;
        if (!child.querySelector('a[href*="/book/"]')) continue;
        if (child.querySelector('table.grid')) continue;
        roots.push(child);
      }
    }
    const items = [];
    const seen = new Set();
    for (const root of roots) {
      const bookAnchor = root.querySelector('b a[href*="/book/"]') || root.querySelector('a[href*="/book/"]');
      if (!bookAnchor) continue;
      const href = WK.dom.safeHref(bookAnchor.getAttribute('href'), '');
      const idMatch = href.match(/\/book\/(\d+)\.htm/i);
      if (!idMatch || seen.has(idMatch[1])) continue;
      seen.add(idMatch[1]);
      const title = clean(bookAnchor.getAttribute('tiptitle') || bookAnchor.getAttribute('title') || bookAnchor.textContent) || '未命名作品';
      const coverImg = root.querySelector('img');
      const cover = coverImg ? WK.dom.upgrade(coverImg.getAttribute('src') || '') : '';
      let author = '';
      let category = '';
      let updated = '';
      let length = '';
      let status = '';
      let tags = [];
      let intro = '';
      for (const p of Array.from(root.querySelectorAll('p'))) {
        const line = clean(p.textContent);
        if (/^作者\s*[:：]/.test(line)) {
          const match = line.match(/^作者\s*[:：]\s*(.*?)\s*\/\s*分[类類]\s*[:：]\s*(.*)$/);
          if (match) {
            author = match[1].trim();
            category = match[2].trim();
          } else {
            author = line.replace(/^作者\s*[:：]\s*/, '').trim();
          }
        } else if (/^更新\s*[:：]/.test(line)) {
          const parts = line.replace(/^更新\s*[:：]\s*/, '').split('/').map((part) => part.trim()).filter(Boolean);
          for (const part of parts) {
            if (/^字[数數]\s*[:：]/.test(part)) length = part.replace(/^字[数數]\s*[:：]\s*/, '');
            else if (/^\d{4}-\d{1,2}-\d{1,2}/.test(part)) updated = part;
            else if (/^已[动動][画畫]化$/.test(part)) continue;
            else if (part) status = part;
          }
        } else if (/^Tags\s*[:：]/i.test(line)) {
          tags = line
            .replace(/^Tags\s*[:：]\s*/i, '')
            .split(/[\s,，]+/)
            .map((tag) => tag.trim())
            .filter(Boolean);
        } else if (/^[简簡][介]\s*[:：]/.test(line)) {
          intro = line.replace(/^[简簡][介]\s*[:：]\s*/, '').trim();
        }
      }
      const animated = /已[动動][画畫]化/.test(clean(root.textContent));
      items.push({ id: idMatch[1], href, title, cover, author, category, updated, length, status, tags, intro, animated });
    }
    return items;
  }

  function linkInfo(a) {
    // a.href 是浏览器按原页面字符集解析好的绝对地址；标签等中文查询串必须保留这个编码。
    const href = WK.dom.safeHref(a.href || a.getAttribute('href'), '');
    if (!href) return null;
    return { href, label: clean(a.textContent), url: new URL(href) };
  }

  const TAG_SORTS = [
    { v: '0', label: '按更新查看' },
    { v: '1', label: '按热门查看' },
    { v: '2', label: '只看已完结' },
    { v: '3', label: '只看动画化' },
  ];

  function withoutSortParam(url) {
    return String(url)
      .replace(/([?&])v=\d+(?=&|$)/i, '$1')
      .replace(/\?&/, '?')
      .replace(/&&+/g, '&')
      .replace(/[?&]$/, '');
  }

  function withSortParam(url, v) {
    const base = withoutSortParam(url);
    return v === '0' ? base : `${base}${base.includes('?') ? '&' : '?'}v=${v}`;
  }

  function parseCatalog() {
    const type = catalogType();
    if (!type) throw new Error('不是列表页');
    const content = document.getElementById('content');
    if (!content) throw new Error('未找到列表内容');
    const items = parseItems(content);
    if (!items.length) throw new Error('列表为空或结构已变化');

    const params = new URLSearchParams(location.search);
    const caption = clean(content.querySelector('table.grid caption')?.textContent) || (type === 'ranking' ? '排行榜' : '轻小说列表');

    const pagination = (() => {
      const source = content.querySelector('.pagelink, #pagelink');
      if (!source) return null;
      const clone = source.cloneNode(true);
      clone.removeAttribute('id');
      clone.classList.remove('pagelink');
      clone.classList.add('wk-pager');
      clone.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
      // 分页链接可能带中文标签查询串；保留原页面的字符集编码，不要从 UTF-8 页面重编码。
      const sourceAnchors = Array.from(source.querySelectorAll('a'));
      const cloneAnchors = Array.from(clone.querySelectorAll('a'));
      sourceAnchors.forEach((anchor, index) => {
        if (cloneAnchors[index]) cloneAnchors[index].setAttribute('href', anchor.href || anchor.getAttribute('href') || '#');
      });
      return clone;
    })();
    const pageStats = (() => {
      const source = content.querySelector('#pagestats, .pagelink em');
      return source ? clean(source.textContent) : '';
    })();
    const [pageCurrent, pageTotal] = pageStats.split('/').map((n) => Number(n) || 0);
    if (pagination) {
      const statsEl = pagination.querySelector('em');
      if (statsEl) statsEl.remove();
    }

    let title = '';
    let subtitle = '';
    let kicker = '';
    let filters = { kind: 'none' };
    let activeSort = 'allvisit';

    if (type === 'library') {
      kicker = 'Library';
      let initialLinks = [];
      let categoryLinks = [];
      let fullLink = null;
      for (const a of Array.from(content.querySelectorAll('a[href*="initial="], a[href*="fullflag=1"]'))) {
        const info = linkInfo(a);
        if (!info) continue;
        if (info.url.searchParams.get('fullflag') === '1') {
          if (!fullLink) fullLink = { ...info, label: strip(info.label) || '完结全本' };
          continue;
        }
        if (!initialLinks.some((x) => x.href === info.href)) initialLinks.push({ ...info, label: strip(info.label) });
      }
      for (const block of Array.from(document.querySelectorAll('.block'))) {
        const blockTitle = clean(block.querySelector('.blocktitle')?.textContent);
        if (!/分类阅读/.test(blockTitle)) continue;
        for (const a of Array.from(block.querySelectorAll('a[href*="articlelist.php"]'))) {
          const info = linkInfo(a);
          if (info && !categoryLinks.some((x) => x.href === info.href)) categoryLinks.push({ ...info, label: strip(info.label) });
        }
        break;
      }
      if (!initialLinks.length && !categoryLinks.length) {
        // 没有侧栏筛选时，至少保留一个可用的“全部”入口。
        categoryLinks.push({ label: '全部轻小说', href: new URL('/modules/article/articlelist.php', location.origin).href, url: new URL('/modules/article/articlelist.php', location.origin) });
      }

      const currentClass = params.get('class') || '';
      const currentInitial = params.get('initial') || '';
      const isFull = params.get('fullflag') === '1';
      const selectedCategory = categoryLinks.find((o) => (o.url.searchParams.get('class') || '') === currentClass);
      const selectedInitial = initialLinks.find((o) => !o.url.searchParams.has('fullflag') && (o.url.searchParams.get('initial') || '') === currentInitial);

      let fullHref = fullLink?.href || '';
      if (isFull) {
        const cleared = new URL(location.href);
        cleared.searchParams.delete('fullflag');
        cleared.searchParams.delete('page');
        fullHref = cleared.href;
      } else if (!fullHref && selectedCategory) {
        const target = new URL(selectedCategory.href);
        target.searchParams.set('fullflag', '1');
        target.searchParams.delete('page');
        fullHref = target.href;
      }

      if (isFull) {
        title = '完结全本';
        subtitle = '已经完结的作品，可以放心一口气读完。';
      } else if (selectedCategory && !/全部轻小说/.test(selectedCategory.label)) {
        title = selectedCategory.label;
        subtitle = '按文库分类浏览';
      } else if (currentInitial) {
        title = selectedInitial?.label === '0-9' || currentInitial === '1' ? '数字开头' : `首字母 ${strip(selectedInitial?.label || currentInitial)}`;
        subtitle = '按书名首字母检索';
      } else {
        title = '轻小说书库';
        subtitle = '所有收录作品，按收录顺序排列。';
      }

      filters = {
        kind: 'library',
        categories: categoryLinks.map((option) => ({ ...option, active: (option.url.searchParams.get('class') || '') === currentClass })),
        initials: initialLinks.map((option) => ({ ...option, active: (option.url.searchParams.get('initial') || '') === currentInitial })),
        full: fullHref ? { href: fullHref, active: isFull, label: '完结全本' } : null,
      };
    } else if (type === 'tag') {
      kicker = 'Tags 云集';
      const rawCaption = clean(content.querySelector('table.grid caption')?.textContent);
      const tagName = (rawCaption.match(/^Tags含有\s*(.+?)\s*的[轻輕]小说/i) || [])[1]?.trim() || '';
      title = tagName || rawCaption || '标签结果';
      subtitle = tagName ? `包含「${tagName}」标签的轻小说` : '按标签筛选的轻小说';
      activeSort = (location.search.match(/[?&]v=(\d+)/i) || [])[1] || '0';
      // 直接基于当前 href 增删 v 参数，避免 URL 解析器把 GBK / Big5 的标签查询串重编码。
      const sorts = TAG_SORTS.map((option) => {
        const href = withSortParam(location.href, option.v);
        return { href, label: option.label, sort: option.v, url: new URL(href) };
      });
      filters = {
        kind: 'tag',
        sorts: sorts.map((option) => ({ ...option, active: option.sort === activeSort })),
      };
    } else {
      kicker = 'Ranking';
      activeSort = params.get('sort') || 'allvisit';
      const sortLinks = [];
      for (const block of Array.from(document.querySelectorAll('.block'))) {
        const blockTitle = clean(block.querySelector('.blocktitle')?.textContent);
        if (!/排\s*行\s*榜/.test(blockTitle)) continue;
        for (const a of Array.from(block.querySelectorAll('a[href*="toplist.php"]'))) {
          const info = linkInfo(a);
          if (!info || !info.url.searchParams.get('sort')) continue;
          const sort = info.url.searchParams.get('sort');
          if (!sortLinks.some((x) => x.sort === sort)) sortLinks.push({ ...info, label: strip(info.label), sort });
        }
        break;
      }
      const animeHref = new URL('/modules/article/toplist.php?sort=anime', location.origin).href;
      if (!sortLinks.some((x) => x.sort === 'anime')) sortLinks.push({ href: animeHref, label: '动画化', sort: 'anime', url: new URL(animeHref) });
      title = caption || '排行榜';
      subtitle = SORT_SUBTITLES[activeSort] || '按热度整理的书单';
      filters = {
        kind: 'ranking',
        sorts: sortLinks.map((option) => ({ ...option, active: option.sort === activeSort })),
      };
    }

    return { type, title, subtitle, kicker, items, filters, pagination, pageStats: { current: pageCurrent, total: pageTotal, raw: pageStats } };
  }

  function firstChar(title) {
    return Array.from(clean(title))[0] || '书';
  }

  function createCover(book) {
    const { el } = WK.dom;
    const cover = el('a', { class: `wk-cat-cover${book.cover ? '' : ' is-missing'}`, href: book.href, tabindex: '-1', 'aria-hidden': 'true' });
    cover.append(el('div', { class: 'wk-cover-fallback', 'aria-hidden': 'true' }, el('span', {}, firstChar(book.title))));
    if (book.cover) {
      const img = el('img', { src: book.cover, alt: '', loading: 'lazy', decoding: 'async' });
      img.addEventListener('error', () => cover.classList.add('is-missing'));
      img.addEventListener('load', () => cover.classList.remove('is-missing'));
      cover.append(img);
    }
    return cover;
  }

  function createCard(book) {
    const { el } = WK.dom;
    const card = el('article', { class: 'wk-cat-card' });
    card.append(createCover(book));

    const body = el('div', { class: 'wk-cat-body' });
    const titleRow = el('div', { class: 'wk-cat-title-row' });
    titleRow.append(el('h2', { class: 'wk-cat-title' }, el('a', { href: book.href, title: book.title }, book.title)));
    if (book.animated) titleRow.append(el('span', { class: 'wk-badge wk-badge-amber' }, '动画化'));
    body.append(titleRow);

    const metaParts = [book.author, book.category].filter(Boolean);
    if (metaParts.length) body.append(el('p', { class: 'wk-cat-meta' }, metaParts.join(' · ')));

    const facts = [];
    if (book.status) facts.push(book.status);
    if (book.updated) facts.push(`更新 ${book.updated}`);
    if (book.length) facts.push(`${book.length.replace(/K$/i, 'K 字')}`);
    if (facts.length) {
      const factRow = el('div', { class: 'wk-cat-facts' });
      facts.forEach((fact) => factRow.append(el('span', {}, fact)));
      body.append(factRow);
    }

    if (book.tags.length) {
      const tagsRow = el('div', { class: 'wk-cat-tags' });
      book.tags.slice(0, 5).forEach((tag) => tagsRow.append(el('span', { class: 'wk-cat-tag' }, tag)));
      if (book.tags.length > 5) tagsRow.append(el('span', { class: 'wk-cat-tag wk-cat-tag-more' }, `+${book.tags.length - 5}`));
      body.append(tagsRow);
    }

    if (book.intro) body.append(el('p', { class: 'wk-cat-intro' }, book.intro));
    card.append(body);
    return card;
  }

  function createSelect(label, options) {
    const { el } = WK.dom;
    const wrap = el('label', { class: 'wk-filter-select' });
    wrap.append(el('span', { class: 'wk-filter-label' }, label));
    const select = el('select', { class: 'wk-filter-control', 'aria-label': label });
    for (const option of options) {
      select.append(el('option', { value: option.href, selected: option.active ? true : null }, option.label));
    }
    select.addEventListener('change', () => {
      if (select.value) location.href = select.value;
    });
    wrap.append(select);
    return wrap;
  }

  function mount(settings) {
    const data = parseCatalog();
    const { el } = WK.dom;
    const main = el('main', { class: 'wk-catalog-page' });

    const head = el('header', { class: 'wk-catalog-head' });
    const heading = el('div', { class: 'wk-catalog-heading' });
    heading.append(
      el('span', { class: 'wk-kicker' }, data.kicker),
      el('h1', { class: 'wk-catalog-title' }, data.title),
      el('p', { class: 'wk-catalog-sub' }, data.subtitle)
    );
    const meta = el('div', { class: 'wk-catalog-meta' });
    meta.append(el('span', { class: 'wk-catalog-count' }, '本页 ', el('strong', {}, String(data.items.length)), ' 本'));
    if (data.pageStats.total) meta.append(el('span', { class: 'wk-catalog-pages' }, `第 ${data.pageStats.current} / ${data.pageStats.total} 页`));
    head.append(heading, meta);
    main.append(head);

    if (data.type === 'library') {
      const bar = el('div', { class: 'wk-filterbar' });
      if (data.filters.categories.length) bar.append(createSelect('文库', data.filters.categories));
      if (data.filters.initials.length) bar.append(createSelect('首字母', data.filters.initials));
      if (data.filters.full) {
        bar.append(el('a', { class: `wk-filter-toggle${data.filters.full.active ? ' is-active' : ''}`, href: data.filters.full.href }, data.filters.full.active ? '完结全本 · 已筛选' : data.filters.full.label));
      }
      if (bar.children.length) main.append(bar);
    } else if (data.filters.sorts.length) {
      const pills = el('nav', { class: 'wk-filter-pills', 'aria-label': '榜单分类' });
      for (const option of data.filters.sorts) {
        pills.append(el('a', { class: `wk-filter-pill${option.active ? ' is-active' : ''}`, href: option.href, 'aria-current': option.active ? 'page' : null }, option.label));
      }
      main.append(pills);
    }

    const grid = el('div', { class: 'wk-catalog-grid' });
    for (const book of data.items) grid.append(createCard(book));
    main.append(grid);

    if (data.pagination) {
      main.append(el('nav', { class: 'wk-pager-wrap', 'aria-label': '分页' }, data.pagination));
    }

    WK.shell.mountRebuilt(main);
  }

  WK.catalog = { isCatalogPath, mount, _parse: parseCatalog, _parseItems: parseItems };
})();
