/* 纸间 · 页面头部的新版本提示（只读 chrome.storage 里的检查结果，不联网） */
(() => {
  'use strict';
  const WK = (window.WK = window.WK || {});
  const KEY = 'wk8.update';
  const RELEASE_PREFIX = 'https://github.com/ShinyamaNatsu/wenku8-beautifier/releases/';
  let current = null;
  let scheduled = false;

  function validUpdate(info) {
    return Boolean(
      info &&
        info.hasUpdate &&
        typeof info.htmlUrl === 'string' &&
        info.htmlUrl.startsWith(RELEASE_PREFIX)
    );
  }

  function render() {
    const { el } = WK.dom || {};
    const actions = document.querySelector('#wk-header .wk-header-actions');
    const existing = Array.from(document.querySelectorAll('.wk-update-chip'));

    if (!actions || !validUpdate(current) || document.body.classList.contains('wk-reader-mode')) {
      existing.forEach((node) => node.remove());
      return;
    }

    const href = current.htmlUrl;
    if (
      existing.length === 1 &&
      existing[0].parentElement === actions &&
      existing[0].getAttribute('href') === href &&
      existing[0].dataset.version === String(current.latestVersion || '')
    ) {
      return;
    }
    existing.forEach((node) => node.remove());

    if (typeof el !== 'function') return;
    const label = current.latestVersion ? `更新 v${current.latestVersion}` : '发现更新';
    const chip = el(
      'a',
      {
        class: 'wk-update-chip',
        href,
        target: '_blank',
        rel: 'noopener noreferrer',
        'data-version': current.latestVersion || '',
        title: `纸间有新版本${current.latestVersion ? ` v${current.latestVersion}` : ''}，点击查看 GitHub Release`,
        'aria-label': `发现新版本${current.latestVersion ? ` v${current.latestVersion}` : ''}，查看 GitHub Release`,
      },
      el('span', { class: 'wk-icon', html: WK.icon('download', 15) }),
      el('span', { class: 'wk-update-chip-text' }, label)
    );
    const theme = actions.querySelector('[data-wk-theme-toggle]');
    const settings = actions.querySelector('[data-wk-settings-toggle]');
    if (theme && theme.parentElement === actions) {
      if (settings && settings.parentElement === actions) settings.after(chip);
      else theme.after(chip);
    } else actions.prepend(chip);
  }

  function scheduleRender() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      render();
    });
  }

  function apply(next) {
    current = next || null;
    scheduleRender();
  }

  async function init() {
    try {
      const stored = await chrome.storage.local.get(KEY);
      apply(stored[KEY]);
    } catch (_) {
      /* 扩展上下文失效时忽略 */
    }
    try {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes[KEY]) apply(changes[KEY].newValue);
      });
    } catch (_) {
      /* ignore */
    }
    try {
      const observer = new MutationObserver(() => {
        if (current) scheduleRender();
      });
      observer.observe(document.documentElement, { childList: true, subtree: true });
    } catch (_) {
      /* ignore */
    }
  }

  WK.updates = { apply, render };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
