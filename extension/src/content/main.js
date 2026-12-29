/* 纸间 · 入口与路由 */
(() => {
  'use strict';
  const WK = window.WK;
  const root = document.documentElement;

  function clearBoot() {
    root.classList.remove('wk-booting');
  }

  function syncPointerFx(settings) {
    if (!WK.pointerfx) return;
    try {
      if (settings && settings.enabled !== false && settings.pointer !== false) WK.pointerfx.start();
      else WK.pointerfx.stop();
    } catch (error) {
      console.warn('[纸间] 鼠标动画初始化失败：', error);
    }
  }

  function clearRebuiltState() {
    document.body.classList.remove('wk-rebuilt', 'wk-reader-mode', 'wk-auth-mode');
    document.body.removeAttribute('data-wk-reader-theme');
    root.style.backgroundColor = '';
    root.style.overflow = '';
  }

  function fallbackToShell(error) {
    console.warn('[纸间] 页面重写失败，已回退为轻量外壳：', error);
    try {
      WK.shell.unmountRebuilt();
    } catch (_) {
      /* ignore */
    }
    const staleApp = document.getElementById('wk-app');
    if (staleApp) staleApp.remove();
    const staleHeader = document.getElementById('wk-header');
    if (staleHeader) staleHeader.remove();
    const staleFooter = document.getElementById('wk-footer');
    if (staleFooter) staleFooter.remove();
    clearRebuiltState();
    try {
      WK.generic.mount();
    } catch (err) {
      console.warn('[纸间] 轻量外壳挂载失败：', err);
    }
  }

  async function boot() {
    try {
      WK.shell.init();
      const settings = await WK.settings.load();

      if (!settings.enabled) {
        root.classList.remove('wk-booting');
        root.removeAttribute('data-wk-enabled');
        root.removeAttribute('data-wk-theme');
        WK.settings.attachStorage();
        WK.settings.subscribe((next, meta) => {
          if (meta && meta.enabledChanged && next.enabled) location.reload();
        });
        return;
      }

      root.dataset.wkEnabled = '1';
      WK.settings.attachStorage();
      WK.settings.applyAppearance(settings);

      let routeResult = null;

      const runRoute = () => {
        if (WK.reader.isReaderPath()) {
          routeResult = WK.reader.mount(settings);
          return;
        }
        if (WK.toc.isTocPath()) {
          WK.toc.mount(settings);
          return;
        }
        if (WK.book.isBookPath()) {
          WK.book.mount(settings);
          return;
        }
        if (WK.catalog.isCatalogPath()) {
          WK.catalog.mount(settings);
          return;
        }
        if (WK.top.isTopPath()) {
          WK.top.mount(settings);
          return;
        }
        if (WK.tags.isTagsPath()) {
          WK.tags.mount(settings);
          return;
        }
        if (WK.reviews.isReviewsPath()) {
          WK.reviews.mount(settings);
          return;
        }
        if (WK.bookcase && WK.bookcase.isBookcasePath()) {
          WK.bookcase.mount(settings);
          return;
        }
        if (WK.home.isHomePath()) {
          WK.home.mount(settings);
          return;
        }
        if (WK.login.isLoginPath()) {
          // 登录提交后原站会先返回一个中转页再跳转；没有登录表单时保持原样，避免闪一下外壳。
          if (!document.querySelector('.wk-auth-form, form[name="frmlogin"]')) return;
          WK.login.mount(settings);
          return;
        }
        WK.generic.mount();
      };

      try {
        runRoute();
      } catch (error) {
        routeResult = null;
        fallbackToShell(error);
      }

      // 全站封面 3D 悬停（书架页自己的书脊/封面由 bookcase 控制）。
      if (WK.hover3d) {
        try {
          WK.hover3d.start();
        } catch (error) {
          console.warn('[纸间] 3D 悬停初始化失败：', error);
        }
      }

      syncPointerFx(settings);

      // 挂载后刷新一次主题图标与页头元信息。
      WK.settings.applyAppearance(settings);

      WK.settings.subscribe((next, meta) => {
        if (meta && meta.enabledChanged) {
          location.reload();
          return;
        }
        if (!next.enabled) return;
        if (routeResult && typeof routeResult.applySettings === 'function') {
          try {
            routeResult.applySettings(next);
          } catch (error) {
            console.warn('[纸间] 应用设置失败：', error);
          }
        }
        syncPointerFx(next);
      });
    } catch (error) {
      console.warn('[纸间] 初始化失败：', error);
    } finally {
      clearBoot();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
