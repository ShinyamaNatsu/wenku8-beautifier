/* 纸间 · 提前注入：首屏绘制前恢复启用状态与主题，避免闪白和旧站界面闪现。 */
(() => {
  const root = document.documentElement;
  const KEY = 'wk8.settings';
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  let bootTimer = 0;

  const systemTheme = () => (mq && mq.matches ? 'dark' : 'light');
  const resolveTheme = (setting) => (setting === 'dark' || setting === 'light' ? setting : systemTheme());

  const armBoot = () => {
    if (bootTimer || root.classList.contains('wk-booting')) return;
    if (document.readyState !== 'loading') return;
    root.classList.add('wk-booting');
    bootTimer = window.setTimeout(() => root.classList.remove('wk-booting'), 2600);
  };

  const enable = (theme) => {
    root.dataset.wkEnabled = '1';
    root.dataset.wkTheme = theme;
    armBoot();
    try {
      localStorage.setItem('wk8.enabled', '1');
      localStorage.setItem('wk8.theme', theme);
    } catch (_) {
      /* 存储被禁用时仍可工作 */
    }
  };

  const disable = () => {
    root.removeAttribute('data-wk-enabled');
    root.removeAttribute('data-wk-theme');
    root.classList.remove('wk-booting');
    try {
      localStorage.setItem('wk8.enabled', '0');
    } catch (_) {
      /* ignore */
    }
  };

  // 同步初值：上次退出时的本地镜像，保证首帧不闪。
  try {
    const enabled = localStorage.getItem('wk8.enabled') !== '0';
    if (enabled) enable(resolveTheme(localStorage.getItem('wk8.theme')));
  } catch (_) {
    enable(systemTheme());
  }

  // 以扩展存储为准，做一次异步校正（不阻塞页面解析）。
  try {
    chrome.storage.local.get(KEY, (obj) => {
      const s = obj && obj[KEY];
      if (!s) return;
      if (s.enabled === false) {
        disable();
        return;
      }
      enable(resolveTheme(s.theme));
    });
  } catch (_) {
    /* 扩展上下文失效时保持本地镜像 */
  }

  if (mq && mq.addEventListener) {
    mq.addEventListener('change', () => {
      try {
        chrome.storage.local.get(KEY, (obj) => {
          const s = obj && obj[KEY];
          if (!s || s.enabled === false) return;
          if (!s.theme || s.theme === 'auto') enable(systemTheme());
        });
      } catch (_) {
        /* ignore */
      }
    });
  }
})();
