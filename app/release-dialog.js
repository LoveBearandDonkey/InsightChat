(() => {
  const trigger = document.getElementById('msiReleaseToggle');
  const insightWindow = trigger.closest('.pto-ide-frame');
  const dialog = document.getElementById('msiReleaseDialog');
  const template = dialog.querySelector('template');
  let frame;

  function centerDialog() {
    const { left, top, width, height } = insightWindow.getBoundingClientRect();
    dialog.style.left = left + width / 2 + 'px';
    dialog.style.top = top + height / 2 + 'px';
    dialog.style.width = width + 'px';
    dialog.style.height = height + 'px';
  }

  const windowObserver = new ResizeObserver(() => {
    if (dialog.open) centerDialog();
  });

  trigger.addEventListener('click', () => {
    if (dialog.open) return;
    frame = template.content.firstElementChild.cloneNode();
    const url = new URL(frame.dataset.src, document.baseURI);
    url.hash = new URLSearchParams({
      embedded: '1',
      theme: document.documentElement.dataset.theme,
      windowRadius: getComputedStyle(insightWindow).borderRadius,
    }).toString();
    frame.src = url.href;
    dialog.append(frame);
    centerDialog();
    dialog.showModal();
    windowObserver.observe(insightWindow);
    trigger.setAttribute('aria-expanded', 'true');
  });

  window.addEventListener('message', (event) => {
    if (dialog.open && event.source === frame.contentWindow && event.data === 'msi:close-release-dialog') {
      dialog.close();
    }
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    windowObserver.disconnect();
    frame.remove();
    frame = null;
    trigger.setAttribute('aria-expanded', 'false');
    trigger.focus({ preventScroll: true });
  });
})();
