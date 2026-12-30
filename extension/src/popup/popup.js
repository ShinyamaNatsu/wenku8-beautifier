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
    pointer: $('#pp-pointer'),
    pointerHint: $('#pp-pointer-hint'),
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
    fang: 'var(--wk-font-fang)',
    round: 'var(--wk-font-round)',
    mono: 'var(--wk-font-mono)',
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
    if (els.pointer) {
      const pointer = settings.pointer !== false;
      els.pointer.setAttribute('aria-checked', pointer ? 'true' : 'false');
      els.pointer.classList.toggle('is-on', pointer);
    }
    if (els.pointerHint) {
      els.pointerHint.textContent = enabled
        ? '隐藏系统鼠标，用随动的圆环作为指针；外观可在页面顶栏「纸间设置」中自定义'
        : '当前已暂停美化 · 鼠标光圆也不会生效';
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

    els.pointer &&
      els.pointer.addEventListener('click', () => {
        const cur = WK.settings.current;
        WK.settings.save({ pointer: !(cur && cur.pointer !== false) }).catch(() => {});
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

  // ============ GitHub Releases 更新检查 ============
  const UPDATE_KEY = 'wk8.update';
  const RELEASE_PREFIX = 'https://github.com/ShinyamaNatsu/wenku8-beautifier/releases/';
  const ASSET_PREFIX = `${RELEASE_PREFIX}download/`;
  const updateEls = {
    card: $('#pp-update'),
    status: $('#pp-update-status'),
    check: $('#pp-update-check'),
    detail: $('#pp-update-detail'),
    meta: $('#pp-update-meta'),
    notes: $('#pp-update-notes'),
    release: $('#pp-update-release'),
    asset: $('#pp-update-asset'),
  };
  let updateBusy = false;
  let updateInfo = null;

  function getVersion() {
    try {
      return chrome.runtime.getManifest().version || '0.0.0';
    } catch (_) {
      return '0.0.0';
    }
  }

  function formatWhen(value, withTime = true) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    try {
      return new Intl.DateTimeFormat(
        'zh-CN',
        withTime
          ? { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }
          : { year: 'numeric', month: 'numeric', day: 'numeric' }
      ).format(date);
    } catch (_) {
      return '';
    }
  }

  function safeReleaseUrl(value, download = false) {
    const prefix = download ? ASSET_PREFIX : RELEASE_PREFIX;
    return typeof value === 'string' && value.startsWith(prefix) ? value : '';
  }

  function renderUpdate(info) {
    if (!updateEls.card) return;
    updateInfo = info || null;
    const card = updateEls.card;
    const current = (updateInfo && updateInfo.currentVersion) || getVersion();
    const latest = (updateInfo && updateInfo.latestVersion) || '';

    if (!updateInfo) {
      card.dataset.state = 'loading';
      if (updateEls.status) updateEls.status.textContent = '正在检查更新…';
      if (updateEls.detail) updateEls.detail.hidden = true;
      return;
    }

    if (updateInfo.error) {
      card.dataset.state = 'error';
      if (updateEls.status) updateEls.status.textContent = `检查失败：${updateInfo.error}`;
    } else if (updateInfo.hasUpdate && latest) {
      card.dataset.state = 'update';
      if (updateEls.status) updateEls.status.textContent = `发现新版本 v${latest}`;
    } else if (!latest) {
      card.dataset.state = 'latest';
      if (updateEls.status) updateEls.status.textContent = '尚无已发布版本';
    } else {
      card.dataset.state = 'latest';
      if (updateEls.status) updateEls.status.textContent = `已是最新版本 v${latest}`;
    }

    const showDetail = Boolean(updateInfo.hasUpdate && latest);
    if (updateEls.detail) updateEls.detail.hidden = !showDetail;
    if (!showDetail) return;

    if (updateEls.meta) {
      const bits = [`当前 v${current}`, `最新 v${latest}`];
      if (updateInfo.publishedAt) bits.push(`发布 ${formatWhen(updateInfo.publishedAt, false)}`);
      updateEls.meta.textContent = bits.filter(Boolean).join(' · ');
    }
    if (updateEls.notes) {
      updateEls.notes.textContent = updateInfo.notes || '';
      updateEls.notes.hidden = !updateInfo.notes;
    }
    const releaseUrl = safeReleaseUrl(updateInfo.htmlUrl);
    if (updateEls.release) {
      if (releaseUrl) {
        updateEls.release.href = releaseUrl;
        updateEls.release.hidden = false;
      } else {
        updateEls.release.removeAttribute('href');
        updateEls.release.hidden = true;
      }
    }
    const assetUrl = safeReleaseUrl(updateInfo.zipUrl, true);
    if (updateEls.asset) {
      if (assetUrl) {
        updateEls.asset.href = assetUrl;
        updateEls.asset.hidden = false;
      } else {
        updateEls.asset.removeAttribute('href');
        updateEls.asset.hidden = true;
      }
    }
  }

  function sendRuntimeMessage(message) {
    return new Promise((resolve, reject) => {
      try {
        chrome.runtime.sendMessage(message, (response) => {
          const error = chrome.runtime.lastError;
          if (error) reject(new Error(error.message || 'runtime error'));
          else resolve(response);
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  async function requestUpdate(force) {
    if (updateBusy) return;
    updateBusy = true;
    if (updateEls.check) {
      updateEls.check.disabled = true;
      updateEls.check.textContent = '检查中…';
    }
    if (force && updateEls.card) {
      updateEls.card.dataset.state = 'loading';
      if (updateEls.status) updateEls.status.textContent = '正在检查更新…';
      if (updateEls.detail) updateEls.detail.hidden = true;
    }
    try {
      const info = await sendRuntimeMessage({ type: 'wk8:checkUpdate', force: Boolean(force) });
      if (info) renderUpdate(info);
      else if (force) renderUpdate({ ...(updateInfo || {}), currentVersion: getVersion(), error: '后台没有响应' });
    } catch (_) {
      if (force) renderUpdate({ ...(updateInfo || {}), currentVersion: getVersion(), error: '无法连接后台' });
    } finally {
      updateBusy = false;
      if (updateEls.check) {
        updateEls.check.disabled = false;
        updateEls.check.textContent = '检查';
      }
    }
  }

  function initUpdate() {
    const versionEl = $('#pp-version');
    if (versionEl) versionEl.textContent = `纸间 v${getVersion()}`;
    if (!updateEls.card) return;
    updateEls.card.dataset.state = 'loading';
    if (updateEls.status) updateEls.status.textContent = '正在检查更新…';
    if (updateEls.detail) updateEls.detail.hidden = true;

    try {
      chrome.storage.local.get(UPDATE_KEY, (stored) => {
        if (chrome.runtime.lastError) return;
        const info = stored && stored[UPDATE_KEY];
        if (info) renderUpdate(info);
      });
    } catch (_) {
      /* ignore */
    }
    try {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes[UPDATE_KEY]) renderUpdate(changes[UPDATE_KEY].newValue);
      });
    } catch (_) {
      /* ignore */
    }
    if (updateEls.check) {
      updateEls.check.addEventListener('click', () => {
        void requestUpdate(true);
      });
    }
    void requestUpdate(false);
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
  initUpdate();
})();
