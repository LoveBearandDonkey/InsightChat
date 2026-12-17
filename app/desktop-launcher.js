/* Shared shortcuts and taskbar for the two desktop entry pages. */
(() => {
  const desktop = document.getElementById('msiDesktop');
  const taskbar = desktop?.querySelector('.msi-taskbar');
  if (!taskbar) return;

  const isDemo = desktop.dataset.desktopHost === 'demo';
  if (!isDemo) desktop.dataset.desktopHost = 'insight';
  const root = new URL('../', document.currentScript.src || location.href);
  const apps = [
    { id: 'code', label: 'Visual Studio Code', title: 'Visual Studio\nCode', route: 'demo/index.html', local: isDemo },
    { id: 'agent', label: 'MindStudio Agent', title: 'MindStudio\nAgent', route: 'demo/index.html?app=msagent', local: isDemo },
    { id: 'insight', label: 'MindStudio Insight', title: 'MindStudio\nInsight', route: 'app/pages/chat.html', local: !isDemo },
    { id: 'notepad', label: '备忘录', title: '备忘录', local: true },
  ];

  function appControl(app, shortcut) {
    const control = document.createElement(app.local ? 'button' : 'a');
    if (app.local) control.type = 'button';
    else control.href = new URL(app.route, root).href;
    control.className = shortcut ? 'msi-desktop-shortcut' : 'msi-taskbar-app';
    if (!shortcut && app.id === 'notepad') control.classList.add('msi-notepad-task');
    control.dataset.desktopApp = app.id;
    control.title = '打开 ' + app.label;
    control.setAttribute('aria-label', control.title);
    control.innerHTML = '<span class="msi-desktop-app-icon" aria-hidden="true"></span>';
    if (shortcut) {
      const label = document.createElement('span');
      label.className = 'msi-desktop-app-label';
      label.textContent = app.title;
      control.append(label);
    }
    if (app.id === (isDemo ? 'code' : 'insight')) {
      control.id = shortcut ? 'msiDesktopShortcut' : 'msiTaskbarApp';
    } else if (isDemo && app.id === 'agent') {
      control.id = shortcut ? 'desktopAgent' : 'taskbarAgent';
    }
    return control;
  }

  const shortcuts = document.createElement('nav');
  shortcuts.className = 'msi-desktop-launchers';
  shortcuts.setAttribute('aria-label', '桌面快捷方式');
  shortcuts.append(...apps.map((app) => appControl(app, true)));
  desktop.querySelector(':scope > #msiDesktopShortcut')?.remove();
  desktop.prepend(shortcuts);

  const searchIcon = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="m12.5 12.5 4 4"/></svg>';
  const search = searchIcon + '<span>在这里输入你要搜索的内容</span>';
  const chevron = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 10 5-5 5 5"/></svg>';
  taskbar.setAttribute('aria-label', '模拟 Windows 任务栏');
  taskbar.innerHTML = `
    <button class="msi-taskbar-start" id="msiTaskbarStart" type="button" title="切换壁纸" aria-label="切换壁纸">
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M1 2h8v7H1zm10 0h8v7h-8zM1 11h8v7H1zm10 0h8v7h-8z"/></svg>
    </button>
    ${isDemo ? '<button class="msi-taskbar-search" id="taskbarSearch" type="button">' + search + '</button>' :
      '<span class="msi-taskbar-search" aria-hidden="true">' + search + '</span>'}
    <span class="msi-taskbar-spacer"></span>
    <span class="msi-taskbar-tray">
      ${isDemo ? '<button type="button" id="presenterToggle" aria-controls="presenter" aria-expanded="false" title="展开演示控制台" aria-label="展开演示控制台">' + chevron + '</button>' : chevron}
    </span>
    <span class="msi-taskbar-tray" aria-hidden="true">中</span>
    <span class="msi-taskbar-tray" aria-hidden="true"><svg viewBox="0 0 18 18"><path d="M2 7.5a10 10 0 0 1 14 0M4.5 10a6.6 6.6 0 0 1 9 0M7 12.5a3 3 0 0 1 4 0"/><circle cx="9" cy="15" r="1" fill="currentColor" stroke="none"/></svg></span>
    <span class="msi-taskbar-tray" aria-hidden="true"><svg viewBox="0 0 18 18"><path d="M2 7h3l4-3v10l-4-3H2zM12 6a5 5 0 0 1 0 6m2-8a8 8 0 0 1 0 10"/></svg></span>
    <time class="msi-taskbar-clock" id="msiTaskbarClock" aria-label="当前时间"></time>
    <button id="showDesktop" class="msi-taskbar-show-desktop" type="button" title="显示桌面" aria-label="显示桌面"></button>`;
  taskbar.querySelector('.msi-taskbar-spacer').before(...apps.map((app) => appControl(app, false)));
  if (!isDemo) {
    taskbar.querySelector('#showDesktop').addEventListener('click', () => {
      document.getElementById('msiWindowMinimize')?.click();
      desktop.querySelector(':scope > .wzh-chat-panel.is-floating.is-open #trainChatCloseBtn')?.click();
    });
  }
})();
