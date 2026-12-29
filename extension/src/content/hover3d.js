/* 纸间 · 全站封面 3D 悬停：Steam 式跟随指针的透视倾斜 */
(() => {
  'use strict';
  const WK = (window.WK = window.WK || {});
  const COVER_TARGETS = '.wk-card-cover, .wk-cat-cover, .wk-book-cover, .wk-toc-cover, .wk-explore-cover';
  const COVER_IMG = /(?:img\.wenku8\.com)?\/image\/\d+\/\d+\//i;
  const seen = new WeakSet();
  let started = false;
  let observer = null;
  let reduceMotion = false;

  function canHover(event) {
    return !reduceMotion && event.pointerType !== 'touch';
  }

  function attach(target) {
    if (!target || seen.has(target)) return;
    seen.add(target);
    target.classList.add('wk-hover3d');

    target.addEventListener('pointerenter', (event) => {
      if (!canHover(event)) return;
      target.classList.add('is-hover3d');
    });

    target.addEventListener('pointermove', (event) => {
      if (!canHover(event)) return;
      const rect = target.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
      const py = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
      const rotateY = (px - 0.5) * 18;
      const rotateX = (0.5 - py) * 12;
      target.style.transform = `perspective(900px) translate3d(0, -4px, 12px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale(1.025)`;
    });

    const reset = () => {
      target.style.transform = '';
      target.classList.remove('is-hover3d');
    };
    target.addEventListener('pointerleave', reset);
    target.addEventListener('pointercancel', reset);
  }

  function collect(root = document) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll(COVER_TARGETS).forEach(attach);
    root.querySelectorAll('img').forEach((img) => {
      const src = img.getAttribute('src') || '';
      if (!COVER_IMG.test(src)) return;
      if (img.closest('.wk-shelf-page')) return;
      if (img.closest(COVER_TARGETS)) return;
      attach(img);
    });
  }

  function start() {
    if (started) return;
    started = true;
    reduceMotion = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    collect(document);
    if (!window.MutationObserver) return;
    observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node && node.nodeType === 1) collect(node);
        }
      }
    });
    observer.observe(document.body || document.documentElement, { childList: true, subtree: true });
  }

  function stop() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    started = false;
  }

  WK.hover3d = { start, stop, collect };
})();
