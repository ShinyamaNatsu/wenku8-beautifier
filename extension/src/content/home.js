/* 纸间 · 首页重写 */
(() => {
  'use strict';
  const WK = (window.WK = window.WK || {});

  function clean(value) {
    return String(value || '').replace(/\s+/g, ' ').trim();
  }
  const firstChar = (title) => Array.from(clean(title))[0] || '书';

  function isHomePath() {
    const path = location.pathname;
    return (path === '/' || /^\/index\.php$/i.test(path)) && !document.querySelector('.wk-auth');
  }

  function parseCoverBooks(blockContent) {
    const books = [];
    const seen = new Set();
    for (const a of Array.from(blockContent.querySelectorAll('a[href*="/book/"]'))) {
      const img = a.querySelector('img');
      if (!img) continue;
      const href = WK.dom.safeHref(a.getAttribute('href'), '');
      const match = href.match(/\/book\/(\d+)\.htm/i);
      if (!match || seen.has(match[1])) continue;
      seen.add(match[1]);
      const title = clean(a.getAttribute('tiptitle') || a.getAttribute('title') || img.getAttribute('alt') || a.textContent) || '未命名作品';
      const cover = WK.dom.upgrade(img.getAttribute('src') || '');
      if (!href || !cover) continue;
      books.push({ id: match[1], href, title, cover });
    }
    return books;
  }

  function parseHome() {
    const blocks = Array.from(document.querySelectorAll('.block')).map((block) => ({
      el: block,
      title: clean(block.querySelector('.blocktitle')?.textContent),
      titleEl: block.querySelector('.blocktitle'),
      content: block.querySelector('.blockcontent'),
    }));
    const find = (pattern) => blocks.find((block) => pattern.test(block.title) && block.content) || null;

    const user = WK.shell.getUserState();
    const userBlock = find(/用户登录/);
    let avatar = '';
    let shelfName = '';
    if (userBlock) {
      const img = userBlock.content.querySelector('img.avatars, img[src*="avatar.wenku8.com"]');
      if (img) avatar = WK.dom.upgrade(img.getAttribute('src') || '');
      const nameEl = userBlock.content.querySelector('.ulrow strong') || userBlock.content.querySelector('strong');
      if (nameEl) shelfName = clean(nameEl.textContent);
    }
    const displayName = user.name || shelfName || '读者';

    const bulletinBlock = find(/轻小说文库公告/);
    const bulletin = [];
    if (bulletinBlock) {
      for (const line of WK.dom.htmlToLines(bulletinBlock.content.innerHTML)) {
        const match = line.match(/^<([^>]+)>\s*(.*)$/);
        bulletin.push(match ? { date: match[1].trim(), text: match[2].trim() } : { date: '', text: line });
      }
    }

    const awardsBlock = find(/这本轻小说真厉害/);
    const shelves = [];
    if (awardsBlock) {
      const more = awardsBlock.titleEl?.querySelector('a[href]');
      shelves.push({
        key: 'featured',
        title: clean(awardsBlock.title).replace(/[（(][^()（）]*[)）]\s*$/, '').trim() || '这本轻小说真厉害！',
        moreHref: more ? WK.dom.safeHref(more.getAttribute('href'), '') : '',
        books: parseCoverBooks(awardsBlock.content),
      });
    }
    for (const [pattern, key, fallbackTitle] of [
      [/^新书风云榜/, 'new', '新书风云榜'],
      [/本周会员推荐榜/, 'picks', '本周会员推荐榜'],
    ]) {
      const block = find(pattern);
      if (!block) continue;
      const more = block.titleEl?.querySelector('a[href]');
      shelves.push({
        key,
        title: clean(block.title).replace(/[（(][^()（）]*[)）]\s*$/, '').trim() || fallbackTitle,
        moreHref: more ? WK.dom.safeHref(more.getAttribute('href'), '') : '',
        books: parseCoverBooks(block.content),
      });
    }

    let updates = [];
    const updatesBlock = find(/最近更新轻小说/);
    let updatesMore = '';
    if (updatesBlock) {
      const lis = Array.from(updatesBlock.content.querySelectorAll('li.lm, li.tr'));
      const rightText = (li) => {
        const match = clean(li.textContent).match(/^(.*?)\s*\((\d{1,2}-\d{1,2})\)\s*$/);
        return match ? { author: match[1].trim(), date: match[2] } : { author: clean(li.textContent), date: '' };
      };
      for (let i = 0; i < lis.length; i += 1) {
        const li = lis[i];
        if (!li.classList.contains('lm')) continue;
        const anchors = Array.from(li.querySelectorAll('a[href]'));
        const bookAnchor = anchors.find((a) => /\/book\/\d+\.htm/i.test(a.getAttribute('href') || ''));
        if (!bookAnchor) continue;
        let chapterAnchor = null;
        for (let j = i + 1; j < lis.length; j += 1) {
          if (lis[j].classList.contains('tr')) {
            chapterAnchor = { author: rightText(lis[j]) };
            break;
          }
          if (lis[j].classList.contains('lm')) break;
        }
        const chapterLink = anchors.find((a) => a !== bookAnchor && /\/novel\/\d+\/\d+\/\d+\.htm/i.test(a.getAttribute('href') || ''));
        const categoryMatch = clean(li.textContent).match(/^\s*\[([^\]]+)\]/);
        updates.push({
          category: categoryMatch ? categoryMatch[1].trim() : '',
          bookTitle: clean(bookAnchor.textContent),
          bookHref: WK.dom.safeHref(bookAnchor.getAttribute('href'), ''),
          chapterTitle: chapterLink ? clean(chapterLink.textContent) : '',
          chapterHref: chapterLink ? WK.dom.safeHref(chapterLink.getAttribute('href'), '') : '',
          author: chapterAnchor?.author?.author || '',
          date: chapterAnchor?.author?.date || '',
        });
      }
      const more = updatesBlock.el.querySelector('.more a[href]');
      if (more) updatesMore = WK.dom.safeHref(more.getAttribute('href'), '');
    }

    let bookshelf = [];
    const shelfBlock = find(/我的书架/);
    let bookshelfMore = new URL('/modules/article/bookcase.php', location.origin).href;
    if (shelfBlock) {
      const more = shelfBlock.el.querySelector('.more a[href]');
      if (more) bookshelfMore = WK.dom.safeHref(more.getAttribute('href'), bookshelfMore);
      for (const tr of Array.from(shelfBlock.content.querySelectorAll('tr'))) {
        const cells = Array.from(tr.children);
        if (!cells.length) continue;
        const first = cells[0].querySelector('a[href]');
        if (!first) continue;
        const bookHref = WK.dom.safeHref(first.getAttribute('href'), '');
        const latest = cells[1]?.querySelector('a[href]');
        bookshelf.push({
          bookHref,
          bookTitle: clean(first.getAttribute('tiptitle') || first.textContent),
          chapterHref: latest ? WK.dom.safeHref(latest.getAttribute('href'), '') : '',
          chapterTitle: latest ? clean(latest.getAttribute('tiptitle') || latest.textContent) : '',
        });
        if (bookshelf.length >= 8) break;
      }
    }

    const awards = [];
    const awardListBlock = find(/轻小说大赏/);
    if (awardListBlock) {
      for (const a of Array.from(awardListBlock.content.querySelectorAll('a[href]'))) {
        const href = WK.dom.safeHref(a.getAttribute('href'), '');
        const label = clean(a.textContent);
        if (href && label) awards.push({ href, label });
      }
    }

    const rankingBlocks = [
      { key: 'day', title: /今日热榜/ },
      { key: 'month', title: /本月热点/ },
      { key: 'follow', title: /最受关注/ },
      { key: 'anime', title: /已动画化/ },
      { key: 'new', title: /最新入库/ },
    ];
    const rankings = [];
    for (const spec of rankingBlocks) {
      const block = find(spec.title);
      if (!block) continue;
      const items = [];
      for (const li of Array.from(block.content.querySelectorAll('li'))) {
        const a = li.querySelector('a[href*="/book/"]');
        if (!a) continue;
        const href = WK.dom.safeHref(a.getAttribute('href'), '');
        const title = clean(a.getAttribute('tiptitle') || a.getAttribute('title') || a.textContent);
        if (!href || !title) continue;
        const dateMatch = clean(li.textContent).match(/\((\d{1,2}-\d{1,2})\)/);
        items.push({ href, title, date: dateMatch ? dateMatch[1] : '' });
      }
      const more = block.el.querySelector('.more a[href]');
      rankings.push({
        key: spec.key,
        title: clean(block.title).replace(/[（(][^()（）]*[)）]\s*$/, '').trim() || clean(spec.title),
        items,
        moreHref: more ? WK.dom.safeHref(more.getAttribute('href'), '') : '',
      });
    }

    if (!shelves.some((shelf) => shelf.books.length) && !updates.length && !rankings.length) {
      throw new Error('首页内容为空');
    }
    return {
      displayName,
      avatar,
      nameGreeting: (() => {
        const hour = new Date().getHours();
        if (hour < 6) return { greet: '夜深了', kicker: 'Good night' };
        if (hour < 12) return { greet: '早上好', kicker: 'Good morning' };
        if (hour < 18) return { greet: '下午好', kicker: 'Good afternoon' };
        return { greet: '晚上好', kicker: 'Good evening' };
      })(),
      bulletin,
      shelves,
      updates,
      updatesMore,
      bookshelf,
      bookshelfMore,
      awards,
      rankings,
    };
  }

  function createPoster(book, options = {}) {
    const { el } = WK.dom;
    const card = el('a', { class: 'wk-card', href: book.href, title: book.title });
    const cover = el('div', { class: 'wk-card-cover' });
    if (options.rank) cover.append(el('span', { class: 'wk-card-rank' }, options.rank));
    cover.append(el('div', { class: 'wk-cover-fallback wk-cover-fallback-sm', 'aria-hidden': 'true' }, el('span', {}, firstChar(book.title))));
    const img = el('img', {
      src: book.cover,
      alt: `《${book.title}》封面`,
      loading: options.lazy === false ? 'eager' : 'lazy',
      decoding: 'async',
    });
    img.addEventListener('error', () => cover.classList.add('is-missing'));
    img.addEventListener('load', () => cover.classList.remove('is-missing'));
    cover.append(img);
    card.append(cover, el('h3', { class: 'wk-card-title', title: book.title }, book.title));
    return card;
  }

  function shelfSection(shelf, options = {}) {
    const { el } = WK.dom;
    const section = el('section', { class: `wk-shelf${options.featured ? ' wk-home-featured' : ''}` });
    const head = el('div', { class: 'wk-shelf-head' });
    const titleBox = el('div', { class: 'wk-shelf-heading' });
    titleBox.append(el('span', { class: 'wk-kicker' }, options.kicker || 'Collection'), el('h2', { class: 'wk-section-title' }, shelf.title));
    head.append(titleBox);
    if (shelf.moreHref) {
      head.append(el('a', { class: 'wk-section-more', href: shelf.moreHref }, '查看完整榜单', el('span', { class: 'wk-icon', html: WK.icon('arrowRight', 15) })));
    }
    section.append(head);
    const grid = el('div', { class: `wk-shelf-grid${options.featured ? ' wk-feature-grid' : ''}` });
    shelf.books.forEach((book, index) => {
      grid.append(createPoster(book, { lazy: !options.featured, rank: options.featured ? String(index + 1).padStart(2, '0') : '' }));
    });
    section.append(grid);
    return section;
  }

  function mount(settings) {
    const data = parseHome();
    const { el, safeHref } = WK.dom;

    const main = el('main', { class: 'wk-home' });

    // ---------- Hero ----------
    const hero = el('section', { class: 'wk-home-hero' });
    const heroMain = el('div', { class: 'wk-home-greet' });
    heroMain.append(
      el('span', { class: 'wk-kicker' }, `${data.nameGreeting.kicker} · 纸间`),
      el('h1', { class: 'wk-home-title' }, data.nameGreeting.greet, '，', el('em', {}, data.displayName)),
      el('p', { class: 'wk-home-sub' }, '今天想读点什么？从书架上继续，或者去书库逛逛。')
    );
    const heroSide = el('div', { class: 'wk-home-hero-side' });
    if (data.avatar) {
      const avatarBox = el('span', { class: 'wk-home-avatar' });
      avatarBox.append(el('div', { class: 'wk-avatar-fallback', 'aria-hidden': 'true' }, el('span', {}, firstChar(data.displayName))));
      const avatarImg = el('img', { src: data.avatar, alt: `${data.displayName} 的头像`, loading: 'eager', decoding: 'async' });
      avatarImg.addEventListener('error', () => avatarBox.classList.add('is-missing'));
      avatarImg.addEventListener('load', () => avatarBox.classList.remove('is-missing'));
      avatarBox.append(avatarImg);
      heroSide.append(avatarBox);
    }
    const heroActions = el('div', { class: 'wk-home-hero-actions' });
    heroActions.append(
      el('a', { class: 'wk-btn wk-btn-primary', href: new URL('/modules/article/articlelist.php', location.origin).href }, el('span', { class: 'wk-icon', html: WK.icon('book', 17) }), '去书库逛逛'),
      el('a', { class: 'wk-btn', href: new URL('/modules/article/bookcase.php', location.origin).href }, '我的书架')
    );
    heroSide.append(heroActions);
    hero.append(heroMain, heroSide);
    main.append(hero);

    // ---------- 公告 ----------
    if (data.bulletin.length) {
      const bulletin = el('section', { class: 'wk-bulletin', 'aria-label': '站点公告' });
      bulletin.append(el('div', { class: 'wk-bulletin-label' }, '公告'));
      const list = el('ul', { class: 'wk-bulletin-list' });
      data.bulletin.slice(0, 5).forEach((item, index) => {
        const li = el('li', { class: index === 0 ? 'is-important' : '' });
        if (item.date) li.append(el('span', { class: 'wk-bulletin-date' }, item.date));
        li.append(el('span', { class: 'wk-bulletin-text' }, item.text));
        list.append(li);
      });
      bulletin.append(list);
      main.append(bulletin);
    }

    // ---------- 主列 + 侧栏 ----------
    const columns = el('div', { class: 'wk-home-columns' });
    const center = el('div', { class: 'wk-home-center' });
    const featured = data.shelves.find((shelf) => shelf.key === 'featured');
    const newShelf = data.shelves.find((shelf) => shelf.key === 'new');
    const picksShelf = data.shelves.find((shelf) => shelf.key === 'picks');

    if (featured && featured.books.length) {
      main.append(shelfSection(featured, { featured: true, kicker: 'Featured' }));
    }
    if (newShelf && newShelf.books.length) center.append(shelfSection(newShelf, { kicker: 'New arrivals' }));
    if (picksShelf && picksShelf.books.length) center.append(shelfSection(picksShelf, { kicker: 'Reader picks' }));

    if (data.updates.length) {
      const section = el('section', { class: 'wk-shelf wk-update-shelf' });
      const head = el('div', { class: 'wk-shelf-head' });
      head.append(el('div', { class: 'wk-shelf-heading' }, el('span', { class: 'wk-kicker' }, 'Latest updates'), el('h2', { class: 'wk-section-title' }, '最近更新')));
      if (data.updatesMore) head.append(el('a', { class: 'wk-section-more', href: data.updatesMore }, '更多更新', el('span', { class: 'wk-icon', html: WK.icon('arrowRight', 15) })));
      section.append(head);
      const list = el('ul', { class: 'wk-update-list' });
      data.updates.slice(0, 15).forEach((item) => {
        const li = el('li', { class: 'wk-update-row' });
        li.append(el('span', { class: 'wk-update-cat' }, item.category || '更新'));
        li.append(el('span', { class: 'wk-update-meta' }, [item.author, item.date].filter(Boolean).join(' · ')));
        const line = el('div', { class: 'wk-update-line' });
        line.append(el('a', { class: 'wk-update-book', href: item.bookHref, title: item.bookTitle }, `《${item.bookTitle}》`));
        if (item.chapterHref) {
          line.append(el('span', { class: 'wk-update-sep', 'aria-hidden': 'true' }, '·'));
          line.append(el('a', { class: 'wk-update-chapter', href: item.chapterHref, title: item.chapterTitle }, item.chapterTitle || '最新章节'));
        }
        li.append(line);
        list.append(li);
      });
      section.append(list);
      center.append(section);
    }
    columns.append(center);

    // ---------- 侧栏 ----------
    const aside = el('aside', { class: 'wk-home-aside', 'aria-label': '个人书架与榜单' });

    if (data.bookshelf.length) {
      const shelfCard = el('section', { class: 'wk-side-card' });
      const head = el('div', { class: 'wk-side-head' });
      head.append(el('h3', {}, '我的书架'), el('a', { href: data.bookshelfMore }, '全部', el('span', { class: 'wk-icon', html: WK.icon('arrowRight', 14) })));
      shelfCard.append(head);
      const list = el('ul', { class: 'wk-bookshelf-list' });
      data.bookshelf.slice(0, 7).forEach((item) => {
        const li = el('li');
        const link = el('a', { class: 'wk-bookshelf-item', href: item.chapterHref || item.bookHref, title: `${item.bookTitle}${item.chapterTitle ? ' · ' + item.chapterTitle : ''}` });
        link.append(el('span', { class: 'wk-bookshelf-book' }, item.bookTitle));
        if (item.chapterTitle) link.append(el('span', { class: 'wk-bookshelf-chapter' }, item.chapterTitle));
        li.append(link);
        list.append(li);
      });
      shelfCard.append(list);
      aside.append(shelfCard);
    }

    if (data.rankings.length) {
      const rankCard = el('section', { class: 'wk-side-card wk-rank-card' });
      rankCard.append(el('div', { class: 'wk-side-head' }, el('h3', {}, '榜单')));
      const tabs = el('div', { class: 'wk-rank-tabs', role: 'tablist', 'aria-label': '文库榜单' });
      const panels = el('div', { class: 'wk-rank-panels' });
      const tabButtons = [];
      const TAB_LABELS = { day: '今日', month: '本月', follow: '关注', anime: '动画', new: '新书' };
      data.rankings.forEach((ranking, index) => {
        const baseId = `wk-rank-${ranking.key}`;
        const tab = el('button', {
          class: 'wk-rank-tab',
          type: 'button',
          role: 'tab',
          id: `${baseId}-tab`,
          'aria-controls': `${baseId}-panel`,
          'aria-selected': index === 0 ? 'true' : 'false',
          tabindex: index === 0 ? '0' : '-1',
          title: ranking.title,
        }, TAB_LABELS[ranking.key] || ranking.title);
        tabButtons.push(tab);
        tabs.append(tab);
        const panel = el('div', {
          class: 'wk-rank-panel',
          id: `${baseId}-panel`,
          role: 'tabpanel',
          'aria-labelledby': `${baseId}-tab`,
          hidden: index !== 0,
        });
        const list = el('ol', { class: 'wk-rank-list' });
        ranking.items.slice(0, 10).forEach((item, rankIndex) => {
          const li = el('li', { class: 'wk-rank-item' });
          li.append(el('span', { class: 'wk-rank-no' }, String(rankIndex + 1).padStart(2, '0')));
          li.append(el('a', { href: item.href, title: item.title }, item.title));
          if (item.date) li.append(el('span', { class: 'wk-rank-date' }, item.date));
          list.append(li);
        });
        panel.append(list);
        if (ranking.moreHref) {
          panel.append(el('a', { class: 'wk-rank-more', href: ranking.moreHref }, '查看完整榜单', el('span', { class: 'wk-icon', html: WK.icon('arrowRight', 14) })));
        }
        panels.append(panel);
      });
      rankCard.append(tabs, panels);
      aside.append(rankCard);

      const selectTab = (index, focus = false) => {
        tabButtons.forEach((tab, i) => {
          const active = i === index;
          tab.setAttribute('aria-selected', active ? 'true' : 'false');
          tab.tabIndex = active ? 0 : -1;
          const panel = document.getElementById(`${tab.id.replace(/-tab$/, '')}-panel`);
          if (panel) panel.hidden = !active;
        });
        if (focus) tabButtons[index].focus();
      };
      tabButtons.forEach((tab, index) => {
        tab.addEventListener('click', () => selectTab(index));
        tab.addEventListener('keydown', (event) => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
          event.preventDefault();
          let next = index;
          if (event.key === 'ArrowRight') next = (index + 1) % tabButtons.length;
          else if (event.key === 'ArrowLeft') next = (index - 1 + tabButtons.length) % tabButtons.length;
          else if (event.key === 'Home') next = 0;
          else if (event.key === 'End') next = tabButtons.length - 1;
          selectTab(next, true);
        });
      });
    }

    if (data.awards.length) {
      const awardCard = el('section', { class: 'wk-side-card wk-award-card' });
      awardCard.append(el('div', { class: 'wk-side-head' }, el('h3', {}, '轻小说大赏')));
      const years = el('div', { class: 'wk-award-years' });
      data.awards.forEach((award) => years.append(el('a', { href: award.href }, award.label.replace(/年$/, ''))));
      awardCard.append(years);
      aside.append(awardCard);
    }

    columns.append(aside);
    main.append(columns);

    WK.shell.mountRebuilt(main);
  }

  WK.home = { isHomePath, mount, _parse: parseHome };
})();
