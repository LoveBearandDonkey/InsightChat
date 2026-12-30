/* Shared desktop layout, shortcuts and taskbar for the two entry pages. */
(() => {
  const desktop = document.getElementById('msiDesktop');
  const taskbar = desktop?.querySelector('.msi-taskbar');
  if (!taskbar) return;

  // VS Code, X Agent and Insight share these defaults and keep independent resize state.
  const HORIZONTAL_GAP = 24;
  const VERTICAL_GAP = 16;
  // The desktop excludes the presenter. Reserve the taskbar even while it is hidden by maximize.
  const bounds = () => ({
    width: desktop.clientWidth,
    height: Math.max(0, desktop.clientHeight - (taskbar.offsetHeight || 42)),
  });
  function defaultRect({ width, height } = bounds()) {
    return {
      x: HORIZONTAL_GAP,
      y: VERTICAL_GAP,
      w: Math.max(0, width - HORIZONTAL_GAP * 2),
      h: Math.max(0, height - VERTICAL_GAP * 2),
    };
  }
  window.MS_DEMO_WINDOW_LAYOUT = Object.freeze({ bounds, defaultRect });

  const isDemo = desktop.dataset.desktopHost === 'demo';
  if (!isDemo) desktop.dataset.desktopHost = 'insight';
  const root = new URL('../', document.currentScript.src || location.href);
  const desktopName = (host) => `msi-desktop-${encodeURIComponent(root.href)}-${host}`;
  const activateMessage = 'msi:activate-desktop-app';
  const localFile = root.protocol === 'file:';
  if (window === window.top) window.name = desktopName(desktop.dataset.desktopHost);
  const agentName = 'X Agent';
  window.MS_AGENT_NAME = agentName;
  const apps = [
    { id: 'code', label: 'Visual Studio Code', title: 'Visual Studio\nCode', route: 'demo/index.html?app=vscode', host: 'demo', local: isDemo },
    { id: 'agent', label: agentName, title: agentName, route: 'demo/index.html?app=msagent', host: 'demo', local: isDemo },
    { id: 'insight', label: 'MindStudio Insight', title: 'MindStudio\nInsight', route: 'app/pages/chat.html', host: 'insight', local: !isDemo },
    { id: 'notepad', label: '记事本', title: '记事本', local: true },
    { id: 'browser', label: 'Chrome 模拟浏览器', title: 'Chrome', local: true },
  ];

  let readyToActivate = document.readyState === 'complete';
  let pendingApp;
  function activatePendingApp() {
    if (!readyToActivate || !pendingApp) return;
    const shortcut = pendingApp.id === 'agent' ? 'desktopAgent' : 'msiDesktopShortcut';
    pendingApp = undefined;
    document.getElementById(shortcut)?.click();
  }
  document.addEventListener('DOMContentLoaded', () => {
    readyToActivate = true;
    activatePendingApp();
  }, { once: true });

  window.addEventListener('message', (event) => {
    if (event.data?.type !== activateMessage) return;
    if (localFile) {
      const fromFile = event.origin === 'null' || event.origin === root.origin;
      const related = event.source && (event.source === window.opener || event.source.opener === window);
      if (!fromFile || !related) return;
    } else if (event.origin !== root.origin) return;
    const app = apps.find(({ id, host }) => id === event.data.app && host === desktop.dataset.desktopHost);
    if (app) {
      pendingApp = app;
      activatePendingApp();
    }
  });

  function openLinkedDesktop(event, app, url, targetName) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

    // An empty URL selects a related named window without navigating it.
    const target = window.open('', targetName);
    if (!target) return;
    event.preventDefault();

    let newWindow = false;
    try { newWindow = target.location.href === 'about:blank'; }
    catch (_) { /* A file:// desktop may already be open in an opaque origin. */ }
    if (newWindow) target.location.replace(url.href);
    else target.postMessage({ type: activateMessage, app: app.id }, localFile ? '*' : url.origin);
    target.focus();
  }

  function appControl(app, shortcut) {
    const control = document.createElement(app.local ? 'button' : 'a');
    if (app.local) control.type = 'button';
    else {
      const url = new URL(app.route, root);
      control.href = url.href;
      control.target = desktopName(app.host);
      control.addEventListener('click', (event) => openLinkedDesktop(event, app, url, control.target));
    }
    control.className = shortcut ? 'msi-desktop-shortcut' : 'msi-taskbar-app';
    if (!shortcut && app.id === 'notepad') control.classList.add('msi-notepad-task');
    control.dataset.desktopApp = app.id;
    control.title = (shortcut ? '双击打开 ' : '打开 ') + app.label;
    control.setAttribute('aria-label', '打开 ' + app.label);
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
  // Keep the left margin clear of partially visible shortcut labels.
  shortcuts.style.left = HORIZONTAL_GAP + 'px';
  shortcuts.setAttribute('aria-label', '桌面快捷方式');
  shortcuts.append(...apps.map((app) => appControl(app, true)));

  // Keep both pointer clicks on the desktop until the native double-click completes.
  // Keyboard activation and requests from the other desktop use clicks with detail 0.
  shortcuts.addEventListener('click', (event) => {
    if (event.detail === 0) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  shortcuts.addEventListener('dblclick', (event) => {
    const shortcut = event.target.closest('.msi-desktop-shortcut');
    if (!shortcut || event.button !== 0) return;
    event.preventDefault();
    shortcut.click();
  });

  const note = document.createElement('aside');
  note.id = 'msiDesktopNote';
  note.className = 'msi-desktop-note';
  note.hidden = isDemo || window !== window.top;
  note.setAttribute('aria-labelledby', 'msiDesktopNoteTitle');
  note.innerHTML = `
    <header class="msi-desktop-note-header">
      <h2 id="msiDesktopNoteTitle">2026年12月18日更新</h2>
      <button class="msi-desktop-note-minimize" type="button" title="最小化便签" aria-label="最小化便签" aria-controls="msiDesktopNote">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10"/></svg>
      </button>
    </header>
    <ul>
      <li>在 Insight 的 level2 时间线里示意「智能诊断」，帮助用户分析、诊断、标注高亮timeline中隐含的问题，从问题证据一键定位原始泳道审查，极致降低门槛提高效率。</li>
      <li>${agentName} 的终端界面（TUI）样式与布局优化，与GUI切换更丝滑。</li>
      <li>记事本可以直接选标题级别，在编辑和预览间切换，还会记住你选择的浅色或深色主题。</li>
      <li>同一会话达到两轮时，侧边锚点能直接跳回对应的提问和回复，查阅长对话时少来回滚动。</li>
      <li>MindStudio Insight 和 ${agentName} 共用一套桌面，可从快捷方式或任务栏直接切换体验。</li>
      <li>优化了产品 Logo 和下拉菜单的样式，让应用标识和当前选项更容易辨认。</li>
    </ul>`;

  desktop.querySelector(':scope > #msiDesktopShortcut')?.remove();
  desktop.prepend(shortcuts, note);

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
  const restoreNote = document.createElement('button');
  restoreNote.type = 'button';
  restoreNote.className = 'msi-taskbar-app msi-desktop-note-task';
  restoreNote.hidden = !note.hidden;
  restoreNote.title = '恢复便签';
  restoreNote.setAttribute('aria-label', restoreNote.title);
  restoreNote.setAttribute('aria-controls', note.id);
  const noteIcon = document.createElement('span');
  noteIcon.className = 'msi-desktop-note-task-icon';
  noteIcon.setAttribute('aria-hidden', 'true');
  restoreNote.append(noteIcon);
  taskbar.querySelector('.msi-taskbar-spacer').before(...apps.map((app) => appControl(app, false)), restoreNote);

  const showDesktop = taskbar.querySelector('#showDesktop');
  if (!isDemo) {
    showDesktop.addEventListener('click', () => {
      document.getElementById('msiWindowMinimize')?.click();
      desktop.querySelector(':scope > .wzh-chat-panel.is-floating.is-open #trainChatCloseBtn')?.click();
    });
  }

  const minimizeNote = note.querySelector('.msi-desktop-note-minimize');
  let noteAnimation;
  minimizeNote.addEventListener('click', () => {
    restoreNote.hidden = false;
    restoreNote.focus({ preventScroll: true });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      note.hidden = true;
      return;
    }

    const start = note.getBoundingClientRect();
    const end = noteIcon.getBoundingClientRect();
    note.inert = true;
    const animation = note.animate([
      { transform: 'none', opacity: 1 },
      {
        transform: `translate(${end.x - start.x}px, ${end.y - start.y}px) scale(${end.width / start.width}, ${end.height / start.height})`,
        opacity: .35,
      },
    ], { duration: 180, easing: 'ease-in' });
    noteAnimation = animation;
    animation.onfinish = () => {
      if (noteAnimation !== animation) return;
      note.hidden = true;
      note.inert = false;
      noteAnimation = undefined;
    };
  });
  restoreNote.addEventListener('click', () => {
    noteAnimation?.cancel();
    noteAnimation = undefined;
    showDesktop.click();
    note.hidden = false;
    note.inert = false;
    restoreNote.hidden = true;
    minimizeNote.focus({ preventScroll: true });
  });
})();
