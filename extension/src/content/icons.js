/* 纸间 · 内联图标（线性、1.6 描边，随文字颜色变化） */
(() => {
  'use strict';
  const WK = (window.WK = window.WK || {});

  const stroke = (paths, size = 20, extra = '') =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${paths}</svg>`;

  const icons = {
    search: (s) => stroke('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.2 4.2"/>', s),
    sun: (s) =>
      stroke(
        '<circle cx="12" cy="12" r="4"/><path d="M12 2.6v2.2M12 19.2v2.2M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M2.6 12h2.2M19.2 12h2.2M4.2 19.8l1.6-1.6M18.2 5.8l1.6-1.6"/>',
        s
      ),
    moon: (s) => stroke('<path d="M20.2 14.4A8.4 8.4 0 0 1 9.6 3.8a8.4 8.4 0 1 0 10.6 10.6Z"/>', s),
    monitor: (s) => stroke('<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M8.5 20h7M12 16.5V20"/>', s),
    palette: (s) =>
      stroke(
        '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.3 0 2.1-.8 2.1-1.9 0-.6-.2-1.1-.5-1.5-.4-.4-.6-.9-.6-1.4 0-1 .8-1.9 1.9-1.9h1.7a3.4 3.4 0 0 0 3.4-3.4c0-3.9-3.5-6.9-8-6.9Z"/><circle cx="8" cy="9" r=".7" fill="currentColor" stroke="none"/><circle cx="11.4" cy="6.9" r=".7" fill="currentColor" stroke="none"/><circle cx="15.1" cy="8" r=".7" fill="currentColor" stroke="none"/>',
        s
      ),
    sliders: (s) => stroke('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>', s),
    close: (s) => stroke('<path d="m6 6 12 12M18 6 6 18"/>', s),
    menu: (s) => stroke('<path d="M4 7h16M4 12h16M4 17h16"/>', s),
    arrowLeft: (s) => stroke('<path d="M19 12H5M11 6l-6 6 6 6"/>', s),
    arrowRight: (s) => stroke('<path d="M5 12h14M13 6l6 6-6 6"/>', s),
    arrowUpRight: (s) => stroke('<path d="M7 17 17 7M9 7h8v8"/>', s),
    arrowUp: (s) => stroke('<path d="M12 19V5M6 11l6-6 6 6"/>', s),
    chevronDown: (s) => stroke('<path d="m6 9 6 6 6-6"/>', s),
    chevronRight: (s) => stroke('<path d="m9 6 6 6-6 6"/>', s),
    eye: (s) => stroke('<path d="M2.6 12S6 5.8 12 5.8 21.4 12 21.4 12 18 18.2 12 18.2 2.6 12 2.6 12Z"/><circle cx="12" cy="12" r="2.6"/>', s),
    eyeOff: (s) =>
      stroke('<path d="M3 3l18 18M10.6 6.1c.5-.2 1-.3 1.4-.3 6 0 9.4 6.2 9.4 6.2a17 17 0 0 1-2.7 3.5M6.4 7.4A17 17 0 0 0 2.6 12s3.4 6.2 9.4 6.2c1.5 0 2.9-.4 4.1-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>', s),
    toc: (s) => stroke('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>', s),
    download: (s) => stroke('<path d="M12 3.5v11M7.5 10.5 12 15l4.5-4.5M4.5 20h15"/>', s),
    bookmark: (s) => stroke('<path d="M6.5 3.5h11v17L12 16.8l-5.5 3.7v-17Z"/>', s),
    external: (s) => stroke('<path d="M14 4h6v6M20 4l-9 9M18 14v4.5A1.5 1.5 0 0 1 16.5 20h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>', s),
    clock: (s) => stroke('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.2V12l3.2 2"/>', s),
    reset: (s) => stroke('<path d="M4.5 4.5v5h5"/><path d="M4.8 9.5A8 8 0 1 1 6.2 18"/>', s),
    expand: (s) => stroke('<path d="M8 3.5H3.5V8M16 3.5h4.5V8M20.5 16v4.5H16M8 20.5H3.5V16"/>', s),
    collapse: (s) => stroke('<path d="M3.5 8H8V3.5M20.5 8H16V3.5M16 20.5V16h4.5M3.5 16H8v4.5"/>', s),
    plus: (s) => stroke('<path d="M12 5v14M5 12h14"/>', s),
    minus: (s) => stroke('<path d="M5 12h14"/>', s),
    book: (s) => stroke('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15.5H6.5A2.5 2.5 0 0 0 4 21V5.5Z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20M8 7.5h8"/>', s),
    user: (s) => stroke('<circle cx="12" cy="8" r="3.5"/><path d="M4.5 20c.8-3.7 3.7-5.7 7.5-5.7s6.7 2 7.5 5.7"/>', s),
    check: (s) => stroke('<path d="m4.5 12.5 5 5 10-11"/>', s),
    info: (s) => stroke('<circle cx="12" cy="12" r="8.5"/><path d="M12 10.8v5M12 7.6v.2"/>', s),
    lock: (s) => stroke('<rect x="4.5" y="10" width="15" height="10.5" rx="2"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/>', s),
    heart: (s) => stroke('<path d="M12 20.2S3.8 15.5 3.8 9.4A4.5 4.5 0 0 1 12 6.6a4.5 4.5 0 0 1 8.2 2.8c0 6.1-8.2 10.8-8.2 10.8Z"/>', s),
    quote: (s) => stroke('<path d="M9.5 6.5C6.5 7.5 4.5 10 4.5 13.5v4h5.5v-5.5H7.2c0-1.8 1-3.2 3-3.8l-.7-1.7ZM19.5 6.5c-3 1-5 3.5-5 7v4H20v-5.5h-2.8c0-1.8 1-3.2 3-3.8l-.7-1.7Z"/>', s),
    bookOpen: (s) => stroke('<path d="M3.5 5.2c2.8-.9 5.6-.8 8.5.6 2.9-1.4 5.7-1.5 8.5-.6v14c-2.8-.9-5.6-.8-8.5.6-2.9-1.4-5.7-1.5-8.5-.6v-14Z"/><path d="M12 5.8v14"/>', s),
  };

  const brand = (size = 22) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 19.4c-1.8-1.7-4.7-4.2-6.5-6.5C3.8 10.9 2.8 8.3 2.3 5.8c1.9 1 4.7 2.5 6.7 3.7 1.2.7 2.2 1.7 2.9 2.8.8-1.1 1.8-2.1 3-2.8 2-1.2 4.8-2.7 6.7-3.7-.5 2.5-1.5 5.1-3.2 7.1-1.8 2.3-4.6 4.8-6.4 6.5Z"/><circle cx="12" cy="21.2" r="1" opacity=".55"/></svg>`;

  const sparkle = (size = 16) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5c.7 4.7 2.8 6.8 7.5 7.5-4.7.7-6.8 2.8-7.5 7.5-.7-4.7-2.8-6.8-7.5-7.5 4.7-.7 6.8-2.8 7.5-7.5Z" opacity=".9"/></svg>`;

  WK.icons = { ...icons, brand, sparkle };
  WK.icon = (name, size) => {
    const fn = WK.icons[name];
    return typeof fn === 'function' ? fn(size) : '';
  };
})();
