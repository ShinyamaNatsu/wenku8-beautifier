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

  function activityLevel(count) {
    const n = Math.max(0, Math.floor(Number(count) || 0));
    if (!n) return 0;
    if (n <= 2) return 1;
    if (n <= 4) return 2;
    if (n <= 7) return 3;
    return 4;
  }

  function activityStats(snapshot, year) {
    const prefix = `${year}-`;
    const daily = {};
    const months = new Map();
    let total = 0;
    let activeDays = 0;

    for (const [day, entry] of Object.entries(snapshot.days || {})) {
      if (!day.startsWith(prefix) || !entry || typeof entry !== 'object') continue;
      const n = Math.max(0, Math.floor(Number(entry.n) || 0));
      if (!n) continue;
      daily[day] = n;
      total += n;
      activeDays += 1;
      const month = day.slice(5, 7);
      let group = months.get(month);
      if (!group) {
        group = { month: Number(month), total: 0, books: new Map() };
        months.set(month, group);
      }
      group.total += n;
      if (entry.b && typeof entry.b === 'object' && !Array.isArray(entry.b)) {
        for (const [bookId, value] of Object.entries(entry.b)) {
          const count = Math.max(0, Math.floor(Number(value) || 0));
          if (!bookId || !count) continue;
          group.books.set(bookId, (group.books.get(bookId) || 0) + count);
        }
      }
    }

    const list = Array.from(months.values())
      .sort((a, b) => b.month - a.month)
      .map((group) => ({
        month: group.month,
        total: group.total,
        books: Array.from(group.books.entries())
          .map(([bookId, count]) => {
            const book = (snapshot.books && snapshot.books[bookId]) || {};
            return {
              id: bookId,
              title: book.title || '未命名作品',
              href: book.href || '',
              count,
            };
          })
          .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title, 'zh-Hans-CN')),
      }));

    return { total, activeDays, daily, months: list };
  }

  function activityCalendar(year, daily) {
    const first = new Date(year, 0, 1, 12);
    const start = new Date(first);
    start.setDate(start.getDate() - start.getDay());
    const last = new Date(year, 11, 31, 12);
    const end = new Date(last);
    end.setDate(end.getDate() + (6 - end.getDay()));
    const today = WK.activity.dayKey(new Date());
    const cells = [];
    let cursor = new Date(start);
    let index = 0;

    while (cursor <= end) {
      const key = WK.activity.dayKey(cursor);
      const outside = cursor.getFullYear() !== year;
      const future = key > today;
      cells.push({
        key,
        week: Math.floor(index / 7),
        day: index % 7,
        outside,
        future,
        count: outside || future ? 0 : daily[key] || 0,
      });
      cursor.setDate(cursor.getDate() + 1);
      index += 1;
    }

    const janFirst = new Date(year, 0, 1, 12);
    const labels = [];
    for (let month = 0; month < 12; month += 1) {
      const offset = Math.round((Date.UTC(year, month, 1) - Date.UTC(year, 0, 1)) / 86400000);
      labels.push({
        week: Math.floor((janFirst.getDay() + offset) / 7),
        text: `${month + 1}月`,
      });
    }

    return { weeks: Math.ceil(cells.length / 7), cells, labels };
  }

  function buildActivitySection() {
    const activity = WK.activity;
    if (!activity || typeof activity.read !== 'function') return null;
    const { el, safeHref } = WK.dom;
    const snapshot = activity.read();
    const years = activity.years(snapshot);
    const now = new Date();
    let selectedYear = String(now.getFullYear());
    if (!years.includes(selectedYear)) years.unshift(selectedYear);
    const booklistHref = new URL('/modules/article/articlelist.php', location.origin).href;
    const panelId = 'wk-activity-panel';
    const buttons = [];
    let recentMode = 'recent';

    const section = el('section', { class: 'wk-activity', 'aria-labelledby': 'wk-activity-title' });
    const head = el('div', { class: 'wk-activity-head' });
    const heading = el('div', { class: 'wk-activity-heading' });
    heading.append(
      el('span', { class: 'wk-kicker' }, 'Reading activity'),
      el('h2', { class: 'wk-section-title', id: 'wk-activity-title' }, '阅读足迹'),
      el('p', { class: 'wk-activity-sub' }, '每次打开章节记 1 次；只保存在当前浏览器，不上传、不同步。')
    );
    const yearTabs = el('div', { class: 'wk-activity-years', role: 'tablist', 'aria-label': '选择年份' });
    head.append(heading, yearTabs);

    const panel = el('div', { class: 'wk-activity-panel', id: panelId, role: 'tabpanel' });
    const bar = el('div', { class: 'wk-activity-topline' });
    const summary = el('div', { class: 'wk-activity-summary' });
    const legend = el('div', { class: 'wk-activity-legend', 'aria-label': '颜色越深，当天阅读次数越多' });
    legend.append(el('span', {}, '少'));
    for (let level = 0; level <= 4; level += 1) {
      legend.append(el('span', { class: 'wk-activity-cell wk-activity-legend-cell', dataset: { level: String(level) }, 'aria-hidden': 'true' }));
    }
    legend.append(el('span', {}, '多'));
    bar.append(summary, legend);
    const chart = el('div', { class: 'wk-activity-chart', role: 'img' });
    const lists = el('div', { class: 'wk-activity-lists' });
    panel.append(bar, chart, lists);
    section.append(head, panel);

    function selectYear(year, focus = false) {
      selectedYear = String(year);
      render();
      if (focus) {
        const button = buttons.find((item) => item.dataset.year === selectedYear);
        if (button) button.focus();
      }
    }

    years.forEach((year) => {
      const button = el(
        'button',
        {
          type: 'button',
          class: 'wk-activity-year',
          role: 'tab',
          id: `wk-activity-tab-${year}`,
          'aria-controls': panelId,
          'aria-selected': 'false',
          tabindex: '-1',
          dataset: { year },
        },
        year
      );
      button.addEventListener('click', () => selectYear(year));
      button.addEventListener('keydown', (event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const index = years.indexOf(year);
        let next = index;
        if (event.key === 'ArrowRight') next = (index + 1) % years.length;
        else if (event.key === 'ArrowLeft') next = (index - 1 + years.length) % years.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = years.length - 1;
        selectYear(years[next], true);
      });
      buttons.push(button);
      yearTabs.append(button);
    });

    function renderHeatmap(stats) {
      const calendar = activityCalendar(Number(selectedYear), stats.daily);
      const scroll = el('div', { class: 'wk-activity-scroll' });
      const cal = el('div', { class: 'wk-activity-cal' });
      cal.style.setProperty('--wk-act-weeks', String(calendar.weeks));

      const monthRow = el('div', { class: 'wk-activity-months', 'aria-hidden': 'true' });
      calendar.labels.forEach((label) => {
        monthRow.append(el('span', { style: { gridColumn: String(label.week + 1) } }, label.text));
      });

      const weekdays = el('div', { class: 'wk-activity-weekdays', 'aria-hidden': 'true' });
      ['', '一', '', '三', '', '五', ''].forEach((label) => weekdays.append(el('span', {}, label)));

      const weeks = el('div', { class: 'wk-activity-weeks' });
      calendar.cells.forEach((cell) => {
        if (cell.outside) {
          weeks.append(el('span', { class: 'wk-activity-cell is-outside', 'aria-hidden': 'true' }));
          return;
        }
        const [y, m, d] = cell.key.split('-').map(Number);
        const attrs = {
          class: `wk-activity-cell${cell.future ? ' is-future' : ''}`,
          dataset: {
            level: String(activityLevel(cell.count)),
            date: cell.key,
            count: String(cell.count),
          },
          'aria-hidden': 'true',
        };
        if (!cell.future) attrs.title = `${y}年${m}月${d}日 · ${cell.count ? `阅读 ${cell.count} 次` : '没有阅读记录'}`;
        weeks.append(el('span', attrs));
      });

      cal.append(monthRow, weekdays, weeks);
      scroll.append(cal);
      return scroll;
    }

    function renderMonths(stats) {
      const wrap = el('div', { class: 'wk-activity-list wk-activity-month-list' });
      wrap.append(el('div', { class: 'wk-activity-list-title' }, el('h3', {}, '阅读活动'), el('span', {}, '按月份 · 按作品')));
      if (!stats.months.length) {
        wrap.append(el('p', { class: 'wk-activity-empty' }, '这一年还没有留下阅读足迹。', el('a', { href: booklistHref }, '去书库逛逛')));
        return wrap;
      }

      const scroll = el('div', {
        class: 'wk-activity-month-scroll',
        tabindex: '0',
        role: 'group',
        'aria-label': '按月份统计的阅读活动',
      });
      stats.months.forEach((month) => {
        const card = el('div', { class: 'wk-activity-month' });
        card.append(
          el(
            'div',
            { class: 'wk-activity-month-head' },
            el('h4', {}, `${month.month} 月`),
            el('span', {}, `${month.total} 次 · ${month.books.length} 本`)
          )
        );
        const shown = month.books.slice(0, 5);
        const max = shown[0] ? shown[0].count : 1;
        shown.forEach((book) => {
          const rawHref = book.href || (/^\d+$/.test(book.id) ? `/book/${book.id}.htm` : '');
          const href = rawHref ? safeHref(rawHref, '') : '';
          const title = href
            ? el('a', { class: 'wk-activity-book-title', href, title: book.title }, book.title)
            : el('span', { class: 'wk-activity-book-title' }, book.title);
          card.append(
            el(
              'div',
              { class: 'wk-activity-book' },
              el('div', { class: 'wk-activity-book-line' }, title, el('span', { class: 'wk-activity-book-count' }, `${book.count} 次`)),
              el(
                'div',
                { class: 'wk-activity-bar' },
                el('span', { style: { width: `${Math.max(6, Math.round((book.count / max) * 100))}%` } })
              )
            )
          );
        });
        if (month.books.length > shown.length) {
          card.append(el('p', { class: 'wk-activity-more' }, `另有 ${month.books.length - shown.length} 本`));
        }
        scroll.append(card);
      });
      wrap.append(scroll);
      if (stats.months.length > 2) wrap.append(el('p', { class: 'wk-activity-more' }, '上下滚动查看更早月份'));
      return wrap;
    }

    function renderRecent() {
      const wrap = el('div', { class: 'wk-activity-list wk-activity-recent' });
      const recentTab = el('button', { type: 'button', class: `wk-activity-history-tab${recentMode === 'recent' ? ' is-active' : ''}`, 'aria-pressed': recentMode === 'recent' ? 'true' : 'false' }, '最近');
      const historyTab = el('button', { type: 'button', class: `wk-activity-history-tab${recentMode === 'history' ? ' is-active' : ''}`, 'aria-pressed': recentMode === 'history' ? 'true' : 'false' }, '历史');
      recentTab.addEventListener('click', () => {
        recentMode = 'recent';
        render();
      });
      historyTab.addEventListener('click', () => {
        recentMode = 'history';
        render();
      });
      wrap.append(
        el(
          'div',
          { class: 'wk-activity-list-title wk-activity-history-head' },
          el('h3', {}, recentMode === 'history' ? '阅读历史' : '最近打开'),
          el('div', { class: 'wk-activity-history-tabs', role: 'group', 'aria-label': '阅读记录视图' }, recentTab, historyTab)
        )
      );
      const records = recentMode === 'history' ? snapshot.recent || [] : (snapshot.recent || []).slice(0, 6);
      if (!records.length) {
        wrap.append(el('p', { class: 'wk-activity-empty' }, '还没有打开过章节。'));
        return wrap;
      }
      const list = el('ol', { class: `wk-activity-recent-list${recentMode === 'history' ? ' wk-activity-history-list' : ''}` });
      records.forEach((record) => {
        const href = record.href ? safeHref(record.href, '') : '';
        const attrs = { class: `wk-activity-recent-item${recentMode === 'history' ? ' wk-activity-history-item' : ''}` };
        if (href) attrs.href = href;
        const date = recentMode === 'history' ? new Date(record.at || record.day).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : record.day.replace(/-/g, '.');
        const item = el(
          href ? 'a' : 'div',
          attrs,
          el(
            'span',
            { class: 'wk-activity-recent-line' },
            el('span', { class: 'wk-activity-recent-title' }, record.chapterTitle || '未命名章节'),
            el('span', { class: 'wk-activity-recent-date' }, date)
          ),
          el('span', { class: 'wk-activity-recent-book' }, `${record.bookTitle || '轻小说文库'}${record.percent ? ` · ${record.percent}%` : ''}`)
        );
        list.append(el('li', {}, item));
      });
      wrap.append(list);
      return wrap;
    }

    function render() {
      const stats = activityStats(snapshot, Number(selectedYear));
      buttons.forEach((button) => {
        const active = button.dataset.year === selectedYear;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-selected', active ? 'true' : 'false');
        button.tabIndex = active ? 0 : -1;
      });
      panel.setAttribute('aria-labelledby', `wk-activity-tab-${selectedYear}`);
      summary.replaceChildren(
        el('span', { class: 'wk-activity-year-label' }, `${selectedYear} 年`),
        el('span', { class: 'wk-activity-summary-item' }, '共阅读 ', el('strong', {}, String(stats.total)), ' 次'),
        el('span', { class: 'wk-activity-summary-item' }, '活跃 ', el('strong', {}, String(stats.activeDays)), ' 天')
      );
      chart.setAttribute('aria-label', `${selectedYear} 年阅读热力图：共阅读 ${stats.total} 次，活跃 ${stats.activeDays} 天`);
      chart.replaceChildren(renderHeatmap(stats));
      lists.replaceChildren(renderMonths(stats), renderRecent());
    }

    render();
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

    // ---------- 阅读足迹 ----------
    let activityCard = buildActivitySection();
    if (activityCard) {
      main.append(activityCard);
      const refreshActivity = () => {
        const next = buildActivitySection();
        if (!next || !activityCard) return;
        activityCard.replaceWith(next);
        activityCard = next;
      };
      window.addEventListener('pageshow', (event) => {
        if (event.persisted) refreshActivity();
      });
      window.addEventListener('storage', (event) => {
        if (WK.activity && event.key === WK.activity.KEY) refreshActivity();
      });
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

    if (WK.explore) {
      try {
        const explore = WK.explore.buildSection();
        if (explore) main.append(explore);
      } catch (error) {
        console.warn('[纸间] 随机推荐初始化失败：', error);
      }
    }

    WK.shell.mountRebuilt(main);
  }

  WK.home = { isHomePath, mount, _parse: parseHome };
})();
