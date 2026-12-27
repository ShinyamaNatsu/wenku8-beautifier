/* 纸间 · 通用页面：保留站点功能，只替换外壳与排版 */
(() => {
  'use strict';
  const WK = (window.WK = window.WK || {});

  function mount() {
    document.body.classList.remove('wk-rebuilt');
    WK.shell.mountShell();
  }

  WK.generic = { mount };
})();
