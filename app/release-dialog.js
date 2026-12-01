(() => {
  const trigger = document.getElementById('msiReleaseToggle');
  const helpToggle = document.getElementById('msiHelpToggle');
  const helpMenu = document.getElementById('msiHelpMenu');
  const helpInfo = document.getElementById('msiHelpInfo');
  const helpTitle = document.getElementById('msiHelpInfoTitle');
  const insightWindow = helpToggle.closest('.pto-ide-frame');
  const dialog = document.getElementById('msiReleaseDialog');
  const template = dialog.querySelector('template');
  const assistant = document.getElementById('trainChatPanel');
  const assistantToggle = document.getElementById('trainChatToggle');
  const targets = new Map([
    ['settings', ['trainChatKeyBtn', '助手设置', '点击齿轮图标，查看或修改助手设置。']],
    ['new-chat', ['trainChatNewBtn', '新建对话', '点击新建对话按钮，开始一段独立的对话。']],
    ['history', ['trainChatHistoryBtn', '历史对话', '点击历史对话按钮，查看和打开之前的对话。']],
  ]);
  const restore = document.createElement('button');
  restore.type = 'button';
  restore.className = 'msi-release-restore';
  restore.setAttribute('aria-label', '展开版本更新');
  restore.hidden = true;
  const dockClose = document.createElement('button');
  dockClose.type = 'button';
  dockClose.className = 'msi-release-dock-close';
  dockClose.title = '关闭版本更新';
  dockClose.setAttribute('aria-label', '关闭版本更新');
  dockClose.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8"/></svg>';
  dockClose.hidden = true;
  dockClose.addEventListener('click', () => dialog.close());
  dialog.append(restore, dockClose);

  const guide = document.createElement('div');
  guide.className = 'msi-release-guide';
  guide.setAttribute('popover', 'manual');
  const guideTitle = document.createElement('strong');
  const guideBody = document.createElement('p');
  const guideClose = document.createElement('button');
  guideClose.type = 'button';
  guideClose.textContent = '×';
  guideClose.setAttribute('aria-label', '关闭指引');
  guide.append(guideTitle, guideBody, guideClose);
  dialog.append(guide);

  let frame;
  let guideTarget;
  let thumbnail;
  let dialogMotion;
  let frameMotion;

  function positionDialog() {
    const bounds = insightWindow.getBoundingClientRect();
    const docked = dialog.classList.contains('is-docked');
    let { left, top, width, height } = bounds;
    let frameWidth = Math.round(width);
    let frameHeight = Math.round(height);
    let transform = '';
    if (docked) {
      const { crop, viewport } = thumbnail;
      left = Math.max(0, bounds.left) + 12;
      const availableWidth = Math.max(1, Math.min(innerWidth, bounds.right) - left - 12);
      const scale = Math.min(216 / crop.width, 144 / crop.height, availableWidth / crop.width);
      width = crop.width * scale;
      height = crop.height * scale;
      top = Math.max(0, Math.min(innerHeight, bounds.bottom) - height - 12);
      frameWidth = viewport.width;
      frameHeight = viewport.height;
      transform = `translate(${-crop.x * scale}px, ${-crop.y * scale}px) scale(${scale})`;
    }
    dialog.style.left = Math.round(left) + 'px';
    dialog.style.top = Math.round(top) + 'px';
    dialog.style.width = Math.round(width) + 'px';
    dialog.style.height = Math.round(height) + 'px';
    frame.style.width = frameWidth + 'px';
    frame.style.height = frameHeight + 'px';
    frame.style.transform = transform;
  }

  function dialogGeometry() {
    const { left, top, width, height, borderRadius, boxShadow, backdropFilter } = getComputedStyle(dialog);
    return { left, top, width, height, borderRadius, boxShadow, backdropFilter };
  }

  function thumbnailStyle() {
    const { transform, opacity } = getComputedStyle(frame);
    return { transform, opacity };
  }

  function switchDialogMode(docked) {
    const previousGeometry = dialogGeometry();
    const previousThumbnail = thumbnailStyle();
    dialogMotion?.cancel();
    frameMotion?.cancel();
    dialog.close();
    dialog.classList.toggle('is-docked', docked);
    restore.hidden = !docked;
    dockClose.hidden = !docked;
    frame.inert = docked;
    positionDialog();
    if (docked) dialog.show();
    else dialog.showModal();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const timing = { duration: 320, easing: 'cubic-bezier(.22,.72,.22,1)' };
    dialogMotion = dialog.animate([previousGeometry, dialogGeometry()], timing);
    frameMotion = frame.animate([previousThumbnail, thumbnailStyle()], timing);
  }

  function positionGuide() {
    if (!guideTarget) return;
    const previewing = dialog.classList.contains('is-previewing');
    const target = guideTarget.getBoundingClientRect();
    if (!target.width || target.bottom < 0 || target.bottom > innerHeight) {
      if (previewing) guide.hidden = true;
      else guide.hidePopover();
      return;
    }
    if (previewing) guide.hidden = false;
    else guide.showPopover();
    const center = target.left + target.width / 2;
    const left = Math.max(8, Math.min(center - guide.offsetWidth / 2, innerWidth - guide.offsetWidth - 8));
    const origin = previewing ? dialog.getBoundingClientRect() : { left: 0, top: 0 };
    guide.style.left = Math.round(left - origin.left) + 'px';
    guide.style.top = Math.round(target.bottom + 9 - origin.top) + 'px';
    guide.style.setProperty('--guide-arrow', Math.round(center - left) + 'px');
  }

  const guideObserver = new ResizeObserver(positionGuide);
  function clearGuide() {
    guideTarget = null;
    guideObserver.disconnect();
    if (dialog.classList.contains('is-previewing')) {
      guide.hidden = false;
      guide.inert = false;
      guide.setAttribute('popover', 'manual');
      dialog.classList.remove('is-previewing');
    } else {
      guide.hidePopover();
    }
  }
  function dismissGuide() {
    const target = guideTarget;
    clearGuide();
    (dialog.matches(':modal') ? frame : target)?.focus({ preventScroll: true });
  }
  guideClose.addEventListener('click', dismissGuide);
  guide.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      dismissGuide();
    }
  });

  function showGuide(key, previewing = false) {
    const target = targets.get(key);
    if (!target) return;
    clearGuide();
    if (!assistant.classList.contains('is-open')) assistantToggle.click();
    if (previewing) {
      dialog.classList.add('is-previewing');
      guide.removeAttribute('popover');
      guide.inert = true;
    }
    guideTarget = document.getElementById(target[0]);
    guideTitle.textContent = target[1];
    guideBody.textContent = target[2];
    guideObserver.observe(assistant);
    positionGuide();
  }

  function refreshPosition() {
    if (frame) positionDialog();
    positionGuide();
  }

  const windowObserver = new ResizeObserver(refreshPosition);
  window.addEventListener('resize', refreshPosition);
  window.addEventListener('pointermove', () => {
    if (dialog.classList.contains('is-docked')) refreshPosition();
  });

  function restoreDialog() {
    clearGuide();
    switchDialogMode(false);
    frame.focus();
  }

  restore.addEventListener('click', restoreDialog);
  function positionHelpMenu() {
    const anchor = helpToggle.getBoundingClientRect();
    helpMenu.style.top = Math.round(anchor.bottom + 8) + 'px';
    helpMenu.style.right = Math.round(Math.max(8, innerWidth - anchor.right)) + 'px';
  }
  helpMenu.addEventListener('beforetoggle', (event) => {
    if (event.newState === 'open') positionHelpMenu();
  });
  window.addEventListener('resize', () => {
    if (helpMenu.matches(':popover-open')) positionHelpMenu();
  });
  helpMenu.addEventListener('click', (event) => {
    const infoButton = event.target.closest('[data-help-info]');
    if (infoButton) {
      helpMenu.hidePopover();
      helpTitle.textContent = infoButton.textContent.trim();
      helpInfo.querySelectorAll('[data-help-content]').forEach((content) => {
        content.hidden = content.dataset.helpContent !== infoButton.dataset.helpInfo;
      });
      helpInfo.showModal();
    }
    if (event.target.closest('a')) helpMenu.hidePopover();
  });
  helpInfo.addEventListener('close', () => helpToggle.focus({ preventScroll: true }));
  trigger.addEventListener('click', () => {
    helpMenu.hidePopover();
    if (dialog.classList.contains('is-docked')) {
      restoreDialog();
      return;
    }
    if (dialog.open || frame) return;
    const openingFrame = template.content.firstElementChild.cloneNode();
    const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    const windowStyle = getComputedStyle(insightWindow);
    const url = new URL(openingFrame.dataset.src, document.baseURI);
    url.hash = new URLSearchParams({
      embedded: '1',
      theme,
      windowRadius: windowStyle.borderRadius,
      dialogRadius: getComputedStyle(document.getElementById('trainChatSettingsDialog')).borderRadius,
      controlColor: windowStyle.getPropertyValue('--foreground').trim(),
      controlHover: windowStyle.getPropertyValue('--state-hover').trim(),
    }).toString();
    openingFrame.style.colorScheme = theme;
    openingFrame.addEventListener('load', () => {
      // Give the loaded iframe a layout frame before revealing the dialog.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (frame !== openingFrame) return;
        dialog.classList.remove('is-opening');
        dialog.showModal();
        trigger.setAttribute('aria-expanded', 'true');
      }));
    }, { once: true });
    openingFrame.src = url.href;
    frame = openingFrame;
    dialog.classList.add('is-opening');
    dialog.append(openingFrame);
    positionDialog();
    windowObserver.observe(insightWindow);
  });

  window.addEventListener('message', (event) => {
    if (!dialog.open || event.source !== frame?.contentWindow) return;
    if (event.data === 'msi:close-release-dialog') {
      dialog.close();
    }
    if (event.data === 'msi:close-release-preview') clearGuide();
    if (event.data?.type === 'msi:preview-release') showGuide(event.data.target, true);
    if (event.data?.type === 'msi:dock-release' && dialog.matches(':modal')) {
      const { crop, target } = event.data;
      if (target !== undefined && !targets.has(target)) return;
      const viewport = { width: frame.clientWidth, height: frame.clientHeight };
      if (!crop || ![crop.x, crop.y, crop.width, crop.height].every(Number.isFinite)) return;
      if (crop.width <= 0 || crop.height <= 0) return;
      thumbnail = { crop, viewport };
      clearGuide();
      switchDialogMode(true);
      if (target) {
        showGuide(target);
        guideTarget.focus({ preventScroll: true });
      } else {
        restore.focus({ preventScroll: true });
      }
    }
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    windowObserver.disconnect();
    clearGuide();
    dialogMotion?.cancel();
    frameMotion?.cancel();
    thumbnail = null;
    dialog.classList.remove('is-docked');
    restore.hidden = true;
    dockClose.hidden = true;
    frame.remove();
    frame = null;
    trigger.setAttribute('aria-expanded', 'false');
    helpToggle.focus({ preventScroll: true });
  });
})();
