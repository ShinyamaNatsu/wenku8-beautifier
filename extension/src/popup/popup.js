/* 纸间 · 扩展弹窗 */
(async () => {
  'use strict';
  const WK = window.WK;
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const root = document.documentElement;

  const mark = $('#pp-mark');
  if (mark) mark.innerHTML = WK.icons.brand(22);

  const els = {
    enabled: $('#pp-enabled'),
    enabledHint: $('#pp-enabled-hint'),
    themeSeg: $('#pp-theme-seg'),
    themeToggle: $('#pp-theme-toggle'),
    previewText: $('#pp-preview-text'),
    fonts: $('#pp-fonts'),
    size: $('#pp-size'),
    sizeOut: $('#pp-size-out'),
    leading: $('#pp-leading'),
    leadingOut: $('#pp-leading-out'),
  };

  const FONT_FAMILY = {
    serif: 'var(--wk-font-serif)',
    sans: 'var(--wk-font-ui)',
    kai: 'var(--wk-font-kai)',
  };

  function render(settings) {
    const enabled = settings.enabled !== false;
    const theme = WK.settings.resolveTheme(settings.theme);
    root.dataset.wkEnabled = '1';
    root.dataset.wkTheme = theme;
    root.style.colorScheme = theme;

    if (els.enabled) {
      els.enabled.setAttribute('aria-checked', enabled ? 'true' : 'false');
      els.enabled.classList.toggle('is-on', enabled);
    }
    if (els.enabledHint) {
      els.enabledHint.textContent = enabled ? '关闭后恢复轻小说文库原始界面' : '当前显示为原始界面 · 已暂停美化';
    }
    if (els.themeToggle) {
      els.themeToggle.innerHTML = `<span class="wk-icon">${WK.icon(theme === 'dark' ? 'sun' : 'moon', 18)}</span>`;
      const label = theme === 'dark' ? '切换到浅色模式' : '切换到深色模式';
      els.themeToggle.setAttribute('aria-label', label);
      els.themeToggle.setAttribute('title', label);
    }

    $$('#pp-theme-seg button').forEach((btn) => {
      const active = btn.dataset.theme === settings.theme;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    $$('#pp-fonts button').forEach((btn) => {
      const active = btn.dataset.font === settings.reader.font;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    if (els.size) {
      els.size.value = String(settings.reader.fontSize);
      els.size.disabled = !enabled;
    }
    if (els.leading) {
      els.leading.value = String(settings.reader.lineHeight);
      els.leading.disabled = !enabled;
    }
    if (els.sizeOut) els.sizeOut.textContent = `${settings.reader.fontSize} px`;
    if (els.leadingOut) els.leadingOut.textContent = Number(settings.reader.lineHeight).toFixed(2);

    // 速调预览：把页面字号按比例缩到弹窗的小样里
    const previewBox = $('#pp-preview');
    if (previewBox) {
      previewBox.dataset.font = settings.reader.font;
      previewBox.dataset.align = settings.reader.align;
      previewBox.dataset.indent = settings.reader.indent ? 'true' : 'false';
    }
    if (els.previewText) {
      const sample = Math.max(13, Math.min(19, Math.round(settings.reader.fontSize * 0.8)));
      els.previewText.style.fontFamily = FONT_FAMILY[settings.reader.font] || FONT_FAMILY.serif;
      els.previewText.style.fontSize = `${sample}px`;
      els.previewText.style.lineHeight = String(settings.reader.lineHeight);
      els.previewText.style.textAlign = settings.reader.align === 'justify' ? 'justify' : 'left';
      els.previewText.style.textIndent = settings.reader.indent ? '2em' : '0';
      els.previewText.style.letterSpacing = settings.reader.font === 'sans' ? '0.01em' : '0.02em';
    }
  }

  function bind() {
    els.enabled &&
      els.enabled.addEventListener('click', () => {
        const cur = WK.settings.current;
        WK.settings.save({ enabled: !(cur && cur.enabled) }).catch(() => {});
      });

    els.themeToggle &&
      els.themeToggle.addEventListener('click', () => {
        WK.settings.toggleTheme().catch(() => {});
      });

    els.themeSeg &&
      els.themeSeg.addEventListener('click', (event) => {
        const btn = event.target instanceof Element ? event.target.closest('button[data-theme]') : null;
        if (!btn) return;
        WK.settings.save({ theme: btn.dataset.theme }).catch(() => {});
      });

    els.fonts &&
      els.fonts.addEventListener('click', (event) => {
        const btn = event.target instanceof Element ? event.target.closest('button[data-font]') : null;
        if (!btn) return;
        WK.settings.save({ reader: { font: btn.dataset.font } }).catch(() => {});
      });

    const previewRange = (input, key, formatter) => {
      if (!input) return;
      const out = key === 'fontSize' ? els.sizeOut : els.leadingOut;
      input.addEventListener('input', () => {
        if (out) out.textContent = formatter(Number(input.value));
      });
      input.addEventListener('change', () => {
        WK.settings.save({ reader: { [key]: Number(input.value) } }).catch(() => {});
      });
    };
    previewRange(els.size, 'fontSize', (v) => `${v} px`);
    previewRange(els.leading, 'lineHeight', (v) => v.toFixed(2));
  }

  bind();
  const settings = await WK.settings.load();
  render(settings);
  WK.settings.attachStorage();
  WK.settings.subscribe((next, meta) => {
    if (meta && meta.enabledChanged && next.enabled) {
      // 弹窗保持开启状态；页面会被内容脚本自动重载
    }
    render(next);
  });
})();
