/* Local Markdown notes for the simulated desktops. */
(() => {
  const desktop = document.getElementById('msiDesktop');
  const shortcut = desktop?.querySelector('.msi-desktop-shortcut[data-desktop-app="notepad"]');
  const taskButton = desktop?.querySelector('.msi-notepad-task');
  if (!shortcut || !taskButton) return;

  const { renderMarkdown, mountToolbar, headingLevel, setHeadingLevel } = window.MSI_MARKDOWN_EDITOR;
  const legacyKey = 'msi-desktop-notepad-v1';
  const storageKey = 'msi-desktop-notepad-v2';
  const activeKey = 'msi-desktop-notepad-tab';
  const themeKey = 'msi-desktop-notepad-theme';
  const themePaths = {
    calc: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
    chase: 'M12 3a6.5 6.5 0 0 0 7.8 8.8A8 8 0 1 1 12 3z',
  };
  const icon = '<span class="msi-notepad-icon" aria-hidden="true"></span>';

  shortcut.setAttribute('aria-controls', 'msiDesktopNotepad');
  taskButton.setAttribute('aria-controls', 'msiDesktopNotepad');

  const frame = document.createElement('section');
  frame.id = 'msiDesktopNotepad';
  frame.className = 'msi-notepad';
  frame.setAttribute('role', 'dialog');
  frame.setAttribute('aria-labelledby', 'msiNotepadTitle');
  frame.hidden = true;
  frame.innerHTML = `
    <header class="msi-notepad-titlebar">
      ${icon}<h2 id="msiNotepadTitle" class="msi-notepad-sr-only">记事本</h2>
      <div class="msi-notepad-tabs" role="tablist" aria-label="记事本页签"></div>
      <button type="button" data-new-tab title="新建页签" aria-label="新建页签">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M8 3v10"/></svg>
      </button>
      <span class="msi-notepad-titlebar-space"></span>
      <button type="button" data-minimize title="最小化" aria-label="最小化">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10"/></svg>
      </button>
      <button type="button" data-maximize title="最大化" aria-label="最大化">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3h10v10H3z"/></svg>
      </button>
      <button type="button" data-close title="关闭记事本" aria-label="关闭记事本">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8"/></svg>
      </button>
    </header>
    <div class="msi-notepad-tools" role="group" aria-label="记事本工具栏">
      <div class="msi-notepad-mode-tabs" role="tablist" aria-label="记事本视图">
        <button id="msiNotepadEditTab" data-mode="edit" type="button" role="tab" aria-controls="msiNotepadEdit" aria-selected="true">编辑</button>
        <button id="msiNotepadPreviewTab" data-mode="preview" type="button" role="tab" aria-controls="msiNotepadPreview" aria-selected="false" tabindex="-1">预览</button>
      </div>
      <div class="msi-notepad-formatting">
        <div class="msi-markdown-tools" role="group" aria-label="Markdown 格式"></div>
        <button class="msi-notepad-icon-button msi-notepad-more-button" type="button" title="更多工具" aria-label="更多工具" popovertarget="msiNotepadMore" hidden>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>
        </button>
        <div class="msi-markdown-tools msi-notepad-more" id="msiNotepadMore" role="group" aria-label="更多工具" popover="auto"></div>
      </div>
      <select class="msi-notepad-text-style" aria-label="文字样式">
        <option value="0">正文</option>
        <option value="1">一级标题</option>
        <option value="2">二级标题</option>
        <option value="3">三级标题</option>
      </select>
      <button class="msi-notepad-icon-button" type="button" data-notepad-theme aria-label="深色主题" aria-pressed="false" title="切换到深色主题">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg>
      </button>
    </div>
    <div class="msi-notepad-document" id="msiNotepadDocument" role="tabpanel">
      <div class="msi-notepad-edit" id="msiNotepadEdit" role="tabpanel" aria-labelledby="msiNotepadEditTab">
        <textarea aria-label="记事本内容" placeholder="写下要记的内容…"></textarea>
      </div>
      <div class="msi-notepad-preview msi-markdown-preview" id="msiNotepadPreview" role="tabpanel" aria-labelledby="msiNotepadPreviewTab" tabindex="0" hidden></div>
    </div>
    <footer class="msi-notepad-statusbar">
      <span data-caret></span><span data-count></span><span data-status role="status" hidden></span>
    </footer>`;
  desktop.append(frame);

  const editor = frame.querySelector('textarea');
  const editPanel = frame.querySelector('.msi-notepad-edit');
  const preview = frame.querySelector('.msi-notepad-preview');
  const modeTabs = Array.from(frame.querySelectorAll('[data-mode]'));
  const tabs = frame.querySelector('.msi-notepad-tabs');
  const tabPanel = frame.querySelector('.msi-notepad-document');
  const status = frame.querySelector('[data-status]');
  const caretStatus = frame.querySelector('[data-caret]');
  const characterCount = frame.querySelector('[data-count]');
  const textStyle = frame.querySelector('.msi-notepad-text-style');
  const themeButton = frame.querySelector('[data-notepad-theme]');
  const moreButton = frame.querySelector('.msi-notepad-more-button');
  const moreTools = frame.querySelector('.msi-notepad-more');
  const maximizeButton = frame.querySelector('[data-maximize]');
  const resizeEdges = { n: '上边缘', e: '右边缘', s: '下边缘', w: '左边缘', ne: '右上角', se: '右下角', sw: '左下角', nw: '左上角' };
  let composing = false;
  let unsaved = false;
  let notes = [{ id: 'initial', text: '', closed: 0 }];
  let activeId;

  function report(message) {
    status.textContent = message;
    status.hidden = !message;
  }

  function readNotes() {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (Array.isArray(saved) && saved.some((note) => !note.closed)) return saved;
    return [{ id: 'initial', text: localStorage.getItem(legacyKey) || '', closed: 0 }];
  }

  function load() {
    try {
      notes = readNotes();
    } catch (_) {
      report('此浏览器无法保存记事本');
    }
    const active = notes.find((note) => note.id === activeId && !note.closed) || notes.find((note) => !note.closed);
    activateNote(active.id);
  }

  function changeNotes(change) {
    if (!unsaved) {
      try { notes = readNotes(); } catch (_) { /* Keep the current notes in memory. */ }
    }
    change(notes);
    try {
      localStorage.setItem(storageKey, JSON.stringify(notes));
      unsaved = false;
      report('');
    } catch (_) {
      unsaved = true;
      report('保存失败，请复制内容备份');
    }
  }

  function openNotes() {
    return notes.filter((note) => !note.closed);
  }

  function noteTitle(text) {
    return text.trimStart().split('\n', 1)[0]
      .replace(/^(?:#{1,6}|[-*+]|\d+[.)])\s+/, '')
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/<\/?u>|[*`~]/g, '')
      .trim().slice(0, 64) || '无标题';
  }

  function updateTab(tab, note) {
    const button = tab.firstElementChild;
    const title = noteTitle(note.text);
    const active = note.id === activeId;
    button.textContent = title;
    button.title = title;
    button.tabIndex = active ? 0 : -1;
    button.setAttribute('aria-selected', String(active));
    tab.classList.toggle('is-selected', active);
    tab.lastElementChild.setAttribute('aria-label', '关闭 ' + title);
  }

  function renderTabs() {
    const open = openNotes();
    if (open.length !== tabs.children.length || open.some((note, index) => tabs.children[index].dataset.note !== note.id)) {
      tabs.replaceChildren(...open.map((note) => {
        const tab = document.createElement('div');
        tab.className = 'msi-notepad-tab';
        tab.dataset.note = note.id;
        tab.setAttribute('role', 'presentation');
        tab.innerHTML = '<button type="button" role="tab" aria-controls="msiNotepadDocument"></button>' +
          '<button type="button" tabindex="-1" data-close-tab title="关闭页签">' +
          '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m5 5 6 6m0-6-6 6"/></svg></button>';
        tab.firstElementChild.id = 'msiNotepadTab-' + note.id;
        return tab;
      }));
    }
    open.forEach((note, index) => updateTab(tabs.children[index], note));
  }

  function updateStatus() {
    const caret = editor.selectionStart;
    const before = editor.value.slice(0, caret);
    const line = before.split('\n').length;
    const column = caret - before.lastIndexOf('\n');
    caretStatus.textContent = '行 ' + line + '，列 ' + column;
    textStyle.value = String(headingLevel(editor));
  }

  function updateCount() {
    const text = editor.value.replace(/data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/]+=*/gi, '');
    characterCount.textContent = text.length + ' 字符';
  }

  function activateNote(id) {
    const note = notes.find((item) => item.id === id);
    if (!note) return;
    activeId = id;
    try { sessionStorage.setItem(activeKey, id); } catch (_) { /* The current tab remains selected. */ }
    if (editor.value !== note.text) editor.value = note.text;
    tabPanel.setAttribute('aria-labelledby', 'msiNotepadTab-' + id);
    renderTabs();
    updateStatus();
    updateCount();
    if (!preview.hidden) renderPreview();
  }

  function save() {
    changeNotes((items) => {
      const note = items.find((item) => item.id === activeId);
      if (note) note.text = editor.value;
      else items.push({ id: activeId, text: editor.value, closed: 0 });
    });
    renderTabs();
    updateStatus();
    updateCount();
  }

  function blankNote() {
    return { id: window.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2), text: '', closed: 0 };
  }

  function focusDocument() {
    tabs.querySelector('.is-selected')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    (preview.hidden ? editor : preview).focus({ preventScroll: true });
  }

  function addTab() {
    const note = blankNote();
    changeNotes((items) => items.push(note));
    activateNote(note.id);
    setPreview(false);
    focusDocument();
  }

  function closeTab(id) {
    let nextId = activeId;
    changeNotes((items) => {
      const open = items.filter((note) => !note.closed);
      const index = open.findIndex((note) => note.id === id);
      if (index < 0) return;
      open[index].closed = Date.now();
      if (open.length === 1) {
        const blank = blankNote();
        items.push(blank);
        nextId = blank.id;
      } else if (id === activeId) {
        nextId = (open[index + 1] || open[index - 1]).id;
      }
    });
    activateNote(nextId);
    focusDocument();
  }

  function renderPreview() {
    preview.innerHTML = editor.value.trim()
      ? renderMarkdown(editor.value, { starHeadings: true })
      : '<p>暂无内容</p>';
  }

  function setPreview(visible) {
    editPanel.hidden = visible;
    preview.hidden = !visible;
    for (const tab of modeTabs) {
      const selected = (tab.dataset.mode === 'preview') === visible;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
    if (visible) renderPreview();
  }

  function setTheme(theme) {
    const dark = theme === 'chase';
    frame.dataset.msTheme = dark ? 'chase' : 'calc';
    themeButton.setAttribute('aria-pressed', String(dark));
    themeButton.title = dark ? '切换到浅色主题' : '切换到深色主题';
    themeButton.querySelector('path').setAttribute('d', themePaths[frame.dataset.msTheme]);
  }

  let savedTheme;
  try { savedTheme = localStorage.getItem(themeKey); } catch (_) { /* Use the default theme. */ }
  setTheme(savedTheme);
  themeButton.addEventListener('click', () => {
    const theme = frame.dataset.msTheme === 'chase' ? 'calc' : 'chase';
    setTheme(theme);
    try { localStorage.setItem(themeKey, theme); } catch (_) { /* Keep the theme for the current page. */ }
  });

  function setActive(active) {
    if (!active) moreTools.hidePopover();
    frame.classList.toggle('is-active', active);
    taskButton.classList.toggle('is-active', active);
  }

  const manager = window.MS_FLOATING_WINDOW({
    desktop,
    frame,
    header: frame.querySelector('header'),
    initialRect: () => {
      const { clientWidth: width, clientHeight: height } = desktop;
      const w = Math.min(560, width - 16);
      const h = Math.min(600, height - 58);
      return { x: (width - w) / 2, y: (height - 42 - h) / 2, w, h };
    },
    minSize: { w: 256, h: 192 },
    resizeClass: 'msi-window-resize',
    resizeLabel: (edge) => '调整记事本窗口' + resizeEdges[edge],
    onActivate: () => setActive(true),
    onVisibility: (visible, maximized) => {
      taskButton.setAttribute('aria-expanded', String(visible));
      taskButton.setAttribute('aria-label', visible ? '切换记事本窗口' : '打开记事本');
      taskButton.title = taskButton.getAttribute('aria-label');
      maximizeButton.title = maximized ? '还原窗口' : '最大化';
      maximizeButton.setAttribute('aria-label', maximizeButton.title);
      maximizeButton.setAttribute('aria-pressed', String(maximized));
      maximizeButton.querySelector('path').setAttribute('d', maximized
        ? 'M5 5V2.5h8.5V11H11M2.5 5H11v8.5H2.5z' : 'M3 3h10v10H3z');
      if (!visible) setActive(false);
    },
  });

  function open() {
    manager.open();
    focusDocument();
  }

  function hide() {
    manager.hide();
    const target = taskButton.getClientRects().length ? taskButton : document.getElementById('msiWindowMinimize');
    target?.focus({ preventScroll: true });
  }

  function deactivateOnOtherWindow(event) {
    if (event.target.closest('.pto-ide-frame, .agent-client, #trainChatPanel, .msi-browser, .msi-taskbar-app:not(.msi-notepad-task)')) setActive(false);
  }

  shortcut.addEventListener('click', open);
  taskButton.addEventListener('click', () => frame.classList.contains('is-active') ? hide() : open());
  frame.querySelector('[data-close]').addEventListener('click', hide);
  frame.querySelector('[data-minimize]').addEventListener('click', hide);
  maximizeButton.addEventListener('click', manager.maximize);
  frame.addEventListener('focusin', manager.activate);
  document.addEventListener('pointerdown', deactivateOnOtherWindow, true);
  document.addEventListener('focusin', deactivateOnOtherWindow);
  document.addEventListener('msi:window-activated', () => setActive(false));
  document.getElementById('showDesktop')?.addEventListener('click', manager.hide);

  const formatting = frame.querySelector('.msi-notepad-formatting');
  const formattingTools = formatting.firstElementChild;
  mountToolbar(formattingTools, editor, {
    prepare: () => { if (!preview.hidden) setPreview(false); },
    documentId: () => activeId,
    report,
  });
  formattingTools.append(textStyle);
  const formatControls = [...formattingTools.querySelectorAll('button'), textStyle];
  let visibleCount = formatControls.length;
  let controlWidths;

  function positionMoreTools() {
    const trigger = moreButton.getBoundingClientRect();
    const windowBounds = frame.getBoundingClientRect();
    moreTools.style.top = `${trigger.bottom + 4}px`;
    moreTools.style.right = `${window.innerWidth - windowBounds.right + 12}px`;
    moreTools.style.maxHeight = `${Math.max(0, windowBounds.bottom - trigger.bottom - 12)}px`;
    moreTools.style.maxWidth = `${Math.max(0, windowBounds.width - 24)}px`;
  }

  function fitFormatControls() {
    const available = formatting.clientWidth;
    if (!available) return;
    controlWidths ??= formatControls.map((control) => control.getBoundingClientRect().width);
    const gap = parseFloat(getComputedStyle(formattingTools).columnGap);
    const fullWidth = controlWidths.reduce((total, width) => total + width, 0) + gap * (controlWidths.length - 1);
    let nextCount = formatControls.length;
    if (fullWidth > available) {
      let used = parseFloat(getComputedStyle(moreButton).width);
      nextCount = 0;
      while (nextCount < controlWidths.length && used + gap + controlWidths[nextCount] <= available) {
        used += gap + controlWidths[nextCount++];
      }
    }

    if (nextCount !== visibleCount) {
      const focused = document.activeElement;
      const moved = formatControls.slice(Math.min(nextCount, visibleCount), Math.max(nextCount, visibleCount));
      const hasOverflow = nextCount < formatControls.length;
      moreButton.hidden = !hasOverflow;
      formattingTools.hidden = nextCount === 0;
      if (nextCount < visibleCount) moreTools.prepend(...moved);
      else formattingTools.append(...moved);
      if (!hasOverflow) moreTools.hidePopover();
      if (moved.includes(focused)) {
        const target = formattingTools.contains(focused) || moreTools.matches(':popover-open') ? focused : moreButton;
        target.focus({ preventScroll: true });
      } else if (focused === moreButton && !hasOverflow) {
        moved[0]?.focus({ preventScroll: true });
      }
      visibleCount = nextCount;
    }
    if (moreTools.matches(':popover-open')) positionMoreTools();
  }

  const toolbarObserver = new ResizeObserver(fitFormatControls);
  toolbarObserver.observe(formatting);
  toolbarObserver.observe(frame);
  moreTools.addEventListener('beforetoggle', (event) => {
    if (event.newState === 'open') positionMoreTools();
  });
  moreTools.addEventListener('click', (event) => {
    if (event.target.closest('[data-markdown-action]')) moreTools.hidePopover();
  });
  frame.querySelector('[data-new-tab]').addEventListener('click', addTab);
  tabs.addEventListener('click', (event) => {
    const tab = event.target.closest('.msi-notepad-tab');
    if (!tab) return;
    if (event.target.closest('[data-close-tab]')) closeTab(tab.dataset.note);
    else { activateNote(tab.dataset.note); focusDocument(); }
  });
  tabs.addEventListener('keydown', (event) => {
    const items = openNotes();
    const current = items.findIndex((note) => note.id === activeId);
    const next = { ArrowLeft: (current + items.length - 1) % items.length,
      ArrowRight: (current + 1) % items.length, Home: 0, End: items.length - 1 }[event.key];
    if (event.key === 'Delete') closeTab(activeId);
    else if (next !== undefined) {
      event.preventDefault();
      activateNote(items[next].id);
      document.getElementById('msiNotepadTab-' + activeId).focus();
    }
  });
  for (const [index, tab] of modeTabs.entries()) {
    tab.addEventListener('click', () => setPreview(tab.dataset.mode === 'preview'));
    tab.addEventListener('keydown', (event) => {
      const next = { ArrowLeft: 1 - index, ArrowRight: 1 - index, Home: 0, End: 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      setPreview(modeTabs[next].dataset.mode === 'preview');
      modeTabs[next].focus();
    });
  }
  textStyle.addEventListener('change', () => {
    const level = Number(textStyle.value);
    if (!preview.hidden) setPreview(false);
    setHeadingLevel(editor, level);
    updateStatus();
    if (moreTools.contains(textStyle)) moreTools.hidePopover();
  });
  editor.addEventListener('selectionchange', updateStatus);
  editor.addEventListener('keyup', updateStatus);
  editor.addEventListener('compositionstart', () => { composing = true; });
  editor.addEventListener('compositionend', () => { composing = false; save(); });
  editor.addEventListener('input', (event) => { if (!composing && !event.isComposing) save(); });
  frame.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (composing || event.isComposing) return;
    if (event.key === 'Escape' && moreTools.matches(':popover-open')) return;
    if (event.key === 'Escape' && event.target !== textStyle) hide();
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      save();
    }
  });
  window.addEventListener('storage', (event) => {
    if (event.key === themeKey || event.key === null) setTheme(event.newValue);
    if ((event.key === storageKey || event.key === null) && !composing && !unsaved) load();
  });
  try { activeId = sessionStorage.getItem(activeKey); } catch (_) { /* Open the first note. */ }
  load();
})();
