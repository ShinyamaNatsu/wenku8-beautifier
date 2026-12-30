/* 纸间 · 我的书架：现代 3D 书架与真本书翻出吸附 */
(() => {
  'use strict';
  const WK = (window.WK = window.WK || {});
  const ROW_SIZE = 28;
  const APPEARANCE_KEY = 'wk8.shelf.appearance';
  const DEFAULT_APPEARANCE = { color: '#1f6a63', height: 228 };

  const clean = (value) => String(value == null ? '' : value).replace(/\s+/g, ' ').trim();

  function isBookcasePath(pathname = location.pathname) {
    return /^(?:\/modules\/article)?\/bookcase\.php$/i.test(pathname);
  }

  function hashString(value) {
    let hash = 2166136261;
    for (let i = 0; i < value.length; i += 1) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  function primaryTitle(title) {
    const value = clean(title);
    const stripped = value.replace(/\s*[（(][^（）()]+[)）]\s*$/, '').trim();
    return stripped.length >= 2 ? stripped : value;
  }

  function coverUrl(aid) {
    const value = String(aid || '').trim();
    if (!/^\d+$/.test(value)) return '';
    return `https://img.wenku8.com/image/${Math.floor(Number(value) / 1000)}/${value}/${value}s.jpg`;
  }

  function queryParam(href, key) {
    try {
      return new URL(href, location.href).searchParams.get(key) || '';
    } catch (_) {
      return '';
    }
  }

  function bookLook(book) {
    const hash = hashString(`${book.aid}:${book.title}`);
    return {
      width: 24 + (hash % 13),
    };
  }

  function readAppearance() {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(APPEARANCE_KEY) || 'null');
    } catch (_) {
      /* 读取失败时使用默认外观 */
    }
    const color = saved && /^#[0-9a-f]{6}$/i.test(String(saved.color || '')) ? String(saved.color).toLowerCase() : DEFAULT_APPEARANCE.color;
    const rawHeight = saved && Number.isFinite(Number(saved.height)) ? Number(saved.height) : DEFAULT_APPEARANCE.height;
    const height = Math.max(190, Math.min(258, Math.round(rawHeight / 2) * 2));
    return { color, height };
  }

  function colorInk(hex) {
    const value = String(hex || '').replace('#', '');
    const r = parseInt(value.slice(0, 2), 16) || 0;
    const g = parseInt(value.slice(2, 4), 16) || 0;
    const b = parseInt(value.slice(4, 6), 16) || 0;
    const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    return luminance > 0.62
      ? { ink: '#111827', band: 'rgba(15, 23, 42, 0.38)' }
      : { ink: '#f8fafc', band: 'rgba(255, 255, 255, 0.46)' };
  }

  function parseBookcase() {
    const scope = document.getElementById('content') || document;
    const form = scope.querySelector('form#checkform') || document.querySelector('form#checkform');
    const table = (form || scope).querySelector('table.grid') || scope.querySelector('table.grid');
    if (!table) throw new Error('未找到书架表格');

    const groupSelect = (form || scope).querySelector('select[name="classlist"]');
    const groups = groupSelect
      ? Array.from(groupSelect.options).map((option) => ({
          value: option.value,
          label: clean(option.textContent),
          selected: option.selected,
        }))
      : [];
    const activeGroup = groupSelect ? groupSelect.value : queryParam(location.href, 'classid') || '0';
    const gridtop = clean((form || scope).querySelector('.gridtop')?.textContent);
    const totalMatch = gridtop.match(/已收藏\s*(\d+)\s*本/);
    const groupMatch = gridtop.match(/本组有\s*(\d+)\s*本/);

    const moveSelect = (form || scope).querySelector('select[name="newclassid"]');
    let moveOptions = moveSelect
      ? Array.from(moveSelect.options).map((option) => ({
          value: option.value,
          label: clean(option.textContent),
          selected: option.selected,
        }))
      : [];
    if (!moveOptions.length) {
      moveOptions = [
        { value: '-1', label: '移出书架', selected: true },
        { value: '0', label: '移到默认书架', selected: false },
        ...groups
          .filter((group) => group.value !== '0')
          .map((group) => ({ value: group.value, label: `移到${group.label}`, selected: false })),
      ];
    }

    const classSid = (form || scope).querySelector('input[name="clsssid"]')?.value || '';
    const books = [];

    for (const row of Array.from(table.querySelectorAll('tr'))) {
      const checkbox = row.querySelector('input[name="checkid[]"]');
      if (!checkbox) continue;
      const anchors = Array.from(row.querySelectorAll('a[href]'));
      const bookAnchors = anchors.filter((anchor) => /readbookcase\.php/i.test(anchor.getAttribute('href') || ''));
      const titleAnchor = bookAnchors.find(
        (anchor) => /[?&]aid=/.test(anchor.getAttribute('href') || '') && !/[?&]cid=/.test(anchor.getAttribute('href') || '')
      );
      const chapterAnchor = bookAnchors.find((anchor) => /[?&]cid=/.test(anchor.getAttribute('href') || ''));
      const authorAnchor = anchors.find((anchor) => /authorarticle\.php/i.test(anchor.getAttribute('href') || ''));
      const title = clean(titleAnchor?.textContent);
      const aid = queryParam(titleAnchor?.href || '', 'aid') || queryParam(bookAnchors[0]?.href || '', 'aid');
      if (!title || !aid) continue;

      const bid = String(checkbox.value || '');
      const cells = Array.from(row.children).filter((cell) => cell.tagName === 'TD');
      const titleHref = titleAnchor ? WK.dom.safeHref(titleAnchor.href || titleAnchor.getAttribute('href') || '', '') : '';
      const latestChapterHref = chapterAnchor ? WK.dom.safeHref(chapterAnchor.href || chapterAnchor.getAttribute('href') || '', '') : '';
      const badges = Array.from(row.querySelectorAll('.hottext'))
        .map((node) => clean(node.textContent))
        .filter(Boolean);
      const update = clean(cells[5]?.textContent || '');
      const localRead = WK.reader && typeof WK.reader.readLastRead === 'function' ? WK.reader.readLastRead(aid) : null;

      books.push({
        index: books.length,
        aid,
        bid,
        title,
        primaryTitle: primaryTitle(title),
        author: clean(authorAnchor?.textContent || cells[2]?.textContent || ''),
        authorHref: authorAnchor ? WK.dom.safeHref(authorAnchor.href || authorAnchor.getAttribute('href') || '', '') : '',
        titleHref,
        latestChapter: clean(chapterAnchor?.textContent || ''),
        latestChapterHref,
        localRead,
        readHref: (localRead && localRead.url) || latestChapterHref || titleHref,
        bookHref: WK.dom.safeHref(`/book/${encodeURIComponent(aid)}.htm`, ''),
        cover: coverUrl(aid),
        badges,
        finished: badges.some((badge) => /完结|完結/.test(badge)),
        isNew: badges.some((badge) => badge === '新'),
        update,
      });
    }

    return {
      books,
      groups,
      activeGroup,
      total: totalMatch ? Number(totalMatch[1]) : books.length,
      groupCount: groupMatch ? Number(groupMatch[1]) : books.length,
      moveOptions,
      classSid: classSid || activeGroup,
      hasForm: Boolean(form),
    };
  }

  function mount(settings) {
    const data = parseBookcase();
    const { el } = WK.dom;
    const reduceMotion = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const libraryHref = new URL('/modules/article/articlelist.php', location.origin).href;
    const groupHref = (value) => {
      const url = new URL(location.href);
      url.hash = '';
      url.searchParams.set('classid', value);
      return url.href;
    };

    let managing = false;
    let pinnedIndex = -1;
    let previewIndex = -1;
    let hideTimer = 0;
    let appearance = readAppearance();
    const manageSelection = new Set();
    const bookButtons = [];
    const coverCache = new Map();
    let snapAnimation = null;
    let room = null;
    let stage = null;
    let metaKicker = null;
    let pinClose = null;
    let appearanceWrap = null;
    let appearanceToggle = null;
    let appearancePanel = null;
    let appearanceInputs = null;
    let cover = null;
    let coverFly = null;
    let coverTilt = null;
    let coverImg = null;
    let coverFallbackTitle = null;
    let coverFallbackAuthor = null;
    let coverBackTitle = null;
    let coverSpineTitle = null;
    let metaIndex = null;
    let metaTitle = null;
    let metaAuthor = null;
    let metaBadges = null;
    let metaLatest = null;
    let readLink = null;
    let detailLink = null;
    let openLink = null;
    let cabinet = null;
    let manageToggle = null;
    let manageLabel = null;
    let manageIcon = null;
    let manageBar = null;
    let manageCount = null;
    let manageTarget = null;
    let manageApply = null;
    let manageSelectAll = null;
    let manageClear = null;

    const main = el('main', { class: 'wk-shelf-page', 'aria-labelledby': 'wk-shelf-title' });
    const head = el('header', { class: 'wk-shelf-page-head' });
    const heading = el('div', { class: 'wk-shelf-page-heading' });
    heading.append(
      el('span', { class: 'wk-kicker' }, 'My library'),
      el('h1', { class: 'wk-page-title', id: 'wk-shelf-title' }, '我的书架'),
      el('p', { class: 'wk-page-sub' }, '悬停展开预览，点击固定；再点一次翻开阅读。')
    );

    const side = el('div', { class: 'wk-shelf-page-head-side' });
    if (data.groups.length) {
      const groupsNav = el('nav', { class: 'wk-shelf-groups', 'aria-label': '书架分组' });
      for (const group of data.groups) {
        const active = String(group.value) === String(data.activeGroup);
        groupsNav.append(
          el(
            'a',
            {
              class: `wk-shelf-group${active ? ' is-active' : ''}`,
              href: groupHref(group.value),
              'aria-current': active ? 'page' : null,
            },
            group.label
          )
        );
      }
      side.append(groupsNav);
    }

    const headActions = el('div', { class: 'wk-shelf-page-head-actions' });
    const stat = el('span', { class: 'wk-shelf-stat' }, '已收藏 ', el('strong', {}, String(data.total)), ' 本');
    if (data.groupCount !== data.total) {
      stat.append(' · 本组 ', el('strong', {}, String(data.groupCount)), ' 本');
    }
    headActions.append(stat);

    if (data.books.length) {
      appearanceWrap = el('div', { class: 'wk-shelf-appearance-wrap' });
      appearanceToggle = el(
        'button',
        {
          class: 'wk-btn wk-shelf-appearance-toggle',
          type: 'button',
          'aria-expanded': 'false',
          'aria-controls': 'wk-shelf-appearance-panel',
        },
        el('span', { class: 'wk-icon', html: WK.icon('palette', 16) }),
        el('span', {}, '外观')
      );
      appearancePanel = buildAppearancePanel();
      appearanceWrap.append(appearanceToggle, appearancePanel);
      headActions.append(appearanceWrap);
    }

    if (data.hasForm && data.books.length) {
      manageIcon = el('span', { class: 'wk-icon', html: WK.icon('sliders', 16) });
      manageLabel = el('span', {}, '整理书架');
      manageToggle = el('button', {
        class: 'wk-btn wk-shelf-manage-toggle',
        type: 'button',
        'aria-pressed': 'false',
      }, manageIcon, manageLabel);
      headActions.append(manageToggle);
    }
    side.append(headActions);
    head.append(heading, side);
    main.append(head);

    if (data.hasForm && data.books.length) {
      manageBar = el('div', { class: 'wk-shelf-manage', hidden: true });
      manageCount = el('span', { class: 'wk-shelf-manage-count', 'aria-live': 'polite' }, '已选 0 本');
      manageSelectAll = el('button', { class: 'wk-text-btn', type: 'button' }, '全选');
      manageClear = el('button', { class: 'wk-text-btn', type: 'button' }, '清空');
      manageTarget = el('select', { class: 'wk-shelf-manage-target', 'aria-label': '整理操作' });
      for (const option of data.moveOptions) {
        manageTarget.append(
          el('option', { value: option.value, selected: Boolean(option.selected) }, option.label)
        );
      }
      manageApply = el('button', { class: 'wk-btn wk-btn-primary wk-shelf-manage-apply', type: 'button' }, '确认');
      manageBar.append(
        manageCount,
        manageSelectAll,
        manageClear,
        el('span', { class: 'wk-shelf-manage-spacer' }),
        el('label', { class: 'wk-shelf-manage-pick' }, el('span', {}, '操作'), manageTarget),
        manageApply
      );
      main.append(manageBar);
    }

    if (!data.books.length) {
      const room = el('section', { class: 'wk-shelf-room', 'aria-label': '空书架' });
      cabinet = el('div', { class: 'wk-shelf-cabinet wk-shelf-empty-cabinet' });
      const empty = el('div', { class: 'wk-shelf-empty' });
      empty.append(
        el('span', { class: 'wk-shelf-empty-mark', html: WK.icon('bookOpen', 34) }),
        el('h2', {}, data.total ? '这一层还空着' : '书架还是空的'),
        el('p', {}, data.total ? '去书库挑一本，或切换到别的分组看看。' : '去书库挑一本，让它住进第一格。'),
        el('a', { class: 'wk-btn wk-btn-primary', href: libraryHref }, '去书库逛逛')
      );
      cabinet.append(
        empty,
        el(
          'div',
          { class: 'wk-shelf-row' },
          el('div', { class: 'wk-shelf-row-books', 'aria-hidden': 'true' }),
          el('div', { class: 'wk-shelf-row-board', 'aria-hidden': 'true' })
        )
      );
      room.append(cabinet);
      main.append(room);
      WK.shell.mountRebuilt(main);
      return;
    }

    room = el('section', { class: 'wk-shelf-room', 'aria-label': '3D 书架' });
    cabinet = el('div', { class: 'wk-shelf-cabinet' });

    stage = el('div', { class: 'wk-shelf-stage wk-shelf-popover', role: 'dialog', 'aria-label': '书籍预览', 'aria-hidden': 'true' });
    const coverScene = el('div', { class: 'wk-shelf-cover-scene' });
    coverFly = el('div', { class: 'wk-shelf-cover-fly' });
    coverTilt = el('div', { class: 'wk-shelf-cover-tilt' });
    cover = el('div', { class: 'wk-shelf-cover wk-book3d' });
    coverImg = el('img', { class: 'wk-shelf-cover-img', alt: '', draggable: 'false', decoding: 'async' });
    const fallback = el('div', { class: 'wk-shelf-cover-fallback', 'aria-hidden': 'true' });
    coverFallbackTitle = el('span', { class: 'wk-shelf-cover-fallback-title' });
    coverFallbackAuthor = el('span', { class: 'wk-shelf-cover-fallback-author' });
    fallback.append(el('span', { class: 'wk-shelf-cover-fallback-brand' }, '纸间'), coverFallbackTitle, coverFallbackAuthor);
    const coverFront = el(
      'div',
      { class: 'wk-book3d-face wk-book3d-front', 'aria-hidden': 'true' },
      fallback,
      coverImg,
      el('span', { class: 'wk-shelf-cover-glare', 'aria-hidden': 'true' })
    );
    const coverBack = el('div', { class: 'wk-book3d-face wk-book3d-back', 'aria-hidden': 'true' });
    coverBackTitle = el('span', { class: 'wk-book3d-back-title' });
    coverBack.append(el('span', { class: 'wk-book3d-back-brand' }, '纸间'), coverBackTitle);
    const coverSpine = el('div', { class: 'wk-book3d-face wk-book3d-spine', 'aria-hidden': 'true' });
    coverSpineTitle = el('span', { class: 'wk-book3d-spine-title' });
    coverSpine.append(coverSpineTitle);
    cover.append(
      coverFront,
      coverBack,
      coverSpine,
      el('div', { class: 'wk-book3d-face wk-book3d-pages', 'aria-hidden': 'true' }),
      el('div', { class: 'wk-book3d-face wk-book3d-top', 'aria-hidden': 'true' }),
      el('div', { class: 'wk-book3d-face wk-book3d-bottom', 'aria-hidden': 'true' })
    );
    coverTilt.append(cover);
    coverFly.append(coverTilt);
    coverScene.append(coverFly);

    const meta = el('div', { class: 'wk-shelf-meta' });
    const metaTop = el('div', { class: 'wk-shelf-meta-top' });
    metaIndex = el('span', { class: 'wk-shelf-index' });
    metaKicker = el('span', { class: 'wk-kicker' }, 'Preview');
    pinClose = el('button', { class: 'wk-shelf-pin-close', type: 'button', 'aria-label': '取消固定' },
      el('span', { class: 'wk-icon', html: WK.icon('close', 14) })
    );
    metaTop.append(metaKicker, metaIndex, pinClose);
    metaTitle = el('h2', { class: 'wk-shelf-title' });
    metaAuthor = el('p', { class: 'wk-shelf-author' });
    metaBadges = el('div', { class: 'wk-shelf-badges' });
    metaLatest = el('p', { class: 'wk-shelf-latest' });
    const actions = el('div', { class: 'wk-shelf-actions' });
    readLink = el('a', { class: 'wk-btn wk-btn-primary wk-shelf-primary' });
    detailLink = el('a', { class: 'wk-btn wk-shelf-detail' }, '书籍详情');
    actions.append(readLink, detailLink);
    meta.append(metaTop, metaTitle, metaAuthor, metaBadges, metaLatest, actions);
    openLink = el('a', { class: 'wk-shelf-open', 'aria-label': '打开书籍' },
      el('span', { class: 'wk-icon', html: WK.icon('arrowUpRight', 19) })
    );
    stage.append(coverScene, meta, openLink, el('span', { class: 'wk-shelf-popover-tip', 'aria-hidden': 'true' }));

    const rows = el('div', { class: 'wk-shelf-rows' });
    for (let start = 0; start < data.books.length; start += ROW_SIZE) {
      const row = el('div', { class: 'wk-shelf-row' });
      const rowBooks = el('div', { class: 'wk-shelf-row-books' });
      data.books.slice(start, start + ROW_SIZE).forEach((book, localIndex) => {
        const index = start + localIndex;
        const look = bookLook(book);
        const button = el(
          'button',
          {
            type: 'button',
            class: 'wk-shelf-book',
            dataset: { index: String(index), bookId: book.aid, bid: book.bid },
            title: book.title,
            'aria-label': `${book.title}${book.author ? `，${book.author}` : ''}`,
          },
          el('span', { class: 'wk-shelf-check', 'aria-hidden': 'true' }),
          el('span', { class: 'wk-shelf-book-title' }, book.primaryTitle || book.title)
        );
        button.style.setProperty('--wk-spine-w', `${look.width}px`);
        bookButtons.push(button);
        rowBooks.append(button);
      });
      row.append(rowBooks, el('div', { class: 'wk-shelf-row-board', 'aria-hidden': 'true' }));
      rows.append(row);
    }

    cabinet.append(rows);
    room.append(cabinet, stage);
    main.append(room);

    function preloadCover(book) {
      if (!book || !book.cover || coverCache.has(book.cover)) return;
      const image = new Image();
      image.decoding = 'async';
      image.src = book.cover;
      coverCache.set(book.cover, image);
    }

    function resetTilt() {
      if (!coverTilt || !cover) return;
      coverTilt.style.removeProperty('--wk-tilt-x');
      coverTilt.style.removeProperty('--wk-tilt-y');
      coverTilt.style.removeProperty('--wk-tilt-z');
      cover.style.removeProperty('--wk-glare-x');
      cover.style.removeProperty('--wk-glare-y');
      coverTilt.classList.remove('is-tilting');
    }

    function applyBook(book) {
      const tone = colorInk(appearance.color);
      cover.style.setProperty('--wk-cover-bg', appearance.color);
      cover.style.setProperty('--wk-cover-ink', tone.ink);
      cover.style.setProperty('--wk-cover-band', tone.band);
      coverFallbackTitle.textContent = book.title;
      coverFallbackAuthor.textContent = book.author || '轻小说文库';
      coverBackTitle.textContent = book.title;
      coverSpineTitle.textContent = book.primaryTitle || book.title;
      cover.classList.remove('is-loaded');
      cover.classList.add('is-fallback');
      coverImg.alt = `《${book.title}》封面`;
      if (book.cover) {
        if (coverImg.getAttribute('src') !== book.cover) coverImg.src = book.cover;
        if (coverImg.complete && coverImg.naturalWidth > 0) {
          cover.classList.add('is-loaded');
          cover.classList.remove('is-fallback');
        }
      } else {
        coverImg.removeAttribute('src');
      }

      metaTitle.textContent = book.title;
      metaTitle.title = book.title;
      metaAuthor.replaceChildren(
        '作者 · ',
        book.authorHref
          ? el('a', { href: book.authorHref, title: book.author || '未知作者' }, book.author || '未知作者')
          : book.author || '未知作者'
      );
      metaBadges.replaceChildren();
      metaBadges.append(el('span', { class: `wk-shelf-badge ${book.finished ? 'is-finished' : 'is-ongoing'}` }, book.finished ? '已完结' : '连载中'));
      if (book.isNew) metaBadges.append(el('span', { class: 'wk-shelf-badge is-new' }, '新'));
      if (book.update) metaBadges.append(el('span', { class: 'wk-shelf-badge is-update' }, `更新 ${book.update}`));

      if (book.latestChapter || book.latestChapterHref) {
        metaLatest.replaceChildren(
          '最新章节 · ',
          el('a', { href: book.latestChapterHref || book.readHref || book.bookHref }, book.latestChapter || '查看章节')
        );
      } else {
        metaLatest.replaceChildren('暂无最新章节');
      }

      const hasLocalRead = Boolean(book.localRead && book.localRead.url);
      const primaryHref = (hasLocalRead ? book.localRead.url : '') || book.latestChapterHref || book.readHref || book.bookHref;
      readLink.href = primaryHref;
      if (hasLocalRead) {
        readLink.title = `上次读到：${book.localRead.chapterTitle || '继续阅读'}${book.localRead.percent ? ` · ${book.localRead.percent}%` : ''}`;
      }
      readLink.replaceChildren(
        el('span', { class: 'wk-icon', html: WK.icon('bookOpen', 17) }),
        hasLocalRead || book.latestChapterHref ? '继续阅读' : '查看书籍'
      );
      detailLink.href = book.bookHref;
      openLink.href = primaryHref;
      openLink.setAttribute('aria-label', `打开《${book.title}》`);
      openLink.title = hasLocalRead ? `继续阅读 · ${book.localRead.chapterTitle || '上次位置'}` : book.latestChapterHref ? '继续阅读' : '查看书籍';
      metaIndex.textContent = `${String(book.index + 1).padStart(2, '0')} / ${String(data.books.length).padStart(2, '0')}`;
    }

    function buildAppearancePanel() {
      const panel = el('div', { class: 'wk-shelf-appearance', id: 'wk-shelf-appearance-panel', hidden: true });
      const colorInput = el('input', { type: 'color', class: 'wk-shelf-color-input', value: appearance.color, 'aria-label': '书脊统一颜色' });
      const heightInput = el('input', {
        type: 'range',
        class: 'wk-shelf-height-input',
        min: '190',
        max: '258',
        step: '2',
        value: String(appearance.height),
        'aria-label': '书脊统一高度',
      });
      const colorValue = el('span', { class: 'wk-shelf-appearance-value' }, appearance.color.toUpperCase());
      const heightValue = el('span', { class: 'wk-shelf-appearance-value' }, `${appearance.height}px`);
      appearanceInputs = { color: colorInput, height: heightInput, colorValue, heightValue };
      const reset = el('button', { class: 'wk-text-btn wk-shelf-appearance-reset', type: 'button' }, '恢复默认');
      panel.append(
        el('div', { class: 'wk-shelf-appearance-title' }, '书架外观', el('span', {}, '统一书脊')),
        el('label', { class: 'wk-shelf-appearance-row' }, el('span', { class: 'wk-shelf-appearance-label' }, '书脊颜色'), colorInput, colorValue),
        el('label', { class: 'wk-shelf-appearance-row' }, el('span', { class: 'wk-shelf-appearance-label' }, '书脊高度'), heightInput, heightValue),
        el('p', { class: 'wk-shelf-appearance-hint' }, '所有书脊使用同一颜色与高度；可随时改回默认。'),
        reset
      );
      colorInput.addEventListener('input', () => setAppearance({ color: colorInput.value }));
      heightInput.addEventListener('input', () => setAppearance({ height: Number(heightInput.value) }));
      reset.addEventListener('click', () => {
        setAppearance({ ...DEFAULT_APPEARANCE });
        if (appearanceInputs) {
          appearanceInputs.color.value = DEFAULT_APPEARANCE.color;
          appearanceInputs.height.value = String(DEFAULT_APPEARANCE.height);
        }
      });
      return panel;
    }

    function setAppearance(patch) {
      appearance = { ...appearance, ...patch };
      try {
        localStorage.setItem(APPEARANCE_KEY, JSON.stringify(appearance));
      } catch (_) {
        /* ignore */
      }
      applyAppearance();
      if (appearanceInputs) {
        appearanceInputs.color.value = appearance.color;
        appearanceInputs.height.value = String(appearance.height);
        appearanceInputs.colorValue.textContent = appearance.color.toUpperCase();
        appearanceInputs.heightValue.textContent = `${appearance.height}px`;
      }
    }

    function applyAppearance() {
      if (!room) return;
      const tone = colorInk(appearance.color);
      room.style.setProperty('--wk-shelf-book-bg', appearance.color);
      room.style.setProperty('--wk-shelf-book-ink', tone.ink);
      room.style.setProperty('--wk-shelf-book-band', tone.band);
      room.style.setProperty('--wk-shelf-book-h', `${appearance.height}px`);
      if (previewIndex >= 0) {
        const book = data.books[previewIndex];
        if (book) applyBook(book);
      }
    }

    function closeAppearance() {
      if (!appearancePanel || appearancePanel.hidden) return;
      appearancePanel.hidden = true;
      if (appearanceToggle) {
        appearanceToggle.setAttribute('aria-expanded', 'false');
        appearanceToggle.classList.remove('is-active');
      }
    }

    function syncBookStates() {
      const active = pinnedIndex >= 0 ? pinnedIndex : previewIndex;
      bookButtons.forEach((button, index) => {
        const selected = index === active;
        const checked = manageSelection.has(data.books[index].bid);
        button.classList.toggle('is-selected', selected);
        button.classList.toggle('is-checked', checked);
        button.tabIndex = index === (active >= 0 ? active : 0) ? 0 : -1;
        if (managing) {
          button.setAttribute('role', 'checkbox');
          button.setAttribute('aria-checked', checked ? 'true' : 'false');
          button.removeAttribute('aria-pressed');
        } else {
          button.removeAttribute('role');
          button.removeAttribute('aria-checked');
          button.setAttribute('aria-pressed', selected ? 'true' : 'false');
        }
      });
    }

    function positionPopover(index = previewIndex) {
      if (!stage || !room) return;
      const button = bookButtons[index];
      if (!button) return;
      const roomRect = room.getBoundingClientRect();
      const buttonRect = button.getBoundingClientRect();
      const width = stage.offsetWidth;
      const height = stage.offsetHeight;
      if (!width || !height) return;
      const gap = 16;
      const edge = 12;
      const centerAbs = buttonRect.left + buttonRect.width / 2;
      const leftAbs = Math.min(Math.max(edge, centerAbs - width / 2), Math.max(edge, window.innerWidth - width - edge));
      const left = leftAbs - roomRect.left;
      let top = buttonRect.top - roomRect.top - height - gap;
      let below = false;
      if (top < 8) {
        below = true;
        top = buttonRect.bottom - roomRect.top + gap;
      }
      stage.style.left = `${Math.round(left)}px`;
      stage.style.top = `${Math.round(top)}px`;
      stage.classList.toggle('is-below', below);
      const tipX = Math.max(22, Math.min(width - 22, centerAbs - leftAbs));
      stage.style.setProperty('--wk-pop-tip-x', `${Math.round(tipX)}px`);
    }

    function animateSnap() {
      if (reduceMotion || !coverFly) return;
      if (snapAnimation) {
        try {
          snapAnimation.cancel();
        } catch (_) {
          /* ignore */
        }
        snapAnimation = null;
      }
      const animation = coverFly.animate(
        [
          {
            transform: 'translate3d(0, 22px, -60px) rotateY(78deg) rotateX(6deg) scale(0.9)',
            opacity: 0.34,
            offset: 0,
            easing: 'cubic-bezier(0.25, 0.7, 0.25, 1)',
          },
          {
            transform: 'translate3d(0, -8px, 40px) rotateY(-16deg) rotateX(-5deg) scale(1.055)',
            opacity: 1,
            offset: 0.58,
            easing: 'cubic-bezier(0.2, 0.8, 0.25, 1)',
          },
          {
            transform: 'translate3d(0, 0, 12px) rotateY(6deg) rotateX(0deg) scale(1.02)',
            opacity: 1,
            offset: 0.8,
            easing: 'cubic-bezier(0.2, 0.8, 0.25, 1)',
          },
          {
            transform: 'translate3d(0, 0, 0) rotateY(0deg) rotateX(0deg) scale(1)',
            opacity: 1,
            offset: 1,
          },
        ],
        { duration: 880, easing: 'linear' }
      );
      snapAnimation = animation;
      animation.addEventListener('finish', () => {
        if (snapAnimation !== animation) return;
        snapAnimation = null;
        try {
          animation.cancel();
        } catch (_) {
          /* ignore */
        }
      });
    }

    function showPreview(index, options = {}) {
      if (managing || index < 0 || index >= data.books.length || !stage) return;
      const changed = previewIndex !== index;
      clearTimeout(hideTimer);
      if (options.pin) pinnedIndex = index;
      previewIndex = index;
      applyBook(data.books[index]);
      stage.classList.add('is-visible');
      stage.classList.toggle('is-pinned', pinnedIndex === index);
      stage.setAttribute('aria-hidden', 'false');
      if (metaKicker) metaKicker.textContent = pinnedIndex === index ? 'Pinned' : 'Preview';
      syncBookStates();
      positionPopover(index);
      requestAnimationFrame(() => positionPopover(index));
      if (changed && options.animate !== false) animateSnap();
    }

    function hidePreview() {
      if (pinnedIndex >= 0 || !stage) return;
      clearTimeout(hideTimer);
      previewIndex = -1;
      stage.classList.remove('is-visible', 'is-pinned');
      stage.setAttribute('aria-hidden', 'true');
      syncBookStates();
    }

    function clearPin() {
      clearTimeout(hideTimer);
      pinnedIndex = -1;
      previewIndex = -1;
      if (stage) {
        stage.classList.remove('is-visible', 'is-pinned', 'is-below');
        stage.setAttribute('aria-hidden', 'true');
      }
      if (metaKicker) metaKicker.textContent = 'Preview';
      syncBookStates();
    }

    function scheduleHide() {
      if (pinnedIndex >= 0) return;
      clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => hidePreview(), 200);
    }

    function pinBook(index) {
      if (index < 0 || index >= data.books.length) return;
      showPreview(index, { pin: true, animate: previewIndex !== index });
    }

    function focusBook(index) {
      const button = bookButtons[index];
      if (!button) return;
      button.focus({ preventScroll: true });
      button.scrollIntoView({ block: 'nearest', inline: 'center' });
      if (pinnedIndex < 0) showPreview(index);
    }

    function updateManageBar() {
      if (!manageBar) return;
      manageCount.textContent = `已选 ${manageSelection.size} 本`;
      if (manageApply) manageApply.disabled = manageSelection.size === 0;
    }

    function setManaging(next) {
      if (!manageBar || !cabinet) return;
      managing = Boolean(next);
      if (managing) {
        clearPin();
        closeAppearance();
      }
      if (!managing) manageSelection.clear();
      cabinet.classList.toggle('is-managing', managing);
      manageBar.hidden = !managing;
      if (manageToggle) {
        manageToggle.setAttribute('aria-pressed', managing ? 'true' : 'false');
        manageToggle.classList.toggle('is-active', managing);
      }
      if (manageLabel) manageLabel.textContent = managing ? '完成' : '整理书架';
      if (manageIcon) manageIcon.innerHTML = WK.icon(managing ? 'check' : 'sliders', 16);
      syncBookStates();
      updateManageBar();
    }

    function toggleManage(index) {
      const book = data.books[index];
      if (!book) return;
      if (manageSelection.has(book.bid)) manageSelection.delete(book.bid);
      else manageSelection.add(book.bid);
      syncBookStates();
      updateManageBar();
    }

    function applyManage() {
      if (!manageSelection.size || !manageTarget) return;
      const target = manageTarget.value;
      if (target === '-1' && !window.confirm(`确实要将选中的 ${manageSelection.size} 本书移出书架么？`)) return;
      const form = document.createElement('form');
      form.method = 'post';
      form.action = location.href;
      form.style.display = 'none';
      const add = (name, value) => {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = name;
        input.value = value;
        form.append(input);
      };
      add('newclassid', target);
      add('clsssid', data.classSid || data.activeGroup);
      add('classlist', data.activeGroup);
      add('btnsubmit', ' 确认 ');
      for (const bid of manageSelection) add('checkid[]', bid);
      document.body.append(form);
      form.submit();
    }

    function openBook(book) {
      const href = book.readHref || book.bookHref;
      if (href) location.assign(href);
    }

    function handleBookKeydown(event, index) {
      if (managing) return;
      let next = null;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = index + 1;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = index - 1;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = data.books.length - 1;
      if (next === null) return;
      event.preventDefault();
      next = Math.max(0, Math.min(data.books.length - 1, next));
      focusBook(next);
    }

    coverImg.addEventListener('load', () => {
      if (!coverImg.getAttribute('src')) return;
      cover.classList.add('is-loaded');
      cover.classList.remove('is-fallback');
    });
    coverImg.addEventListener('error', () => {
      cover.classList.remove('is-loaded');
      cover.classList.add('is-fallback');
    });

    coverTilt.addEventListener('pointermove', (event) => {
      if (reduceMotion || event.pointerType === 'touch') return;
      const rect = coverTilt.getBoundingClientRect();
      const px = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width)));
      const py = Math.max(0, Math.min(1, (event.clientY - rect.top) / Math.max(1, rect.height)));
      coverTilt.style.setProperty('--wk-tilt-y', `${(px - 0.5) * 20}deg`);
      coverTilt.style.setProperty('--wk-tilt-x', `${(0.5 - py) * 13}deg`);
      coverTilt.style.setProperty('--wk-tilt-z', '10px');
      cover.style.setProperty('--wk-glare-x', `${px * 100}%`);
      cover.style.setProperty('--wk-glare-y', `${py * 100}%`);
      coverTilt.classList.add('is-tilting');
    });
    coverTilt.addEventListener('pointerleave', resetTilt);

    stage.addEventListener('pointerenter', () => clearTimeout(hideTimer));
    stage.addEventListener('pointerleave', () => {
      resetTilt();
      if (pinnedIndex < 0) scheduleHide();
    });
    pinClose.addEventListener('click', clearPin);

    if (appearanceToggle) {
      appearanceToggle.addEventListener('click', () => {
        const open = appearancePanel.hidden;
        appearancePanel.hidden = !open;
        appearanceToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        appearanceToggle.classList.toggle('is-active', open);
      });
    }

    if (manageToggle) {
      manageToggle.addEventListener('click', () => setManaging(!managing));
    }
    if (manageSelectAll) {
      manageSelectAll.addEventListener('click', () => {
        data.books.forEach((book) => manageSelection.add(book.bid));
        syncBookStates();
        updateManageBar();
      });
    }
    if (manageClear) {
      manageClear.addEventListener('click', () => {
        manageSelection.clear();
        syncBookStates();
        updateManageBar();
      });
    }
    if (manageApply) manageApply.addEventListener('click', applyManage);

    bookButtons.forEach((button, index) => {
      button.addEventListener('pointerenter', (event) => {
        if (managing || event.pointerType !== 'mouse') return;
        clearTimeout(hideTimer);
        preloadCover(data.books[index]);
        if (pinnedIndex >= 0) return;
        showPreview(index);
      });
      button.addEventListener('pointermove', (event) => {
        if (managing || event.pointerType !== 'mouse') return;
        const rect = button.getBoundingClientRect();
        const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width)));
        const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / Math.max(1, rect.height)));
        button.style.setProperty('--wk-spine-ry', `${(x - 0.5) * 12}deg`);
        button.style.setProperty('--wk-spine-rx', `${(0.5 - y) * 5}deg`);
      });
      button.addEventListener('pointerleave', (event) => {
        button.style.removeProperty('--wk-spine-ry');
        button.style.removeProperty('--wk-spine-rx');
        if (event.pointerType && event.pointerType !== 'mouse') return;
        if (pinnedIndex >= 0) return;
        scheduleHide();
      });
      button.addEventListener('focus', () => {
        if (managing || pinnedIndex >= 0) return;
        showPreview(index);
      });
      button.addEventListener('click', () => {
        if (managing) {
          toggleManage(index);
          return;
        }
        if (pinnedIndex === index) {
          openBook(data.books[index]);
          return;
        }
        pinBook(index);
      });
      button.addEventListener('keydown', (event) => handleBookKeydown(event, index));
    });

    room.addEventListener('pointerdown', (event) => {
      if (pinnedIndex < 0) return;
      if (event.target.closest('.wk-shelf-book, .wk-shelf-popover')) return;
      clearPin();
    });

    document.addEventListener('pointerdown', (event) => {
      if (!appearancePanel || appearancePanel.hidden) return;
      if (appearanceWrap && appearanceWrap.contains(event.target)) return;
      closeAppearance();
    });

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (appearancePanel && !appearancePanel.hidden) {
        closeAppearance();
        return;
      }
      if (pinnedIndex >= 0 || previewIndex >= 0) {
        clearPin();
      }
    });

    applyAppearance();
    syncBookStates();
    data.books.slice(0, 48).forEach(preloadCover);
    WK.shell.mountRebuilt(main);
  }

  WK.bookcase = { isBookcasePath, mount, _parse: parseBookcase };
})();
