/* 纸间 · 设置存储、主题解析与外观应用 */
(() => {
  'use strict';
  const WK = (window.WK = window.WK || {});
  const KEY = 'wk8.settings';

  const DEFAULTS = Object.freeze({
    enabled: true,
    theme: 'auto',
    reader: Object.freeze({
      theme: 'auto',
      font: 'serif',
      fontSize: 19,
      lineHeight: 2,
      width: 760,
      paragraphGap: 0.55,
      indent: true,
      indentSize: 2,
      align: 'justify',
      letterSpacing: 0.01,
      fontWeight: 400,
      autoHideBars: true,
      pageMode: 'scroll',
      pageTurn: 'slide',
    }),
  });

  let state = null;
  let storageAttached = false;
  const listeners = new Set();

  const clampNumber = (value, fallback, min, max, decimals = 0) => {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    const clamped = Math.min(max, Math.max(min, n));
    const factor = 10 ** decimals;
    return Math.round(clamped * factor) / factor;
  };

  function normalize(input) {
    const src = input || {};
    const r = src.reader || {};
    const out = {
      ...DEFAULTS,
      ...src,
      enabled: src.enabled !== false,
      theme: ['auto', 'light', 'dark'].includes(src.theme) ? src.theme : 'auto',
      reader: {
        theme: ['auto', 'paper', 'sepia', 'green', 'night'].includes(r.theme) ? r.theme : 'auto',
        font: ['serif', 'sans', 'kai'].includes(r.font) ? r.font : 'serif',
        fontSize: clampNumber(r.fontSize, DEFAULTS.reader.fontSize, 16, 30, 0),
        lineHeight: clampNumber(r.lineHeight, DEFAULTS.reader.lineHeight, 1.5, 2.4, 2),
        width: clampNumber(r.width, DEFAULTS.reader.width, 600, 920, 0),
        paragraphGap: clampNumber(r.paragraphGap, DEFAULTS.reader.paragraphGap, 0, 1.2, 2),
        indent: r.indent !== false,
        indentSize: clampNumber(r.indentSize, DEFAULTS.reader.indentSize, 1, 3, 2),
        align: r.align === 'left' ? 'left' : 'justify',
        letterSpacing: clampNumber(r.letterSpacing, DEFAULTS.reader.letterSpacing, 0, 0.12, 2),
        fontWeight: [400, 500, 600].includes(Number(r.fontWeight)) ? Number(r.fontWeight) : 400,
        autoHideBars: r.autoHideBars !== false,
        pageMode: ['scroll', 'paged'].includes(r.pageMode) ? r.pageMode : 'scroll',
        pageTurn: ['slide', 'fade', 'none'].includes(r.pageTurn) ? r.pageTurn : 'slide',
      },
    };
    return out;
  }

  function merge(base, patch) {
    const b = base || DEFAULTS;
    const p = patch || {};
    return normalize({
      ...b,
      ...p,
      reader: { ...(b.reader || {}), ...(p.reader || {}) },
    });
  }

  function resolveTheme(setting) {
    if (setting === 'light' || setting === 'dark') return setting;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function resolvedReaderTheme(settings) {
    const s = settings || state || DEFAULTS;
    const t = s.reader && s.reader.theme;
    if (t === 'auto') return resolveTheme(s.theme) === 'dark' ? 'night' : 'paper';
    return t;
  }

  const READER_THEME_COLOR = {
    paper: '#f2efe7',
    sepia: '#efe2c8',
    green: '#dce6d1',
    night: '#0e1112',
  };

  function syncThemeMeta(color) {
    let meta = document.head && document.head.querySelector('meta#wk-theme-color');
    if (!meta) {
      meta = document.createElement('meta');
      meta.id = 'wk-theme-color';
      meta.name = 'theme-color';
      (document.head || document.documentElement).append(meta);
    }
    meta.content = color;
  }

  function mirror(settings) {
    const resolved = resolveTheme(settings.theme);
    try {
      localStorage.setItem('wk8.enabled', settings.enabled ? '1' : '0');
      localStorage.setItem('wk8.theme', resolved);
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch (_) {
      /* ignore */
    }
  }

  function readMirror() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {
      /* ignore */
    }
    return null;
  }

  function emit(settings, meta = {}) {
    for (const fn of [...listeners]) {
      try {
        fn(settings, meta);
      } catch (err) {
        console.warn('[纸间] settings listener failed', err);
      }
    }
  }

  function updateToggleButtons(theme) {
    document.querySelectorAll('[data-wk-theme-toggle]').forEach((btn) => {
      btn.innerHTML = WK.icon(theme === 'dark' ? 'sun' : 'moon', 18);
      const label = theme === 'dark' ? '切换到浅色模式' : '切换到深色模式';
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
    });
  }

  function applyAppearance(settings) {
    const s = settings || state;
    if (!s) return;
    const root = document.documentElement;
    if (s.enabled === false) return;
    const theme = resolveTheme(s.theme);
    root.dataset.wkTheme = theme;
    root.style.colorScheme = theme;

    if (document.body && document.body.classList.contains('wk-reader-mode')) {
      const rt = resolvedReaderTheme(s);
      document.body.dataset.wkReaderTheme = rt;
      syncThemeMeta(READER_THEME_COLOR[rt] || READER_THEME_COLOR.paper);
    } else {
      syncThemeMeta(theme === 'dark' ? '#0e1112' : '#f2efe7');
    }
    updateToggleButtons(theme);
    document.dispatchEvent(new CustomEvent('wk:appearance', { detail: s }));
  }

  async function load() {
    let stored = null;
    try {
      const obj = await chrome.storage.local.get(KEY);
      stored = obj && obj[KEY];
    } catch (_) {
      /* 扩展上下文失效时使用本地镜像 */
    }
    if (!stored) stored = readMirror();
    state = merge(DEFAULTS, stored || {});
    mirror(state);
    return state;
  }

  async function save(patch) {
    const base = state || (await load());
    const next = merge(base, patch);
    const enabledChanged = base.enabled !== next.enabled;
    state = next;
    try {
      await chrome.storage.local.set({ [KEY]: next });
    } catch (_) {
      /* ignore */
    }
    mirror(next);
    applyAppearance(next);
    emit(next, { local: true, enabledChanged });
    return next;
  }

  function attachStorage() {
    if (storageAttached) return;
    storageAttached = true;
    try {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local' || !changes[KEY]) return;
        const prev = state;
        const next = merge(DEFAULTS, changes[KEY].newValue || {});
        state = next;
        mirror(next);
        if (prev && prev.enabled !== next.enabled) {
          emit(next, { remote: true, enabledChanged: true });
          return;
        }
        if (next.enabled === false) {
          emit(next, { remote: true, enabledChanged: false });
          return;
        }
        applyAppearance(next);
        emit(next, { remote: true, enabledChanged: false });
      });
    } catch (_) {
      /* ignore */
    }
    if (window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const handler = () => {
        if (state && state.enabled && state.theme === 'auto') applyAppearance(state);
      };
      if (mq.addEventListener) mq.addEventListener('change', handler);
    }
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  async function toggleTheme() {
    const base = state || (await load());
    const resolved = resolveTheme(base.theme);
    return save({ theme: resolved === 'dark' ? 'light' : 'dark' });
  }

  WK.settings = {
    KEY,
    DEFAULTS,
    load,
    save,
    subscribe,
    attachStorage,
    applyAppearance,
    resolveTheme,
    resolvedReaderTheme,
    toggleTheme,
    normalize,
    merge,
    get current() {
      return state;
    },
  };
})();
