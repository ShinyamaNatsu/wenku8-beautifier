/* 纸间 · 热度排名页 */
(() => {
  'use strict';
  const WK = (window.WK = window.WK || {});
  const clean = (value) => String(value || '').replace(/\s+/g, ' ').trim();

  function isTopPath() {
    return /^\/top\.php$/i.test(location.pathname);
  }

  function parseTop() {
    const groups = [];
    for (const block of Array.from(document.querySelectorAll('.blocktop, .block'))) {
      const captionEl = block.querySelector('.blockcaption, .blocktitle');
      const list = block.querySelector('.ultop');
      if (!captionEl || !list) continue;
      const items = [];
      for (const a of Array.from(list.querySelectorAll('a[href*="/book/"]'))) {
        const href = WK.dom.safeHref(a.getAttribute('href'), '');
        const title = clean(a.getAttribute('tiptitle') || a.getAttribute('title') || a.textContent);
        if (href && title) items.push({ href, title });
      }
      if (!items.length) continue;
      groups.push({ title: clean(captionEl.textContent), items });
    }
    // 有些模板外层不再带 .blocktop，只留下 .blockcaption + .ultop。
    if (!groups.length) {
      for (const caption of Array.from(document.querySelectorAll('.blockcaption'))) {
        const list = caption.parentElement?.querySelector('.ultop');
        if (!list) continue;
        const items = Array.from(list.querySelectorAll('a[href*="/book/"]'))
          .map((a) => ({
            href: WK.dom.safeHref(a.getAttribute('href'), ''),
            title: clean(a.getAttribute('tiptitle') || a.getAttribute('title') || a.textContent),
          }))
          .filter((item) => item.href && item.title);
        if (items.length) groups.push({ title: clean(caption.textContent), items });
      }
    }
    if (!groups.length) throw new Error('没有解析到热度榜');
    return { groups };
  }

  function mount(settings) {
    const data = parseTop();
    const { el } = WK.dom;
    const main = el('main', { class: 'wk-top-page' });
    const head = el('header', { class: 'wk-page-head' });
    head.append(
      el('div', { class: 'wk-page-heading' },
        el('span', { class: 'wk-kicker' }, 'Heat index'),
        el('h1', { class: 'wk-page-title' }, '热度排名'),
        el('p', { class: 'wk-page-sub' }, '按文库分类整理的人气与热度榜单。')
      )
    );
    main.append(head);

    const grid = el('div', { class: 'wk-top-grid' });
    data.groups.forEach((group, groupIndex) => {
      const card = el('section', { class: 'wk-top-card' });
      const cardHead = el('div', { class: 'wk-top-card-head' });
      cardHead.append(el('span', { class: 'wk-top-index' }, String(groupIndex + 1).padStart(2, '0')), el('h2', {}, group.title));
      card.append(cardHead);
      const list = el('ol', { class: 'wk-top-list' });
      group.items.slice(0, 20).forEach((item, index) => {
        const li = el('li', { class: 'wk-top-item' });
        const a = el('a', { href: item.href, title: item.title });
        a.append(el('span', { class: 'wk-top-rank' }, String(index + 1).padStart(2, '0')), el('span', { class: 'wk-top-name' }, item.title));
        li.append(a);
        list.append(li);
      });
      card.append(list);
      grid.append(card);
    });
    main.append(grid);
    WK.shell.mountRebuilt(main);
  }

  WK.top = { isTopPath, mount, _parse: parseTop };
})();
