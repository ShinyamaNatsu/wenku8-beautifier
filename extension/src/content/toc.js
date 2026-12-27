/* 纸间 · 小说目录页重写 */
(() => {
  'use strict';
  const WK = (window.WK = window.WK || {});

  function getTocInfo(pathname = location.pathname) {
    const match = pathname.match(/^\/novel\/(\d+)\/(\d+)\/index\.htm$/i);
    if (!match) return null;
    return { categoryId: match[1], bookId: match[2] };
  }

  function isTocPath() {
    return Boolean(getTocInfo());
  }

  function parseToc() {
    const info = getTocInfo();
    if (!info) throw new Error('不是目录页');
    const text = (node) => (node ? node.textContent.replace(/\s+/g, ' ').trim() : '');

    const titleEl = document.getElementById('title');
    const title = text(titleEl);
    if (!title) throw new Error('无法读取书名');

    const infoText = text(document.getElementById('info')).replace(/^作者\s*[:：]\s*/, '');
    const bookAnchor = document.querySelector('#linkleft a[href*="/book/"]');
    const bookHref = bookAnchor
      ? WK.dom.safeHref(bookAnchor.getAttribute('href'), '')
      : new URL(`/book/${info.bookId}.htm`, location.origin).href;

    const table = document.querySelector('table.css');
    if (!table) throw new Error('未找到目录表格');
    const volumes = [];
    for (const tr of Array.from(table.querySelectorAll('tr'))) {
      const volumeCell = tr.querySelector('td.vcss');
      if (volumeCell) {
        volumes.push({ title: text(volumeCell) || '正文', chapters: [] });
        continue;
      }
      const anchors = Array.from(tr.querySelectorAll('td.ccss a'));
      if (!anchors.length) continue;
      if (!volumes.length) volumes.push({ title: '正文', chapters: [] });
      const target = volumes[volumes.length - 1];
      for (const a of anchors) {
        const href = WK.dom.safeHref(a.getAttribute('href'), '');
        const label = text(a);
        if (href && label) target.chapters.push({ href, label });
      }
    }
    const cleanVolumes = volumes.filter((volume) => volume.chapters.length);
    if (!cleanVolumes.length) throw new Error('目录中没有章节');
    let chapterCount = 0;
    cleanVolumes.forEach((volume) => {
      chapterCount += volume.chapters.length;
    });

    const lastRead = WK.reader.readLastRead(info.bookId);
    const progressMap = WK.reader.readBookProgress ? WK.reader.readBookProgress(info.bookId) : {};
    const lastReadPath = lastRead ? new URL(lastRead.url).pathname : '';
    for (const volume of cleanVolumes) {
      for (const chapter of volume.chapters) {
        let chapterId = '';
        try {
          const pathInfo = WK.reader.getPathInfo(new URL(chapter.href).pathname);
          chapterId = pathInfo ? pathInfo.chapterId : '';
        } catch (_) {
          chapterId = '';
        }
        chapter.id = chapterId;
        chapter.current = Boolean(lastReadPath) && new URL(chapter.href).pathname === lastReadPath;
        const progress = chapterId ? progressMap[chapterId] : null;
        chapter.progress =
          progress && typeof progress === 'object'
            ? {
                percent: Math.min(100, Math.max(0, Math.round(Number(progress.percent) || 0))),
                ratio: Math.min(1, Math.max(0, Number(progress.ratio) || 0)),
                at: Number(progress.at) || 0,
              }
            : null;
      }
    }

    return {
      ...info,
      title,
      author: infoText,
      bookHref,
      cover: `https://img.wenku8.com/image/${info.categoryId}/${info.bookId}/${info.bookId}s.jpg`,
      volumes: cleanVolumes,
      chapterCount,
      volumeCount: cleanVolumes.length,
      lastRead,
      firstChapter: cleanVolumes[0].chapters[0],
      addBookcase: new URL(`/modules/article/addbookcase.php?bid=${info.bookId}`, location.origin).href,
      vote: new URL(`/modules/article/uservote.php?id=${info.bookId}`, location.origin).href,
    };
  }

  function mount(settings) {
    const data = parseToc();
    const { el } = WK.dom;
    const main = el('main', { class: 'wk-toc-page' });
    const layout = el('div', { class: 'wk-toc-layout' });

    // ---------- 侧栏 ----------
    const aside = el('aside', { class: 'wk-toc-aside' });
    const card = el('div', { class: 'wk-toc-card' });
    const coverBox = el('div', { class: `wk-toc-cover${data.cover ? '' : ' is-missing'}` });
    coverBox.append(el('div', { class: 'wk-cover-fallback', 'aria-hidden': 'true' }, el('span', {}, data.title.slice(0, 1))));
    const coverImg = el('img', { src: data.cover, alt: `《${data.title}》封面`, loading: 'eager', decoding: 'async' });
    coverImg.addEventListener('error', () => coverBox.classList.add('is-missing'));
    coverImg.addEventListener('load', () => coverBox.classList.remove('is-missing'));
    coverBox.append(coverImg);

    const intro = el('div', { class: 'wk-toc-intro' });
    intro.append(el('span', { class: 'wk-kicker' }, 'Contents'));
    intro.append(el('h1', { class: 'wk-toc-title' }, data.title));
    if (data.author) intro.append(el('p', { class: 'wk-toc-author' }, '作者 ', el('span', {}, data.author)));
    intro.append(
      el('div', { class: 'wk-toc-stats' },
        el('span', {}, `${data.volumeCount} 卷`),
        el('span', { class: 'wk-dot', 'aria-hidden': 'true' }, '·'),
        el('span', {}, `${data.chapterCount} 章`)
      )
    );
    card.append(coverBox, intro);
    aside.append(card);

    const continueHref = (data.lastRead && data.lastRead.url) || (data.firstChapter && data.firstChapter.href) || '';
    if (continueHref) {
      aside.append(
        el('a', { class: 'wk-btn wk-btn-primary wk-toc-continue', href: continueHref },
          el('span', { class: 'wk-icon', html: WK.icon('bookOpen', 18) }),
          el('span', {}, data.lastRead ? '继续阅读' : '开始阅读')
        )
      );
    }
    if (data.lastRead && data.lastRead.chapterTitle) {
      const lastPercent = data.lastRead.percent > 0 ? Math.min(100, data.lastRead.percent) : 0;
      const lastCard = el('a', { class: 'wk-toc-lastread', href: data.lastRead.url, title: data.lastRead.chapterTitle },
        el('span', { class: 'wk-icon', html: WK.icon('bookmark', 16) }),
        el('span', { class: 'wk-toc-lastread-label' }, lastPercent ? `上次读到 · ${lastPercent}%` : '上次读到'),
        el('span', { class: 'wk-toc-lastread-title' }, data.lastRead.chapterTitle)
      );
      if (lastPercent > 0) {
        lastCard.append(
          el('span', { class: 'wk-toc-lastread-progress', 'aria-hidden': 'true' },
            el('span', { style: { width: `${lastPercent}%` } })
          )
        );
      }
      aside.append(lastCard);
    }
    const sideLinks = el('div', { class: 'wk-toc-sidelinks' });
    sideLinks.append(el('a', { href: data.bookHref }, '返回书页'));
    sideLinks.append(WK.dom.externalAnchor(data.addBookcase, '加入书架', 'wk-toc-side-link'));
    sideLinks.append(WK.dom.externalAnchor(data.vote, '推荐本书', 'wk-toc-side-link'));
    aside.append(sideLinks);

    // ---------- 目录主体 ----------
    const section = el('section', { class: 'wk-toc-main' });
    const toolbar = el('div', { class: 'wk-toc-toolbar' });
    const heading = el('div', { class: 'wk-toc-heading' },
      el('span', { class: 'wk-kicker' }, 'Chapters'),
      el('h2', { class: 'wk-section-title' }, '小说目录')
    );
    const tools = el('div', { class: 'wk-toc-tools' });
    const searchBox = el('label', { class: 'wk-toc-search' },
      el('span', { class: 'wk-icon', html: WK.icon('search', 17) }),
      el('input', {
        type: 'search',
        placeholder: '搜索章节…',
        autocomplete: 'off',
        spellcheck: 'false',
        'aria-label': '搜索章节',
      })
    );
    const searchInput = searchBox.querySelector('input');
    const expandBtn = el('button', { class: 'wk-tool-btn', type: 'button', title: '全部展开', 'aria-label': '全部展开' }, el('span', { class: 'wk-icon', html: WK.icon('expand', 17) }));
    const collapseBtn = el('button', { class: 'wk-tool-btn', type: 'button', title: '全部收起', 'aria-label': '全部收起' }, el('span', { class: 'wk-icon', html: WK.icon('collapse', 17) }));
    tools.append(searchBox, expandBtn, collapseBtn);
    toolbar.append(heading, tools);
    section.append(toolbar);

    const emptyNotice = el('p', { class: 'wk-toc-empty', hidden: true }, '没有找到匹配的章节。');
    section.append(emptyNotice);

    const volumeList = el('div', { class: 'wk-volumes' });
    const volumeEls = [];
    data.volumes.forEach((volume, volumeIndex) => {
      const hasCurrent = volume.chapters.some((chapter) => chapter.current);
      const shouldOpen = volumeIndex === 0 || hasCurrent;
      const details = el('details', { class: 'wk-volume', open: shouldOpen });
      details.dataset.initialOpen = shouldOpen ? '1' : '0';
      const summary = el('summary', { class: 'wk-volume-head' });
      summary.append(
        el('span', { class: 'wk-volume-num' }, String(volumeIndex + 1).padStart(2, '0')),
        el('span', { class: 'wk-volume-node', 'aria-hidden': 'true' }),
        el('span', { class: 'wk-volume-main' },
          el('span', { class: 'wk-volume-title' }, volume.title),
          el('span', { class: 'wk-volume-count' }, `${volume.chapters.length} 章`)
        ),
        el('span', { class: 'wk-volume-chevron', html: WK.icon('chevronDown', 18) })
      );
      details.append(summary);

      const list = el('ol', { class: 'wk-chapter-list' });
      volume.chapters.forEach((chapter, chapterIndex) => {
        const item = el('li', { class: 'wk-chapter-item' });
        item.dataset.title = chapter.label.toLowerCase();
        const link = el('a', { class: `wk-chapter-link${chapter.current ? ' is-current' : ''}`, href: chapter.href });
        if (chapter.current) link.setAttribute('aria-current', 'location');
        link.append(
          el('span', { class: 'wk-chapter-index' }, String(chapterIndex + 1).padStart(2, '0')),
          el('span', { class: 'wk-chapter-title' }, chapter.label)
        );
        const chapterPercent = chapter.progress && chapter.progress.percent > 0 ? chapter.progress.percent : 0;
        if (chapterPercent) {
          link.classList.add('has-progress');
          link.append(
            el('span', { class: 'wk-chapter-progress-pct', title: `本地已读 ${chapterPercent}%` }, `${chapterPercent}%`)
          );
        }
        if (chapter.current) link.append(el('span', { class: 'wk-chapter-badge' }, '上次读到'));
        link.append(el('span', { class: 'wk-chapter-arrow', html: WK.icon('chevronRight', 16) }));
        item.append(link);
        list.append(item);
      });
      details.append(list);
      volumeList.append(details);
      volumeEls.push({ details, volume, itemEls: Array.from(list.children) });
    });
    section.append(volumeList);
    layout.append(aside, section);
    main.append(layout);

    // ---------- 交互 ----------
    let filterTimer = 0;
    function applyFilter() {
      const query = searchInput.value.trim().toLowerCase();
      let visibleTotal = 0;
      for (const entry of volumeEls) {
        const volumeMatches = Boolean(query) && entry.volume.title.toLowerCase().includes(query);
        let visibleInVolume = 0;
        entry.itemEls.forEach((item, index) => {
          const matched = !query || volumeMatches || (item.dataset.title || '').includes(query);
          item.hidden = !matched;
          if (matched) visibleInVolume += 1;
        });
        visibleTotal += visibleInVolume;
        entry.details.hidden = visibleInVolume === 0;
        if (query) entry.details.open = visibleInVolume > 0;
        else entry.details.open = entry.details.dataset.initialOpen === '1';
      }
      emptyNotice.hidden = !query || visibleTotal > 0;
    }
    searchInput.addEventListener('input', () => {
      window.clearTimeout(filterTimer);
      filterTimer = window.setTimeout(applyFilter, 60);
    });
    searchInput.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && searchInput.value) {
        event.preventDefault();
        searchInput.value = '';
        applyFilter();
      }
    });
    expandBtn.addEventListener('click', () => {
      volumeEls.forEach((entry) => {
        if (!entry.details.hidden) entry.details.open = true;
      });
    });
    collapseBtn.addEventListener('click', () => {
      volumeEls.forEach((entry) => {
        entry.details.open = false;
      });
    });
    volumeEls.forEach((entry) => {
      entry.details.addEventListener('toggle', () => {
        if (!searchInput.value.trim()) entry.details.dataset.initialOpen = entry.details.open ? '1' : '0';
      });
    });

    WK.shell.mountRebuilt(main);
    applyFilter();
  }

  WK.toc = { isTocPath, getTocInfo, mount, _parse: parseToc };
})();
