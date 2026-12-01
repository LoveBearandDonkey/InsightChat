/* MS Tools overlay scrollbar geometry for existing document and shadow-DOM scrollers. */
(() => {
  const root = document.scrollingElement;
  const lab = document.querySelector('strategy-lab');
  const panels = '#croBoard,.crop-left__body,.crop-right__body,.cro-import__body,.cro-import__report,.mcp-missing-pane,#draft-task';
  const viewportStyle = `
    [data-webview-scroller] { scrollbar-width:none !important; scrollbar-gutter:auto !important }
    [data-webview-scroller]::-webkit-scrollbar { display:none !important; width:0; height:0 }
  `;
  if (!root || document.head.querySelector('[data-webview-scroll-style]')) return;

  function style(container, css) {
    const element = document.createElement('style');
    element.dataset.webviewScrollStyle = '';
    element.textContent = css;
    container.append(element);
  }
  style(document.head, viewportStyle + `
    .webview-scroll-track { position:fixed; z-index:20; width:8px; opacity:0; pointer-events:none }
    .webview-scroll-track.is-visible { opacity:1 }
    .webview-scroll-thumb { position:absolute; left:1px; width:6px; border-radius:6px;
      background:color-mix(in srgb,var(--divider-strong,var(--border-strong,currentColor)) 72%,transparent) }
    @media(prefers-reduced-motion:no-preference) { .webview-scroll-track { transition:opacity 160ms ease-out } }
  `);

  const bars = new Map();
  let frame = 0;
  function schedule() {
    if (!frame) frame = requestAnimationFrame(refresh);
  }
  const resize = new ResizeObserver(schedule);
  resize.observe(document.body);
  const changes = new MutationObserver(schedule);
  changes.observe(document.body, {childList:true, subtree:true});
  let shadow;

  function attach(viewport) {
    const track = document.createElement('div');
    const thumb = document.createElement('div');
    const events = new AbortController();
    track.className = 'webview-scroll-track';
    thumb.className = 'webview-scroll-thumb';
    track.hidden = true;
    track.setAttribute('aria-hidden', 'true');
    track.append(thumb);
    (viewport.closest('.cro-import,dialog') || document.body).append(track);
    viewport.dataset.webviewScroller = '';
    resize.observe(viewport);

    let timer, hovering = false;
    const reveal = () => {
      track.classList.add('is-visible');
      schedule();
      clearTimeout(timer);
      timer = setTimeout(() => { if (!hovering) track.classList.remove('is-visible'); }, 800);
    };
    const {signal} = events;
    (viewport === root ? window : viewport).addEventListener('scroll', reveal, {signal, passive:true});
    viewport.addEventListener('pointerenter', () => { hovering = true; reveal(); }, {signal});
    viewport.addEventListener('pointerleave', () => { hovering = false; track.classList.remove('is-visible'); }, {signal});
    bars.set(viewport, {track, thumb, dispose:() => {
      events.abort();
      clearTimeout(timer);
      resize.unobserve(viewport);
      track.remove();
      delete viewport.dataset.webviewScroller;
    }});
  }

  function refresh() {
    frame = 0;
    if (lab?.shadowRoot && !shadow) {
      shadow = lab.shadowRoot;
      changes.observe(shadow, {childList:true, subtree:true});
    }
    if (shadow && !shadow.querySelector('[data-webview-scroll-style]')) style(shadow, viewportStyle);
    const viewports = new Set([root, ...document.querySelectorAll(panels), ...(shadow?.querySelectorAll('.live-capacity-panel') || [])]);
    for (const [viewport, bar] of bars) {
      if (!viewports.has(viewport)) { bar.dispose(); bars.delete(viewport); }
    }
    for (const viewport of viewports) {
      if (!bars.has(viewport)) attach(viewport);
      const {track, thumb} = bars.get(viewport);
      const height = viewport.clientHeight;
      const range = viewport.scrollHeight - height;
      const overflow = getComputedStyle(viewport === root ? document.body : viewport).overflowY;
      const scrollable = viewport === root ? overflow !== 'hidden' && overflow !== 'clip' : /auto|scroll|overlay/.test(overflow);
      const rect = viewport.getBoundingClientRect();
      const top = viewport === root ? 0 : Math.max(0, rect.top + viewport.clientTop);
      const bottom = viewport === root ? height : Math.min(root.clientHeight, rect.top + viewport.clientTop + height);
      const visibleHeight = bottom - top;
      track.hidden = !scrollable || visibleHeight <= 1 || range <= 1;
      if (track.hidden) continue;

      const size = Math.min(visibleHeight, Math.max(28, visibleHeight * height / viewport.scrollHeight));
      const progress = Math.min(1, Math.max(0, viewport.scrollTop / range));
      const right = viewport === root ? root.clientWidth : Math.min(root.clientWidth, rect.left + viewport.clientLeft + viewport.clientWidth);
      track.style.top = `${top}px`;
      track.style.left = `${right - 8}px`;
      track.style.height = `${visibleHeight}px`;
      thumb.style.height = `${size}px`;
      thumb.style.top = `${(visibleHeight - size) * progress}px`;
    }
  }
  window.addEventListener('resize', schedule);
  window.addEventListener('scroll', schedule, {capture:true, passive:true});
  refresh();
})();
