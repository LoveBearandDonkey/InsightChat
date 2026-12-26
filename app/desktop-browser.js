/* Simulated browser used by the Insight and Demo desktops. */
(() => {
  const desktop = document.getElementById('msiDesktop');
  const shortcut = desktop?.querySelector('.msi-desktop-shortcut[data-desktop-app="browser"]');
  const taskButton = desktop?.querySelector('.msi-taskbar-app[data-desktop-app="browser"]');
  if (!shortcut || !taskButton || !window.MS_FLOATING_WINDOW) return;

  const profilerSite = 'https://lovebearanddonkey.github.io/AI-Development-Toolchain/msProf/';
  const pageThemeMessage = 'msi:browser-page-theme';
  const presets = [
    {
      title: 'MindStudio Profiler',
      url: new URL('MindStudio-Profiler-AtomGit-20261124.html', profilerSite).href,
      header: 'header.gc-base-layout-header',
    },
    {
      title: '性能采集实验台',
      url: new URL('性能采集实验台.html', profilerSite).href,
      header: 'header.evidence-toolbar-band',
      extraStyles: 'body[data-page="sandbox"] .lab-page { padding-top: 8px; }',
      defaultTheme: 'calc',
      defaultSelected: true,
    },
  ];

  const icons = {
    minimize: '<path d="M4 12h12"/>',
    maximize: '<rect x="4" y="4" width="12" height="12" rx="1"/>',
    restore: '<rect x="3" y="7" width="10" height="10" rx="1"/><path d="M7 7V3h10v10h-4"/>',
    close: '<path d="m5 5 10 10M15 5 5 15"/>',
    plus: '<path d="M4 10h12M10 4v12"/>',
    back: '<path d="m10 4-6 6 6 6M4 10h12"/>',
    forward: '<path d="m10 4 6 6-6 6m6-6H4"/>',
    refresh: '<path d="M16 10a6 6 0 1 1-2-4.5L16 8m0-4v4h-4"/>',
    address: '<circle cx="10" cy="10" r="6.5"/><ellipse cx="10" cy="10" rx="3" ry="6.5"/><path d="M3.5 10h13"/>',
    menu: '<circle cx="10" cy="4" r="1"/><circle cx="10" cy="10" r="1"/><circle cx="10" cy="16" r="1"/>',
  };
  const icon = (name) => `<svg viewBox="0 0 20 20" aria-hidden="true">${icons[name]}</svg>`;
  const tool = (action, label, attributes = '') =>
    `<button class="msi-browser-tool" type="button" data-browser-action="${action}" title="${label}" aria-label="${label}" ${attributes}>${icon(action)}</button>`;

  const frame = document.createElement('section');
  frame.className = 'msi-browser';
  frame.id = 'msiDesktopBrowser';
  frame.hidden = true;
  frame.setAttribute('aria-label', 'Chrome 模拟浏览器');
  frame.innerHTML = `
    <header class="msi-browser-titlebar">
      <div class="msi-browser-tabstrip">
        <div class="msi-browser-tabs" role="tablist" aria-label="浏览器标签页"></div>
        ${tool('plus', '新建标签页')}
      </div>
      <div class="msi-browser-window-controls">
        ${tool('minimize', '最小化')}${tool('maximize', '最大化')}${tool('close', '关闭窗口')}
      </div>
    </header>
    <div class="msi-browser-navigation" role="group" aria-label="浏览器导航">
      <div class="msi-browser-history">
        ${tool('back', '后退', 'disabled')}${tool('forward', '前进', 'disabled')}${tool('refresh', '刷新', 'disabled')}
      </div>
      <label class="msi-browser-address">
        ${icon('address')}
        <input class="webview-address-text" type="text" aria-label="地址栏" placeholder="地址栏" readonly>
      </label>
      ${tool('menu', '浏览器菜单', 'popovertarget="msiBrowserMenu"')}
      <div class="msi-browser-menu" id="msiBrowserMenu" popover>
        <button type="button" data-browser-menu="new">新建标签页</button>
        <button type="button" data-browser-menu="close">关闭当前标签页</button>
        <div class="msi-browser-theme-options" role="group" aria-label="页面主题" hidden>
          <button type="button" data-browser-theme="calc" aria-pressed="false">浅色主题</button>
          <button type="button" data-browser-theme="chase" aria-pressed="false">深色主题</button>
        </div>
      </div>
    </div>
    <div class="msi-browser-pages"></div>`;
  desktop.append(frame);
  for (const control of [shortcut, taskButton]) control.setAttribute('aria-controls', frame.id);

  const action = (name) => frame.querySelector(`[data-browser-action="${name}"]`);
  const tabs = frame.querySelector('.msi-browser-tabs');
  const pages = frame.querySelector('.msi-browser-pages');
  const address = frame.querySelector('.msi-browser-address input');
  const menu = frame.querySelector('.msi-browser-menu');
  const themeOptions = menu.querySelector('.msi-browser-theme-options');
  const themeButtons = themeOptions.querySelectorAll('[data-browser-theme]');
  const maximize = action('maximize');
  const refresh = action('refresh');
  const tabButtons = () => Array.from(tabs.querySelectorAll('[role="tab"]'));
  const views = new WeakMap();
  let activeTab;
  let tabId = 0;

  function setActive(active) {
    frame.classList.toggle('is-active', active);
    taskButton.classList.toggle('is-active', active);
    if (!active) menu.hidePopover();
  }

  const edges = { n: '上边', e: '右边', s: '下边', w: '左边', ne: '右上角', se: '右下角', sw: '左下角', nw: '左上角' };
  const manager = window.MS_FLOATING_WINDOW({
    desktop,
    frame,
    header: frame.querySelector('header'),
    minSize: { w: 284, h: 200 },
    resizeClass: 'msi-window-resize',
    resizeLabel: (edge) => '调整浏览器窗口' + edges[edge],
    onActivate: () => setActive(true),
    onVisibility: (visible, maximized) => {
      taskButton.setAttribute('aria-expanded', String(visible));
      maximize.title = maximized ? '还原窗口' : '最大化';
      maximize.setAttribute('aria-label', maximize.title);
      maximize.innerHTML = icon(maximized ? 'restore' : 'maximize');
      if (!visible) setActive(false);
    },
  });

  function initializeEmbeddedPage(initialTheme, themeMessage) {
    if (initialTheme) {
      document.documentElement.dataset.msTheme = initialTheme;
      window.addEventListener('message', (event) => {
        if (event.source !== parent || event.data?.type !== themeMessage) return;
        const theme = event.data.theme;
        if (theme === 'calc' || theme === 'chase') document.documentElement.dataset.msTheme = theme;
      });
    }

    document.addEventListener('click', (event) => {
      const anchor = event.target.closest('a[href^="#"]');
      if (!anchor || event.defaultPrevented || event.ctrlKey || event.metaKey) return;
      const fragment = anchor.getAttribute('href').slice(1);
      let id = fragment;
      try { id = decodeURIComponent(fragment); } catch (_) { /* The saved document may use a literal ID. */ }
      const target = document.getElementById(id) || document.getElementById(fragment);
      if (fragment && !target) return;
      event.preventDefault();
      if (target) target.scrollIntoView();
      else window.scrollTo(0, 0);
    });
  }

  function updateThemeMenu(view) {
    themeOptions.hidden = !view.theme;
    for (const button of themeButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.browserTheme === view.theme));
    }
  }

  function syncPageTheme(view) {
    const embedded = view.page.querySelector('.msi-browser-content');
    // The sandboxed document has an opaque origin and only accepts messages from its parent.
    embedded?.contentWindow?.postMessage({ type: pageThemeMessage, theme: view.theme }, '*');
  }

  async function loadPage(view) {
    const { page, preset } = view;
    view.request?.abort();
    const request = new AbortController();
    view.request = request;
    const status = document.createElement('div');
    status.className = 'msi-browser-status';
    status.setAttribute('role', 'status');
    status.textContent = '正在加载' + preset.title;
    page.replaceChildren(status);

    try {
      const response = await fetch(preset.url, {
        credentials: 'omit',
        redirect: 'error',
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(24000)]),
      });
      if (!response.ok) throw new Error('Unable to fetch the preset page');
      const html = await response.text();
      const head = /<html\b[^>]*>(?:\s*<head\b[^>]*>)?/i;
      if (!head.test(html)) throw new Error('Preset page has no HTML document');
      if (request.signal.aborted) return;

      const embedded = document.createElement('iframe');
      embedded.className = 'msi-browser-content';
      embedded.title = preset.title;
      embedded.referrerPolicy = 'no-referrer';
      embedded.setAttribute('sandbox', 'allow-scripts allow-downloads allow-popups allow-popups-to-escape-sandbox');
      if (view.theme) embedded.addEventListener('load', () => syncPageTheme(view), { once: true, signal: request.signal });
      embedded.srcdoc = html.replace(head, (tag) => `${tag}
        <base href="${preset.url}" target="_blank">
        <style>
          ${preset.header} { display: none !important; }
          ${preset.extraStyles || ''}
        </style>
        <script>(${initializeEmbeddedPage.toString()})(${JSON.stringify(view.theme || '')}, ${JSON.stringify(pageThemeMessage)});<\/script>`);
      page.replaceChildren(embedded);
    } catch (_) {
      if (request.signal.aborted) return;
      const original = document.createElement('a');
      original.href = preset.url;
      original.target = '_blank';
      original.rel = 'noopener noreferrer';
      original.textContent = '打开原网页';
      status.replaceChildren('无法加载' + preset.title + '。点击刷新重试。', original);
    }
  }

  function selectTab(tab) {
    activeTab = tab;
    for (const button of tabButtons()) {
      const selected = button === tab;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
      views.get(button).page.hidden = !selected;
    }
    const view = views.get(tab);
    const { address: fullAddress, displayAddress } = window.MS_WEBVIEW_ADDRESS(view.preset?.url);
    address.value = displayAddress;
    address.title = fullAddress;
    refresh.disabled = !view.preset;
    updateThemeMenu(view);
    if (view.preset && !view.page.hasChildNodes()) loadPage(view);
    tab.focus({ preventScroll: true });
    tab.parentElement.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function addTab(preset) {
    const id = `msiBrowserTab${++tabId}`;
    const wrapper = document.createElement('div');
    wrapper.className = 'msi-browser-tab';
    wrapper.setAttribute('role', 'presentation');
    wrapper.innerHTML = `<button id="${id}" type="button" role="tab" aria-controls="${id}Page">${icon('address')}<span></span></button>
      ${tool('close', '关闭标签页', 'tabindex="-1"')}`;
    const tab = wrapper.firstElementChild;
    tab.lastElementChild.textContent = preset?.title || '新标签页';
    tab.title = tab.lastElementChild.textContent;
    const page = document.createElement('div');
    page.id = id + 'Page';
    page.className = 'msi-browser-page';
    page.setAttribute('role', 'tabpanel');
    page.setAttribute('aria-labelledby', id);
    page.tabIndex = 0;
    page.hidden = true;
    views.set(tab, { page, preset, theme: preset?.defaultTheme });
    tab.addEventListener('click', () => selectTab(tab));
    wrapper.lastElementChild.addEventListener('click', () => closeTab(tab));
    tabs.append(wrapper);
    pages.append(page);
    return tab;
  }

  function open() {
    manager.open();
    if (activeTab) {
      selectTab(activeTab);
      return;
    }
    const initialTabs = presets.map(addTab);
    selectTab(initialTabs.find((tab) => views.get(tab).preset.defaultSelected) || initialTabs[0]);
  }

  function minimize() {
    manager.hide();
    const target = taskButton.getClientRects().length ? taskButton : document.getElementById('msiWindowMinimize');
    target?.focus({ preventScroll: true });
  }

  function close() {
    minimize();
    for (const tab of tabButtons()) views.get(tab).request?.abort();
    tabs.replaceChildren();
    pages.replaceChildren();
    activeTab = undefined;
  }

  function closeTab(tab) {
    const buttons = tabButtons();
    const index = buttons.indexOf(tab);
    const next = buttons[index + 1] || buttons[index - 1];
    if (!next) return close();
    const view = views.get(tab);
    view.request?.abort();
    tab.parentElement.remove();
    view.page.remove();
    selectTab(tab === activeTab ? next : activeTab);
  }

  tabs.addEventListener('keydown', (event) => {
    if (event.target !== activeTab || event.ctrlKey || event.altKey || event.metaKey) return;
    const buttons = tabButtons();
    const index = buttons.indexOf(activeTab);
    const next = {
      ArrowLeft: buttons[(index - 1 + buttons.length) % buttons.length],
      ArrowRight: buttons[(index + 1) % buttons.length],
      Home: buttons[0],
      End: buttons.at(-1),
    }[event.key];
    if (next) selectTab(next);
    else if (event.key === 'Delete') closeTab(activeTab);
    else return;
    event.preventDefault();
  });

  menu.querySelector('[data-browser-menu="new"]').addEventListener('click', () => {
    menu.hidePopover();
    selectTab(addTab());
  });
  menu.querySelector('[data-browser-menu="close"]').addEventListener('click', () => {
    menu.hidePopover();
    closeTab(activeTab);
  });
  for (const button of themeButtons) {
    button.addEventListener('click', () => {
      const view = views.get(activeTab);
      if (!view?.theme) return;
      view.theme = button.dataset.browserTheme;
      updateThemeMenu(view);
      syncPageTheme(view);
    });
  }

  function deactivateOnOtherWindow(event) {
    if (event.target.closest('.pto-ide-frame, .agent-client, #trainChatPanel, .msi-notepad, [data-desktop-app]:not([data-desktop-app="browser"])')) {
      setActive(false);
    }
  }

  shortcut.addEventListener('click', open);
  taskButton.addEventListener('click', () => frame.classList.contains('is-active') ? minimize() : open());
  action('minimize').addEventListener('click', minimize);
  maximize.addEventListener('click', manager.maximize);
  frame.querySelector('.msi-browser-window-controls [data-browser-action="close"]').addEventListener('click', close);
  action('plus').addEventListener('click', () => selectTab(addTab()));
  refresh.addEventListener('click', () => loadPage(views.get(activeTab)));
  frame.addEventListener('focusin', manager.activate);
  document.addEventListener('pointerdown', deactivateOnOtherWindow, true);
  document.addEventListener('focusin', deactivateOnOtherWindow);
  document.addEventListener('msi:window-activated', () => setActive(false));
  document.getElementById('showDesktop')?.addEventListener('click', manager.hide);
})();
