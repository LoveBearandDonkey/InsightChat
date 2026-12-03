/* Adapt the published workspaces to the VS Code editor area. */
(() => {
  const upstream = 'https://yinyucheng0601.github.io/compute-graph-viewer/';
  const scrollbarScript = new URL('webview-scrollbar.js', document.currentScript.src).href;
  const readyMessage = 'insightchat:preset-webview-ready';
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
    if (!String(url).startsWith(upstream)) throw new Error('Unexpected Webview source');
    const response = await fetch(url, { credentials: 'omit', redirect: 'error', signal });
    if (!response.ok) throw new Error('Webview HTTP ' + response.status);
    return response.text();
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

  async function render(view, options) {
    const {title, url, adapt, scrollbars} = options;
    const status = document.createElement('div');
    status.className = 'webview-status';
    status.setAttribute('role', 'status');
    status.textContent = '正在加载' + title;
    view.replaceChildren(status);

    const load = new AbortController();
    const timeout = setTimeout(() => load.abort(), 24000);
    const frame = document.createElement('iframe');
    frame.className = 'mindspeed-webview is-loading';
    frame.title = title;
    frame.setAttribute('aria-hidden', 'true');
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-downloads allow-popups');
    try {
      const html = await adapt(await read(url, load.signal), url, load.signal);
      const endOfDocument = /<\/body>\s*<\/html>\s*$/i;
      if (!endOfDocument.test(html) || !html.includes('<base ')) throw new Error('Webview document format changed');
      if (!view.isConnected) return;

      const embedded = html
        .replace(endOfDocument, `<script src="${scrollbarScript}" data-scrollbars="${scrollbars}"></script>
        ${window.MS_WEBVIEW_THEME.script(scrollbars==='training'?'timeline':'precision')}
        <script>addEventListener('DOMContentLoaded', () => {
          parent.postMessage('${readyMessage}', '*');
        }, { once: true });</script></body></html>`);
      await new Promise((resolve, reject) => {
        load.signal.addEventListener('abort', reject, { once: true });
        window.addEventListener('message', event => {
          if (event.source === frame.contentWindow && event.origin === 'null' && event.data === readyMessage) resolve();
        }, { signal: load.signal });
        frame.addEventListener('load', () => frame.contentWindow?.postMessage(embedded, '*'), {
          once: true, signal: load.signal,
        });
        frame.src = bootstrap;
        window.MS_WEBVIEW_THEME.register(frame,scrollbars==='training'?'timeline':'precision');
        view.append(frame);
      });
      frame.classList.remove('is-loading');
      frame.removeAttribute('aria-hidden');
      status.remove();
    } catch {
      frame.remove();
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
    ['@precision-debug', '精度对齐', 'precision-debugger/index-v2.html', precisionDocument, 'precision'],
    ['@training-timeline', '训练结构与执行时序', 'pangu-moe-trainviz/分布式泳道/training-structure-time-v3.html', timelineDocument, 'training'],
  ].map(([tab, title, path, adapt, scrollbars]) => {
    const options = {title, url:new URL(path, upstream).href, adapt, scrollbars};
    return [tab, {title, url:options.url, render:view => render(view, options)}];
  }));
})();
