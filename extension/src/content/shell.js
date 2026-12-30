/* 纸间 · 全站外壳：品牌头部、搜索、主题切换、页脚 */
(() => {
  'use strict';
  const WK = (window.WK = window.WK || {});
  const USER_CACHE_KEY = 'wk8.user';
  let inited = false;

  const DEFAULT_DISCLAIMER =
    '轻小说文库所有内容均收集自其他网站，本站不参与组织扫图、翻译、录入等工作。网站仅为写作爱好者及日语翻译学习交流提供试阅，如果你喜欢该作品，请联系相关出版机构购买正版！';

  const NAV = [
    { label: '首页', path: '/index.php', test: (p) => p === '/' || p === '/index.php' },
    {
      label: '书架',
      path: '/modules/article/bookcase.php',
      test: (p) => /^(?:\/modules\/article)?\/bookcase\.php$/i.test(p),
    },
    { label: '书库', path: '/modules/article/articlelist.php', test: (p) => p === '/modules/article/articlelist.php' },
    {
      label: '排行',
      path: '/top.php',
      test: (p, params) =>
        p === '/top.php' ||
        (p === '/modules/article/toplist.php' && !['lastupdate', 'postdate'].includes(params.get('sort') || '')),
    },
    {
      label: '更新',
      path: '/modules/article/toplist.php?sort=lastupdate',
      test: (p, params) => p === '/modules/article/toplist.php' && params.get('sort') === 'lastupdate',
    },
    {
      label: '书评',
      path: '/modules/article/reviewslist.php',
      test: (p) =>
        p === '/modules/article/reviewslist.php' ||
        p === '/modules/article/reviews.php' ||
        p === '/modules/article/reviewshow.php',
    },
    {
      label: 'Tags 云集',
      path: '/modules/article/tags.php',
      test: (p) => /^(?:\/modules\/article)?\/tags\.php$/i.test(p),
    },
  ];

  const homeUrl = () => new URL('/index.php', location.origin).href;
  const abs = (path) => new URL(path, location.origin).href;

  function $(sel, root = document) {
    return root ? root.querySelector(sel) : null;
  }
  function $$(sel, root = document) {
    return root ? Array.from(root.querySelectorAll(sel)) : [];
  }

  function brand(extraClass = '') {
    const { el } = WK.dom;
    return el(
      'a',
      { class: `wk-brand ${extraClass}`.trim(), href: homeUrl(), 'aria-label': '纸间 · 轻小说文库 首页' },
      el('span', { class: 'wk-brand-mark', html: WK.icons.brand(22) }),
      el('span', { class: 'wk-brand-text' },
        el('span', { class: 'wk-brand-name' }, '纸间'),
        el('span', { class: 'wk-brand-sub' }, '轻小说文库')
      )
    );
  }

  function themeButton() {
    const { el } = WK.dom;
    return el(
      'button',
      {
        class: 'wk-icon-btn',
        type: 'button',
        'data-wk-theme-toggle': '',
        'aria-label': '切换深色模式',
        title: '切换深色模式',
      },
      el('span', { class: 'wk-icon', html: WK.icon('moon', 18) })
    );
  }

  function settingsButton() {
    const { el } = WK.dom;
    return el(
      'button',
      {
        class: 'wk-icon-btn wk-settings-trigger',
        type: 'button',
        'data-wk-settings-toggle': '',
        'aria-label': '纸间设置',
        title: '纸间设置',
        'aria-haspopup': 'dialog',
        'aria-expanded': 'false',
        'aria-controls': 'wk-settings-layer',
      },
      el('span', { class: 'wk-icon', html: WK.icon('sliders', 18) })
    );
  }

  function publicLinks() {
    const list = [];
    const here = location.pathname + location.search;
    if (location.pathname !== '/login.php') {
      list.push({
        label: '登录',
        href: new URL(`/login.php?jumpurl=${encodeURIComponent(here)}`, location.origin).href,
        kind: 'login',
      });
    }
    if (location.pathname !== '/register.php') {
      list.push({ label: '注册', href: abs('/register.php'), kind: 'register' });
    }
    return list;
  }

  function defaultUtility() {
    return [
      { label: '联系管理员', href: abs('/newmessage.php?tosys=1') },
      { label: '用户帮助', href: abs('/other/help.php') },
    ];
  }

  function anchorInfo(a) {
    if (!a || a.id === 'GB_BIG') return null;
    const label = (a.textContent || '').replace(/\s+/g, ' ').trim();
    if (!label || label.length > 32) return null;
    if (/^(繁體化|简体化)$/.test(label)) return null;
    if (/^Ai女友/.test(label)) return null;

    let raw = (a.getAttribute('href') || '').trim();
    if (!/^(https?:)?\/\//i.test(raw) && !raw.startsWith('/')) {
      const onclick = a.getAttribute('onclick') || '';
      const match = onclick.match(/https?:\/\/[^'"\s)<>]+/);
      if (match) raw = match[0];
      else if (raw === 'javascript:;' || raw === 'javascript:') raw = '';
    }
    if (!raw && /登录/.test(label)) raw = '/login.php';
    if (!raw && /注册/.test(label)) raw = '/register.php';
    const href = raw ? WK.dom.safeHref(raw, '') : '';
    if (!href) return null;
    if (/444495\.xyz|609999\.xyz/.test(href)) return null;
    return { label, href };
  }

  function dedupeLinks(links) {
    const seen = new Set();
    return links.filter((item) => {
      if (!item) return false;
      const key = `${item.label}|${item.href}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function readTopbar() {
    const top = document.querySelector('.m_top');
    if (!top) return null;
    const fl = top.querySelector('.fl');
    const fr = top.querySelector('.fr');
    const flLinks = dedupeLinks(fl ? $$('a', fl).map(anchorInfo) : []).filter((l) => !/繁體|简体/.test(l.label));
    const flText = fl ? fl.textContent.replace(/\s+/g, ' ') : '';
    const loggedIn = /退出|用户面板|我的书架|个人中心|短信|收件箱/.test(flText) || flLinks.some((l) => /退出|用户面板|我的书架/.test(l.label));
    let name = '';
    if (loggedIn) {
      const match = flText.match(/欢迎您\s*[，,]\s*([^\[【]+?)\s*(?:[\[【]|$)/);
      if (match) name = match[1].trim();
    }
    const utility = dedupeLinks(fr ? $$('a', fr).map(anchorInfo) : []).filter((l) => !/登录|注册|繁體化|简体化/.test(l.label)).slice(0, 4);
    return {
      loggedIn,
      name,
      links: loggedIn ? flLinks.slice(0, 4) : publicLinks(),
      utility: utility.length ? utility : defaultUtility(),
    };
  }

  function getUserState() {
    let fresh = null;
    try {
      fresh = readTopbar();
    } catch (_) {
      fresh = null;
    }
    if (fresh) {
      try {
        localStorage.setItem(USER_CACHE_KEY, JSON.stringify({ ...fresh, at: Date.now() }));
      } catch (_) {
        /* ignore */
      }
      return fresh;
    }
    let cached = null;
    try {
      const raw = localStorage.getItem(USER_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.links) && Date.now() - (parsed.at || 0) < 30 * 24 * 3600 * 1000) cached = parsed;
      }
    } catch (_) {
      /* ignore */
    }
    if (cached && cached.loggedIn) {
      return {
        loggedIn: true,
        name: cached.name || '',
        links: cached.links.slice(0, 4),
        utility: Array.isArray(cached.utility) && cached.utility.length ? cached.utility : defaultUtility(),
      };
    }
    return {
      loggedIn: false,
      name: '',
      links: publicLinks(),
      utility: Array.isArray(cached && cached.utility) && cached.utility.length ? cached.utility : defaultUtility(),
    };
  }

  function getDisclaimer() {
    const foot = document.querySelector('.m_foot');
    if (!foot) return DEFAULT_DISCLAIMER;
    try {
      const clone = foot.cloneNode(true);
      clone.querySelectorAll('span[style*="display:none"], span[style*="display: none"], script, style, a').forEach((n) => n.remove());
      let t = (clone.textContent || '').replace(/\s+/g, ' ').trim();
      const cut = t.indexOf('Copyright');
      if (cut > 0) t = t.slice(0, cut).trim();
      return t || DEFAULT_DISCLAIMER;
    } catch (_) {
      return DEFAULT_DISCLAIMER;
    }
  }

  function navItems() {
    const path = location.pathname;
    const params = new URLSearchParams(location.search);
    return NAV.map((item) => ({
      label: item.label,
      href: new URL(item.path, location.origin).href,
      active: item.test(path, params),
    }));
  }

  function searchForm() {
    const { el } = WK.dom;
    const form = el('form', {
      class: 'wk-search-form',
      role: 'search',
      method: 'post',
      action: abs('/so.php'),
      target: '_blank',
    });
    form.append(
      el('select', { class: 'wk-search-select', name: 'searchtype', 'aria-label': '搜索范围' },
        el('option', { value: 'articlename', selected: true }, '书名'),
        el('option', { value: 'author' }, '作者')
      ),
      el('input', {
        class: 'wk-search-input',
        type: 'search',
        name: 'searchkey',
        placeholder: '搜索书名或作者…',
        autocomplete: 'off',
        spellcheck: 'false',
        required: true,
        'aria-label': '搜索关键字',
      }),
      el('input', { type: 'hidden', name: 'charset', value: 'gbk' }),
      el('button', { class: 'wk-search-submit', type: 'submit' }, '搜索')
    );
    return form;
  }

  function createHeader() {
    const { el } = WK.dom;
    const user = getUserState();
    const header = el('header', { class: 'wk-header', id: 'wk-header' });
    const inner = el('div', { class: 'wk-header-inner' });
    inner.append(brand());

    const nav = el('nav', { class: 'wk-nav', 'aria-label': '主导航' });
    for (const item of navItems()) {
      nav.append(
        el(
          'a',
          {
            class: `wk-nav-link${item.active ? ' is-active' : ''}`,
            href: item.href,
            'aria-current': item.active ? 'page' : null,
          },
          item.label
        )
      );
    }
    if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
      let navRaf = 0;
      nav.addEventListener('pointermove', (event) => {
        const rect = nav.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        window.cancelAnimationFrame(navRaf);
        navRaf = window.requestAnimationFrame(() => {
          nav.style.setProperty('--wk-nav-x', `${x}px`);
          nav.style.setProperty('--wk-nav-y', `${y}px`);
          nav.classList.add('is-glowing');
        });
      });
      nav.addEventListener('pointerleave', () => {
        window.cancelAnimationFrame(navRaf);
        nav.classList.remove('is-glowing');
      });
    }
    inner.append(nav);

    const actions = el('div', { class: 'wk-header-actions' });
    const searchBtn = el(
      'button',
      {
        class: 'wk-icon-btn wk-search-trigger',
        type: 'button',
        'aria-label': '搜索轻小说',
        title: '搜索（/ 或 Ctrl+K）',
        'aria-expanded': 'false',
        'aria-controls': 'wk-search-panel',
      },
      el('span', { class: 'wk-icon', html: WK.icon('search', 19) })
    );
    actions.append(searchBtn, themeButton(), settingsButton());

    if (user.loggedIn && user.name) {
      actions.append(el('span', { class: 'wk-user-name', title: user.name }, user.name));
    }
    const userLinks = el('div', { class: 'wk-user-links' });
    for (const link of user.links) {
      const kindClass = /^登录/.test(link.label)
        ? ' is-account is-login'
        : /^注册/.test(link.label)
          ? ' is-account is-register'
          : /退出/.test(link.label)
            ? ' is-logout'
            : '';
      userLinks.append(el('a', { class: `wk-user-link${kindClass}`, href: link.href }, link.label));
    }
    actions.append(userLinks);
    inner.append(actions);
    header.append(inner);

    const panel = el('div', { class: 'wk-search-panel', id: 'wk-search-panel', hidden: true });
    const panelInner = el('div', { class: 'wk-search-inner' });
    const closeBtn = el(
      'button',
      { class: 'wk-icon-btn wk-search-close', type: 'button', 'aria-label': '关闭搜索' },
      el('span', { class: 'wk-icon', html: WK.icon('close', 18) })
    );
    panelInner.append(searchForm(), closeBtn);
    panel.append(panelInner);
    header.append(panel);

    const input = panel.querySelector('.wk-search-input');
    const setOpen = (open) => {
      panel.hidden = !open;
      header.classList.toggle('is-searching', open);
      searchBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) {
        requestAnimationFrame(() => input && input.focus());
      }
    };
    searchBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      setOpen(panel.hidden);
    });
    closeBtn.addEventListener('click', () => {
      setOpen(false);
      searchBtn.focus();
    });
    document.addEventListener('click', (event) => {
      if (panel.hidden) return;
      if (!header.contains(event.target)) setOpen(false);
    });
    document.addEventListener('keydown', (event) => {
      const target = event.target;
      const typing =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
      if (!panel.hidden && event.key === 'Escape') {
        setOpen(false);
        searchBtn.focus();
        return;
      }
      if (!typing && !event.altKey && !event.ctrlKey && !event.metaKey && event.key === '/') {
        event.preventDefault();
        setOpen(true);
      } else if (!typing && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(true);
      }
    });
    return header;
  }

  function createFooter(user) {
    const { el } = WK.dom;
    const links = user.utility || [];
    const footer = el('footer', { class: 'wk-footer', id: 'wk-footer' });
    const inner = el('div', { class: 'wk-footer-inner' });
    const top = el('div', { class: 'wk-footer-top' });
    const brandBox = el('div', { class: 'wk-footer-brand' });
    brandBox.append(
      el('div', { class: 'wk-footer-logo' },
        el('span', { class: 'wk-brand-mark', html: WK.icons.brand(20) }),
        el('span', { class: 'wk-footer-name' }, '纸间')
      ),
      el('p', { class: 'wk-footer-tagline' }, '在字里行间，听见潮汐。'),
      el('p', { class: 'wk-footer-disclaimer' }, getDisclaimer())
    );
    const meta = el('div', { class: 'wk-footer-meta' });
    const util = el('nav', { class: 'wk-footer-links', 'aria-label': '站点链接' });
    for (const link of links) {
      util.append(el('a', { href: link.href }, link.label));
    }
    meta.append(
      util,
      el('p', { class: 'wk-footer-copy' },
        el('span', {}, 'Copyright © 2015 www.wenku8.com'),
        el('span', { class: 'wk-footer-dot' }, '·'),
        el('span', {}, '内容版权归原作者及出版机构所有')
      ),
      el('p', { class: 'wk-footer-note' }, '纸间是第三方界面增强，与轻小说文库官方无关。')
    );
    top.append(brandBox, meta);
    inner.append(top);
    footer.append(inner);
    return footer;
  }

  function createAppElement() {
    const { el } = WK.dom;
    const old = document.getElementById('wk-app');
    if (old) old.remove();
    return el('div', { id: 'wk-app', class: 'wk-app' });
  }

  /** 重写页面：隐藏旧站 DOM，只展示纸间自己构建的页面 */
  function mountRebuilt(main, options = {}) {
    document.body.classList.remove('wk-shell');
    document.body.classList.add('wk-rebuilt');
    const app = createAppElement();
    const user = getUserState();
    if (options.header !== false) app.append(createHeader());
    app.append(main);
    if (options.footer !== false) app.append(createFooter(user));
    document.body.append(app);
    return app;
  }

  /** 轻量外壳页：保留旧站主体，只替换头部、底部与样式 */
  function mountShell() {
    if (document.getElementById('wk-header')) return;
    document.body.classList.add('wk-shell');
    const user = getUserState();
    const header = createHeader();
    const footer = createFooter(user);
    document.body.insertBefore(header, document.body.firstChild);
    document.body.append(footer);
  }

  function unmountRebuilt() {
    document.body.classList.remove('wk-rebuilt');
    const app = document.getElementById('wk-app');
    if (app) app.remove();
  }

  function toast(message, timeout = 2200) {
    const { el } = WK.dom;
    let node = document.querySelector('.wk-toast');
    if (!node) {
      node = el('div', { class: 'wk-toast', role: 'status', 'aria-live': 'polite' });
      document.body.append(node);
    }
    node.textContent = message;
    node.classList.add('is-visible');
    window.clearTimeout(toast._timer);
    toast._timer = window.setTimeout(() => node.classList.remove('is-visible'), timeout);
  }

  function init() {
    if (inited) return;
    inited = true;
    document.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target.closest('[data-wk-theme-toggle]') : null;
      if (!target) return;
      event.preventDefault();
      WK.settings.toggleTheme().catch(() => {});
    });
  }

  WK.shell = {
    init,
    brand,
    themeButton,
    settingsButton,
    createHeader,
    createFooter,
    createAppElement,
    mountRebuilt,
    mountShell,
    unmountRebuilt,
    getUserState,
    homeUrl,
    abs,
    toast,
  };
})();
