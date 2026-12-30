/* 纸间 · 页内设置面板：从顶栏主题切换右侧的滑杆按钮打开 */
(() => {
  'use strict';
  const WK = (window.WK = window.WK || {});
  const THEMES = [
    ['auto', '自动'],
    ['light', '浅色'],
    ['dark', '深色'],
  ];
  const FONTS = [
    ['serif', '宋体'],
    ['sans', '黑体'],
    ['kai', '楷体'],
  ];
  let layer = null;
  let sheet = null;
  let built = false;
  let isOpen = false;
  let lastTrigger = null;
  let focusTimer = 0;
  let els = null;

  function currentSettings() {
    return WK.settings.current || WK.settings.DEFAULTS || {};
  }

  function setSwitch(node, on) {
    if (!node) return;
    node.setAttribute('aria-checked', on ? 'true' : 'false');
    node.classList.toggle('is-on', on);
  }

  function save(patch) {
    try {
      const result = WK.settings.save(patch);
      if (result && typeof result.catch === 'function') result.catch(() => {});
    } catch (_) {
      /* ignore */
    }
  }

  function updateOutputs(settings) {
    if (!els || !settings) return;
    const r = settings.reader || {};
    if (els.size) els.size.value = String(r.fontSize ?? 19);
    if (els.leading) els.leading.value = String(r.lineHeight ?? 2);
    if (els.sizeOut) els.sizeOut.textContent = `${Math.round(Number(r.fontSize ?? 19))} px`;
    if (els.leadingOut) els.leadingOut.textContent = Number(r.lineHeight ?? 2).toFixed(2);
  }

  function render(settings) {
    if (!els) return;
    const s = settings || currentSettings();
    for (const btn of els.themeButtons) {
      const active = btn.dataset.wkSettingsTheme === s.theme;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    setSwitch(els.pointerSwitch, s.pointer !== false);
    setSwitch(els.enabledSwitch, s.enabled !== false);
    for (const btn of els.fontButtons) {
      const active = btn.dataset.wkSettingsFont === (s.reader && s.reader.font);
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    updateOutputs(s);
  }

  function build() {
    if (layer && document.body && document.body.contains(layer)) return;
    const { el } = WK.dom;

    layer = el('div', { class: 'wk-settings-layer', id: 'wk-settings-layer', 'aria-hidden': 'true' });
    const scrim = el('div', { class: 'wk-settings-scrim', 'data-wk-settings-close': '' });
    sheet = el('section', {
      class: 'wk-settings-sheet',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'wk-settings-title',
    });

    const closeBtn = el(
      'button',
      { class: 'wk-icon-btn wk-settings-close', type: 'button', 'aria-label': '关闭纸间设置', title: '关闭' },
      el('span', { class: 'wk-icon', html: WK.icon('close', 18) })
    );
    const head = el(
      'header',
      { class: 'wk-settings-head' },
      el(
        'div',
        { class: 'wk-settings-brand' },
        el('span', { class: 'wk-settings-mark', html: WK.icons.brand(22) }),
        el(
          'div',
          { class: 'wk-settings-brand-text' },
          el('h2', { class: 'wk-settings-title', id: 'wk-settings-title' }, '纸间设置'),
          el('div', { class: 'wk-settings-sub' }, '外观、鼠标与阅读偏好')
        )
      ),
      closeBtn
    );

    const themeButtons = THEMES.map(([value, label]) =>
      el('button', { type: 'button', 'data-wk-settings-theme': value, 'aria-pressed': 'false' }, label)
    );
    const themeCard = el(
      'section',
      { class: 'wk-settings-card' },
      el('div', { class: 'wk-settings-card-head' },
        el('h3', { class: 'wk-settings-card-title' }, '界面主题'),
        el('span', { class: 'wk-settings-card-note' }, '即时切换')
      ),
      el('div', { class: 'wk-settings-seg', role: 'group', 'aria-label': '界面主题' }, themeButtons)
    );

    const pointerSwitch = el(
      'button',
      { class: 'wk-settings-switch', id: 'wk-settings-pointer', type: 'button', role: 'switch', 'aria-checked': 'true', 'aria-label': '鼠标光圆' },
      el('span', { class: 'wk-settings-switch-knob' })
    );
    const pointerCard = el(
      'section',
      { class: 'wk-settings-card' },
      el('div', { class: 'wk-settings-row' },
        el('div', { class: 'wk-settings-copy' },
          el('div', { class: 'wk-settings-label' }, '鼠标光圆', el('span', { class: 'wk-settings-badge' }, '试验')),
          el('div', { class: 'wk-settings-hint' }, '隐藏系统鼠标，用圆环作为指针；移动时缩小提亮，悬停按钮时磁吸变形')
        ),
        pointerSwitch
      )
    );

    const size = el('input', { id: 'wk-settings-size', type: 'range', min: '16', max: '30', step: '1' });
    const leading = el('input', { id: 'wk-settings-leading', type: 'range', min: '1.5', max: '2.4', step: '0.05' });
    const sizeOut = el('output', { id: 'wk-settings-size-out', for: 'wk-settings-size' }, '19 px');
    const leadingOut = el('output', { id: 'wk-settings-leading-out', for: 'wk-settings-leading' }, '2.00');
    const fontButtons = FONTS.map(([value, label]) =>
      el('button', { type: 'button', 'data-wk-settings-font': value, 'aria-pressed': 'false' }, label)
    );
    const readerCard = el(
      'section',
      { class: 'wk-settings-card' },
      el('div', { class: 'wk-settings-card-head' },
        el('h3', { class: 'wk-settings-card-title' }, '阅读器速调'),
        el('span', { class: 'wk-settings-card-note' }, '章节页 Aa 打开完整设置')
      ),
      el('div', { class: 'wk-settings-slider-row' },
        el('label', { for: 'wk-settings-size' }, '字号'),
        size,
        sizeOut
      ),
      el('div', { class: 'wk-settings-slider-row' },
        el('label', { for: 'wk-settings-leading' }, '行高'),
        leading,
        leadingOut
      ),
      el('div', { class: 'wk-settings-fonts', role: 'group', 'aria-label': '阅读字体' }, fontButtons)
    );

    const enabledSwitch = el(
      'button',
      { class: 'wk-settings-switch', id: 'wk-settings-enabled', type: 'button', role: 'switch', 'aria-checked': 'true', 'aria-label': '全站美化' },
      el('span', { class: 'wk-settings-switch-knob' })
    );
    const enabledCard = el(
      'section',
      { class: 'wk-settings-card' },
      el('div', { class: 'wk-settings-row' },
        el('div', { class: 'wk-settings-copy' },
          el('div', { class: 'wk-settings-label' }, '全站美化'),
          el('div', { class: 'wk-settings-hint' }, '关闭后恢复轻小说文库原始界面；可在工具栏弹窗重新开启')
        ),
        enabledSwitch
      )
    );

    const body = el('div', { class: 'wk-settings-body' }, themeCard, pointerCard, readerCard, enabledCard);
    const foot = el('p', { class: 'wk-settings-foot' }, '更改即时保存。更新检查与安装信息在工具栏弹窗中。');
    sheet.append(head, body, foot);
    layer.append(scrim, sheet);

    closeBtn.addEventListener('click', close);
    scrim.addEventListener('click', close);

    for (const btn of themeButtons) {
      btn.addEventListener('click', () => save({ theme: btn.dataset.wkSettingsTheme }));
    }
    pointerSwitch.addEventListener('click', () => {
      const s = currentSettings();
      save({ pointer: !(s && s.pointer !== false) });
    });
    enabledSwitch.addEventListener('click', () => {
      const s = currentSettings();
      save({ enabled: !(s && s.enabled !== false) });
    });
    for (const btn of fontButtons) {
      btn.addEventListener('click', () => save({ reader: { font: btn.dataset.wkSettingsFont } }));
    }
    const bindRange = (input, out, key, formatter) => {
      input.addEventListener('input', () => {
        if (out) out.textContent = formatter(Number(input.value));
      });
      input.addEventListener('change', () => {
        save({ reader: { [key]: Number(input.value) } });
      });
    };
    bindRange(size, sizeOut, 'fontSize', (v) => `${Math.round(v)} px`);
    bindRange(leading, leadingOut, 'lineHeight', (v) => v.toFixed(2));

    els = { closeBtn, themeButtons, pointerSwitch, enabledSwitch, size, leading, sizeOut, leadingOut, fontButtons };
    document.body.append(layer);
    render(currentSettings());
    built = true;
  }

  function updateTriggers(expanded) {
    document.querySelectorAll('[data-wk-settings-toggle]').forEach((btn) => {
      btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    });
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    window.clearTimeout(focusTimer);
    updateTriggers(false);
    const trigger = lastTrigger;
    lastTrigger = null;
    if (trigger && trigger.isConnected) trigger.focus();
    else if (document.activeElement instanceof HTMLElement && sheet && sheet.contains(document.activeElement)) document.activeElement.blur();
    if (layer) {
      layer.classList.remove('is-open');
      layer.setAttribute('aria-hidden', 'true');
    }
  }

  function open(trigger) {
    if (isOpen) return;
    build();
    if (!built) return;
    isOpen = true;
    lastTrigger = trigger instanceof Element ? trigger : document.activeElement;
    const searchClose = document.querySelector('.wk-search-panel:not([hidden]) .wk-search-close');
    if (searchClose) searchClose.click();
    render(currentSettings());
    layer.removeAttribute('aria-hidden');
    updateTriggers(true);
    requestAnimationFrame(() => {
      if (!isOpen) return;
      layer.classList.add('is-open');
      focusTimer = window.setTimeout(() => {
        if (isOpen && els && els.closeBtn) els.closeBtn.focus();
      }, 50);
    });
  }

  function toggle(trigger) {
    if (isOpen) close();
    else open(trigger);
  }

  function focusable() {
    if (!sheet) return [];
    return Array.from(
      sheet.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')
    ).filter((node) => node.offsetParent !== null || node === document.activeElement);
  }

  function onKeydown(event) {
    if (!isOpen) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (event.key === 'Tab') {
      const list = focusable();
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (event.shiftKey && (document.activeElement === first || !sheet.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
      return;
    }
    const target = event.target;
    const typing =
      target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
    if (!typing && (event.key === '/' || (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k')) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  document.addEventListener('click', (event) => {
    const trigger = event.target instanceof Element ? event.target.closest('[data-wk-settings-toggle]') : null;
    if (!trigger) return;
    event.preventDefault();
    toggle(trigger);
  });
  window.addEventListener('keydown', onKeydown, true);
  if (WK.settings && WK.settings.subscribe) {
    WK.settings.subscribe((next) => {
      if (built) render(next);
    });
  }

  WK.settingsPanel = {
    open,
    close,
    toggle,
    get isOpen() {
      return isOpen;
    },
  };
})();
