/* 纸间 · Tags 云集 */
(() => {
  'use strict';
  const WK = (window.WK = window.WK || {});
  const clean = (value) => String(value || '').replace(/\s+/g, ' ').trim();

  function isTagsPath() {
    return /^(?:\/modules\/article)?\/tags\.php$/i.test(location.pathname);
  }

  function parseTags() {
    const groups = [];
    for (const block of Array.from(document.querySelectorAll('.block'))) {
      const title = clean(block.querySelector('.blocktitle')?.textContent);
      if (!/Tags[云雲]集/i.test(title)) continue;
      const list = block.querySelector('.ultops, .blockcontent');
      if (!list) continue;
      let current = null;
      for (const li of Array.from(list.querySelectorAll('li'))) {
        const anchors = Array.from(li.querySelectorAll('a[href*="tags.php?t="]'));
        if (!anchors.length) {
          const label = clean(li.textContent);
          if (label && /Tags|属性|屬性/.test(label)) {
            current = { label: label.replace(/\s*Tags[:：]?\s*$/i, '').trim(), tags: [] };
            groups.push(current);
          }
          continue;
        }
        if (!current) {
          current = { label: '全部标签', tags: [] };
          groups.push(current);
        }
        for (const a of anchors) {
          const name = clean(a.textContent);
          // 使用浏览器已经解析好的绝对 URL：站点可能用 GBK / Big5 编码中文标签，
          // 若拿原始 href 文案在 UTF-8 的纸间页面里重新建链，会把标签名按 UTF-8 发送。
          const href = WK.dom.safeHref(a.href || a.getAttribute('href'), '');
          if (name && href && !current.tags.some((tag) => tag.name === name)) current.tags.push({ name, href });
        }
      }
      break;
    }
    if (!groups.length) throw new Error('没有解析到 Tags');

    // 使用说明与标签释义
    let guide = [];
    let definitions = [];
    const content = document.getElementById('content');
    if (content) {
      const firstTable = content.querySelector('table.grid');
      const introEl = firstTable?.querySelector('th, td');
      if (introEl) guide = WK.dom.htmlToLines(introEl.innerHTML).map((line) => line).filter((line) => line.length > 8);
      for (const li of Array.from(content.querySelectorAll('ul.ulli li'))) {
        const span = li.querySelector('span');
        if (!span) continue;
        const name = clean(span.textContent).replace(/Tag[:：]?$/i, '').trim();
        const spanText = clean(span.textContent);
        const fullText = clean(li.textContent);
        const desc = fullText.startsWith(spanText) ? fullText.slice(spanText.length).trim() : fullText;
        if (name && desc) definitions.push({ name, desc });
      }
    }
    return { groups, guide, definitions };
  }

  function mount(settings) {
    const data = parseTags();
    const { el } = WK.dom;
    const main = el('main', { class: 'wk-tags-page' });
    const head = el('header', { class: 'wk-page-head' });
    head.append(
      el('div', { class: 'wk-page-heading' },
        el('span', { class: 'wk-kicker' }, 'Tags atlas'),
        el('h1', { class: 'wk-page-title' }, 'Tags 云集'),
        el('p', { class: 'wk-page-sub' }, '按属性标签浏览作品，找到气味相投的那一本。')
      )
    );
    main.append(head);

    const grid = el('div', { class: 'wk-tag-groups' });
    data.groups.forEach((group, index) => {
      const card = el('section', { class: 'wk-tag-group' });
      card.append(el('div', { class: 'wk-tag-group-head' }, el('span', { class: 'wk-tag-group-index' }, String(index + 1).padStart(2, '0')), el('h2', {}, group.label || '标签')));
      const cloud = el('div', { class: 'wk-tag-cloud' });
      group.tags.forEach((tag) => cloud.append(el('a', { class: 'wk-tag-chip', href: tag.href }, tag.name)));
      card.append(cloud);
      grid.append(card);
    });
    main.append(grid);

    if (data.guide.length || data.definitions.length) {
      const details = el('details', { class: 'wk-tags-guide' });
      details.append(el('summary', {}, 'Tags 使用说明与释义'));
      if (data.guide.length) {
        const guideBox = el('div', { class: 'wk-tags-guide-text' });
        data.guide.slice(0, 8).forEach((line) => guideBox.append(el('p', {}, line)));
        details.append(guideBox);
      }
      if (data.definitions.length) {
        const defs = el('dl', { class: 'wk-tag-defs' });
        data.definitions.forEach((def) => {
          const item = el('div', { class: 'wk-tag-def' });
          item.append(el('dt', {}, def.name), el('dd', {}, def.desc));
          defs.append(item);
        });
        details.append(defs);
      }
      main.append(details);
    }

    WK.shell.mountRebuilt(main);
  }

  WK.tags = { isTagsPath, mount, _parse: parseTags };
})();
