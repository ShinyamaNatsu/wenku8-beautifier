/* 纸间 · 登录页重写 */
(() => {
  'use strict';
  const WK = (window.WK = window.WK || {});

  function isLoginPath() {
    return /^\/login\.php$/i.test(location.pathname);
  }

  function textOf(node) {
    return node ? node.textContent.replace(/\s+/g, ' ').trim() : '';
  }

  function mount(settings) {
    const originalForm = document.querySelector('form[name="frmlogin"]') || document.querySelector('form');
    if (!originalForm) throw new Error('未找到登录表单');
    const { el } = WK.dom;

    let action = '';
    try {
      action = new URL(originalForm.getAttribute('action') || '/login.php?do=submit', location.href).href;
    } catch (_) {
      action = new URL('/login.php?do=submit', location.origin).href;
    }
    const method = (originalForm.getAttribute('method') || 'post').toLowerCase() === 'get' ? 'get' : 'post';

    const hiddenFields = [];
    originalForm.querySelectorAll('input[type="hidden"]').forEach((input) => {
      const name = input.getAttribute('name');
      if (name) hiddenFields.push({ name, value: input.getAttribute('value') || '' });
    });
    if (!hiddenFields.some((field) => field.name === 'action')) hiddenFields.push({ name: 'action', value: 'login' });

    const usecookieOptions = [];
    const originalSelect = originalForm.querySelector('select[name="usecookie"]');
    if (originalSelect) {
      originalSelect.querySelectorAll('option').forEach((option) => {
        usecookieOptions.push({
          value: option.getAttribute('value') || '',
          label: textOf(option),
          selected: option.hasAttribute('selected'),
        });
      });
    }
    if (!usecookieOptions.length) {
      usecookieOptions.push({ value: '0', label: '浏览器进程', selected: true }, { value: '86400', label: '保存一天' }, { value: '2592000', label: '保存一月' }, { value: '315360000', label: '保存一年' });
    }

    let notice = '';
    for (const div of Array.from(document.querySelectorAll('div'))) {
      const t = textOf(div);
      if (!t || !/本站正式关闭|感谢每一位朋友/.test(t)) continue;
      if (div.querySelector('form, table')) continue;
      if (t.length <= 160) notice = t;
      if (notice) break;
    }

    const registerHref = (() => {
      const a = Array.from(document.querySelectorAll('a[href*="register.php"]'))[0];
      return a ? WK.dom.safeHref(a.getAttribute('href'), new URL('/register.php', location.origin).href) : new URL('/register.php', location.origin).href;
    })();
    const getpassHref = (() => {
      const a = Array.from(document.querySelectorAll('a[href*="getpass.php"]'))[0];
      return a ? WK.dom.safeHref(a.getAttribute('href'), new URL('/getpass.php', location.origin).href) : new URL('/getpass.php', location.origin).href;
    })();

    const main = el('main', { class: 'wk-auth' });

    // 左侧品牌舞台
    const stage = el('section', { class: 'wk-auth-stage', 'aria-label': '纸间' });
    const stageTop = el('div', { class: 'wk-auth-stage-top' });
    stageTop.append(
      el('a', { class: 'wk-auth-brand', href: WK.shell.homeUrl(), 'aria-label': '纸间 · 轻小说文库 首页' },
        el('span', { class: 'wk-brand-mark wk-brand-mark-light', html: WK.icons.brand(22) }),
        el('span', { class: 'wk-auth-brand-text' }, el('span', { class: 'wk-auth-brand-name' }, '纸间'), el('span', { class: 'wk-auth-brand-sub' }, '轻小说文库'))
      )
    );
    const stageCopy = el('div', { class: 'wk-auth-stage-copy' });
    stageCopy.append(
      el('span', { class: 'wk-auth-kicker' }, 'Zhijian · Reading'),
      el('h1', { class: 'wk-auth-headline' }, '在字里行间，', el('br'), '听见潮汐。'),
      el('p', { class: 'wk-auth-tagline' }, '把轻小说文库，重新排成一本书。')
    );
    const stageArt = el('div', { class: 'wk-auth-art', 'aria-hidden': 'true' });
    stageArt.innerHTML = `
      <span class="wk-auth-orbit wk-auth-orbit-a"></span>
      <span class="wk-auth-orbit wk-auth-orbit-b"></span>
      <span class="wk-auth-art-mark">${WK.icons.brand(300)}</span>
      <span class="wk-auth-wave wk-auth-wave-a"></span>
      <span class="wk-auth-wave wk-auth-wave-b"></span>
    `;
    const stageFoot = el('p', { class: 'wk-auth-stage-foot' }, '安静地读，认真地看。');
    stage.append(stageTop, stageCopy, stageArt, stageFoot);

    // 右侧表单
    const panel = el('section', { class: 'wk-auth-panel', 'aria-label': '登录' });
    const panelTop = el('div', { class: 'wk-auth-panel-top' });
    panelTop.append(
      el('a', { class: 'wk-auth-back', href: WK.shell.homeUrl() }, el('span', { class: 'wk-icon', html: WK.icon('arrowLeft', 17) }), el('span', {}, '返回首页')),
      el('button', { class: 'wk-icon-btn', type: 'button', 'data-wk-theme-toggle': '', 'aria-label': '切换深色模式' }, el('span', { class: 'wk-icon', html: WK.icon('moon', 18) })),
      WK.shell.settingsButton()
    );

    const card = el('div', { class: 'wk-auth-card' });
    card.append(el('span', { class: 'wk-kicker' }, 'Welcome back'));
    card.append(el('h2', { class: 'wk-auth-title' }, '登录轻小说文库'));
    card.append(el('p', { class: 'wk-auth-sub' }, '继续你的阅读。'));

    if (notice) {
      const details = el('details', { class: 'wk-auth-notice' });
      details.append(el('summary', {}, '站点历史公告'), el('p', {}, notice));
      card.append(details);
    }

    const form = el('form', { class: 'wk-auth-form', method, action });
    for (const field of hiddenFields) form.append(el('input', { type: 'hidden', name: field.name, value: field.value }));

    const fieldUser = el('div', { class: 'wk-field' });
    const userId = 'wk-auth-username';
    fieldUser.append(el('label', { for: userId }, '用户名或邮箱'));
    const userInput = el('input', {
      id: userId,
      class: 'wk-input',
      type: 'text',
      name: 'username',
      autocomplete: 'username',
      autocapitalize: 'off',
      spellcheck: 'false',
      maxlength: '30',
      required: true,
      placeholder: '输入用户名或邮箱',
    });
    fieldUser.append(userInput);
    form.append(fieldUser);

    const fieldPass = el('div', { class: 'wk-field' });
    const passId = 'wk-auth-password';
    fieldPass.append(el('label', { for: passId }, '密码'));
    const passWrap = el('div', { class: 'wk-password-wrap' });
    const passInput = el('input', {
      id: passId,
      class: 'wk-input',
      type: 'password',
      name: 'password',
      autocomplete: 'current-password',
      maxlength: '30',
      required: true,
      placeholder: '输入密码',
    });
    const passToggle = el('button', { class: 'wk-password-toggle', type: 'button', 'aria-label': '显示密码', title: '显示密码' }, el('span', { class: 'wk-icon', html: WK.icon('eye', 18) }));
    passWrap.append(passInput, passToggle);
    fieldPass.append(passWrap);
    form.append(fieldPass);

    const fieldCookie = el('div', { class: 'wk-field wk-field-cookie' });
    const cookieId = 'wk-auth-usecookie';
    fieldCookie.append(el('label', { for: cookieId }, '登录有效期'));
    const select = el('select', { id: cookieId, class: 'wk-input wk-select', name: 'usecookie' });
    for (const option of usecookieOptions) {
      select.append(el('option', { value: option.value, selected: option.selected || null }, option.label));
    }
    fieldCookie.append(select);
    form.append(fieldCookie);

    const submitBtn = el('button', { class: 'wk-btn wk-btn-primary wk-auth-submit', type: 'submit' },
      el('span', { class: 'wk-auth-submit-label' }, '登录'),
      el('span', { class: 'wk-icon', html: WK.icon('arrowRight', 18) })
    );
    form.append(submitBtn);

    const links = el('div', { class: 'wk-auth-links' });
    links.append(el('a', { href: registerHref }, '注册新账号'), el('a', { href: getpassHref }, '忘记密码'));
    form.append(links);

    passToggle.addEventListener('click', () => {
      const show = passInput.type === 'password';
      passInput.type = show ? 'text' : 'password';
      passToggle.innerHTML = `<span class="wk-icon">${WK.icon(show ? 'eyeOff' : 'eye', 18)}</span>`;
      const label = show ? '隐藏密码' : '显示密码';
      passToggle.setAttribute('aria-label', label);
      passToggle.setAttribute('title', label);
      passInput.focus();
    });
    form.addEventListener('submit', () => {
      if (!form.checkValidity()) return;
      submitBtn.disabled = true;
      submitBtn.classList.add('is-loading');
      const label = submitBtn.querySelector('.wk-auth-submit-label');
      if (label) label.textContent = '正在登录…';
    });
    card.append(form);
    card.append(el('p', { class: 'wk-auth-privacy' }, '账号与密码直接提交给轻小说文库站点，纸间不收集、不保存它们。'));

    panel.append(panelTop, card);
    main.append(stage, panel);

    document.body.classList.remove('wk-shell');
    document.body.classList.add('wk-rebuilt', 'wk-auth-mode');
    const app = WK.shell.createAppElement();
    app.append(main);
    document.body.append(app);

    if (settings && settings.enabled) WK.settings.applyAppearance(settings);
  }

  WK.login = { isLoginPath, mount };
})();
