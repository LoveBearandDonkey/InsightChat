/* Adapt the published workspaces for the demo. */
(() => {
  const upstream = 'https://yinyucheng0601.github.io/compute-graph-viewer/';
  const monitoringUrl = 'https://lovebearanddonkey.github.io/compute-graph-viewer-wzh/Profiling_Insight_and_Tool/training-run-twin-standalone/training-monitoring-v2.html';
  const scrollbarScript = new URL('webview-scrollbar.js', document.currentScript.src).href;
  const readyMessage = 'insightchat:preset-webview-ready';
  const errorMessage = 'insightchat:preset-webview-error';
  const centerStyles = `
    .ide-topbar, .ide-rail, .ide-status, #sidePane, #splitSide, #inspector, #splitInsp {
      display: none !important;
    }
    .app { padding: 0; }
    @media (max-width: 900px) {
      .center .graph-card > .pane-head, .center .toolbar { flex-wrap: wrap; }
    }
    @media (max-width: 760px) {
      .mig-drill-row { flex-direction: column; }
      .mig-arch-main, .mig-arch-frame { min-height: 0; }
      .mig-arch-insp {
        flex: 0 1 28%;
        min-height: 0;
        border-left: 0;
        border-top: 1px solid var(--border-subtle);
      }
    }
  `;
  // A data document gives the upstream page an opaque origin that its graph srcdoc
  // frames can inherit. Sandboxing a same-origin srcdoc would isolate each graph.
  const bootstrap = 'data:text/html;charset=utf-8,' + encodeURIComponent(`
    <script>
      addEventListener('message', function loadPage(event) {
        if (event.source !== parent || typeof event.data !== 'string') return;
        removeEventListener('message', loadPage);
        document.open();
        document.write(event.data);
        document.close();
      });
    </script>
  `);

  async function read(url, signal) {
    if (!String(url).startsWith(upstream) && url !== monitoringUrl) throw new Error('Unexpected Webview source');
    const response = await fetch(url, { credentials: 'omit', redirect: 'error', cache: url === monitoringUrl ? 'no-cache' : 'default', signal });
    if (!response.ok) throw new Error('Webview HTTP ' + response.status);
    const html = await response.text();
    // Revalidate V2's scripts and styles with the published document on refresh.
    const version = Date.parse(response.headers.get('last-modified'));
    if (url !== monitoringUrl || !Number.isFinite(version)) return html;
    return html.replace(/(<(?:script|link)\b[^>]*?\b(?:src|href)="\.\/[^"?]+\.(?:css|js))"/g, '$1?v='+version+'"');
  }

  function precisionDocument(html, url) {
    if (!html.includes('<section class="center">')) throw new Error('Precision Debugger center layout changed');
    return html
      .replace('<head>', `<head><base href="${url}">`)
      .replace('</head>', `<style>${centerStyles}</style></head>`);
  }

  async function timelineDocument(html, url, signal) {
    const parser = new DOMParser();
    const page = parser.parseFromString(html, 'text/html');
    const frame = page.querySelector('#model-graph[src]');
    const timelineScript = page.querySelector('script[src*="/training-structure-time-v3.js"]');
    if (!frame || !timelineScript) throw new Error('Training timeline layout changed');
    const graphUrl = new URL(frame.getAttribute('src'), url);
    const [graphHtml, timelineJs] = await Promise.all([
      read(graphUrl, signal),
      read(new URL(timelineScript.getAttribute('src'), url), signal),
    ]);
    const graph = parser.parseFromString(graphHtml, 'text/html');
    const graphScript = graph.querySelector('script[src*="/json-architecture.js"]');
    const graphInit = [...graph.scripts].find(script => script.textContent.includes('new URLSearchParams(location.search)'));
    const postTarget = '}, location.origin);';
    if (!graphScript || !graphInit || !timelineJs.includes(postTarget)) throw new Error('Training graph contract changed');
    const graphJs = await read(new URL(graphScript.getAttribute('src'), graphUrl), signal);
    const inline = (script, source) => {
      script.removeAttribute('src');
      script.textContent = source.replace(/<\/script/gi, '<\\/script');
    };
    // The model frame inherits the timeline's origin, preserving direct fit calls
    // and event links in both directions. Its source URL still supplies the query.
    graph.head.insertAdjacentHTML('afterbegin', `<base href="${graphUrl.href.replaceAll('&', '&amp;')}">`);
    const graphQuery = 'new URLSearchParams(new URL(document.baseURI).search)';
    inline(graphScript, graphJs.replaceAll('new URLSearchParams(global.location.search)', graphQuery));
    inline(graphInit, graphInit.textContent.replace('new URLSearchParams(location.search)', graphQuery));
    frame.removeAttribute('src');
    frame.srcdoc = '<!doctype html>' + graph.documentElement.outerHTML;
    inline(timelineScript, timelineJs.replace(postTarget, '});'));
    page.head.insertAdjacentHTML('afterbegin', `<base href="${url}">`);
    page.head.insertAdjacentHTML('beforeend', '<style>.training-workspace > .pto-ide-frame__topbar{display:none}</style>');
    return '<!doctype html>' + page.documentElement.outerHTML;
  }

  function monitoringDocument(html, url, attached) {
    const page = new DOMParser().parseFromString(html, 'text/html');
    const topbar = page.querySelector('.train-twin-page > .pto-ide-frame > .pto-ide-frame__topbar');
    const rail = page.querySelector('.train-twin-page .pto-ide-frame__activity-rail');
    const actions = page.querySelector('#opvHost .opv-actions');
    const logToggle = topbar?.querySelector('#trainLogToggle');
    const progress = topbar?.querySelector('#progressTopbar');
    const header = page.querySelector('.dc-board-header');
    if (!rail || !actions || !logToggle || !progress || !header?.querySelector('#captureMeta') || !page.getElementById('dockPanelCapture')) {
      throw new Error('Training monitoring layout changed');
    }

    actions.append(logToggle);
    header.append(progress);
    header.hidden = false;
    if (attached) page.body.dataset.captureHost = location.origin;
    const split = page.querySelector('[data-ide-split="standalone-vertical"]');
    split.removeAttribute('data-pixel-sizes');
    split.dataset.sizes = '66,34';
    split.dataset.minSize = '200,200';
    // Keep the source controls in the DOM for its native scripts and theme bridge.
    topbar.hidden = true;
    rail.hidden = true;
    // The standalone chat launcher is in the hidden topbar. Its API settings
    // require localStorage, which is unavailable in this opaque iframe.
    page.querySelector('script[src*="/training-chat-panel.js"]')?.remove();
    page.head.insertAdjacentHTML('afterbegin', `<base href="${url}">`);
    page.head.insertAdjacentHTML('beforeend', `<style>
      .train-twin-page .pto-ide-frame__topbar[hidden],
      .train-twin-page .pto-ide-frame__activity-rail[hidden] { display: none !important; }
      .train-twin-page > .pto-ide-frame { padding: 8px; }
      .train-twin-page .twin-center-scroll { padding-right: 0; }
      #opvHost[data-embed="1"] { grid-template-rows: minmax(48px, auto) minmax(0, 1fr); }
      #opvHost .opv-topbar { padding-block: 8px; }
      #opvHost .opv-actions { flex-wrap: wrap; }
      @media (max-width: 960px) {
        .twin-center-scroll.is-right-collapsed { grid-template-columns: minmax(180px, 34%) minmax(0, 1fr) 0; }
        #accuracySmoothSlot .twin-accuracy-smooth span,
        #opvHost .opv-actions :is(.seg-lbl, .tsep) { display: none; }
        #accuracySmoothSlot input { width: clamp(52px, 10vw, 96px); }
        #opvHost .opv-topbar { padding: 4px 8px; gap: 8px; }
        #opvHost .opv-actions { gap: 4px; justify-content: flex-end; }
        #opvHost .opv-actions button { padding-inline: 8px; min-width: 28px; }
      }
      @media (max-width: 720px) {
        #opvHost .opv-topbar { align-items: flex-start; }
        #opvHost .wzh-graph-inline-title { line-height: 28px; }
        #opvHost .opv-actions .segbtn { padding-inline: 4px; }
        #bottomDock .twin-dock-tab { padding-inline: 4px; }
      }
      @media (max-height: 640px) {
        #bottomDock:not([hidden]) { min-height: min(192px, 36vh); }
      }
    </style>`);
    return '<!doctype html>' + page.documentElement.outerHTML;
  }

  async function render(view, options, offline = false) {
    const {title, url, adapt, scrollbars, theme, initialize, fallback, onReady} = options;
    const status = document.createElement('div');
    status.className = 'webview-status';
    status.setAttribute('role', 'status');
    status.textContent = '正在加载' + title;
    view.replaceChildren(status);

    const load = new AbortController();
    const timeout = setTimeout(() => load.abort(), fallback && !offline ? 4500 : 24000);
    const frame = document.createElement('iframe');
    frame.className = 'mindspeed-webview is-loading';
    frame.title = title;
    frame.setAttribute('aria-hidden', 'true');
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-downloads allow-popups');
    try {
      const source = offline ? await fallback() : await read(url, load.signal);
      const html = await adapt(source, url, load.signal);
      const endOfDocument = /<\/body>\s*<\/html>\s*$/i;
      if (!endOfDocument.test(html) || !html.includes('<base ')) throw new Error('Webview document format changed');
      if (!status.isConnected) return;
      if (load.signal.aborted) throw new Error('Webview timed out');

      const scrollbar = scrollbars ? `<script src="${scrollbarScript}" data-scrollbars="${scrollbars}"></script>` : '';
      const embedded = html
        .replace(endOfDocument, () => `${scrollbar}
        ${window.MS_WEBVIEW_THEME.script(theme)}
        <script>addEventListener('DOMContentLoaded', () => {
          try {
            ${initialize ? `(${initialize.toString()})();` : ''}
            parent.postMessage('${readyMessage}', '*');
          } catch {
            parent.postMessage('${errorMessage}', '*');
          }
        }, { once: true });</script></body></html>`);
      await new Promise((resolve, reject) => {
        load.signal.addEventListener('abort', reject, { once: true });
        window.addEventListener('message', event => {
          if (event.source !== frame.contentWindow || event.origin !== 'null') return;
          if (event.data === readyMessage) resolve();
          if (event.data === errorMessage) reject(new Error('Webview initialization failed'));
        }, { signal: load.signal });
        frame.addEventListener('load', () => frame.contentWindow?.postMessage(embedded, '*'), {
          once: true, signal: load.signal,
        });
        frame.src = bootstrap;
        window.MS_WEBVIEW_THEME.register(frame,theme);
        view.append(frame);
      });
      frame.classList.remove('is-loading');
      frame.removeAttribute('aria-hidden');
      if (fallback) frame.dataset.source = offline ? 'snapshot' : 'published';
      status.remove();
      onReady?.(frame);
    } catch {
      frame.remove();
      if (!status.isConnected) return;
      if (fallback && !offline) return render(view, options, true);
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'secondary-btn';
      retry.textContent = '重新加载';
      retry.addEventListener('click', () => render(view, options), { once: true });
      status.replaceChildren('无法加载' + title, retry);
    } finally {
      clearTimeout(timeout);
      load.abort();
    }
  }

  window.MS_PRESET_WEBVIEWS = new Map([
    ['@precision-debug', '精度对齐', 'precision-debugger/index-v2.html', precisionDocument, 'precision', 'precision'],
    ['@training-timeline', '训练结构与执行时序', 'pangu-moe-trainviz/分布式泳道/training-structure-time-v3.html', timelineDocument, 'training', 'timeline'],
  ].map(([tab, title, path, adapt, scrollbars, theme]) => {
    const options = {title, url:new URL(path, upstream).href, adapt, scrollbars, theme};
    return [tab, {title, url:options.url, render:view => render(view, options)}];
  }));

  window.MS_TRAINING_MONITORING = {
    render(view, onReady) {
      return render(view, {
        title: '训练监控', url: monitoringUrl, theme: 'monitoring',
        adapt: (html, url) => monitoringDocument(html, url, Boolean(onReady)),
        fallback: window.MS_TRAINING_V2,
        onReady,
        initialize: () => {
          if (!window.PtoTrainingTimeMachine.setRunProgress || !window.PtoTrainingMetricsChart ||
              !window.PtoTrainingPanorama || document.getElementById('dockPanelCapture').dataset.ready !== '2') {
            throw new Error('Incomplete training dashboard');
          }
          window.PtoTrainingTwinTimelineDock.setVisible(true);
          if (!document.body.hasAttribute('data-capture-host')) window.PtoTrainingLogDrawer.show();
        },
      }, location.protocol === 'data:' || location.protocol === 'file:' || Boolean(window.__capturePage));
    },
  };
})();
