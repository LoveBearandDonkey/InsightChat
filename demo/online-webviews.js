/* Load the published documents while retaining the chat adapters and local fallbacks. */
(() => {
  const base = new URL('https://lovebearanddonkey.github.io/AI-Development-Toolchain/');
  const strategy = new URL(encodeURI('FSDP Turbo/01-策略地图.html'), base);
  const assessment = new URL(encodeURI('msModeling/部署方案评估.html'), base);
  const hardware = new URL(encodeURI('msModeling/硬件画像.html'), base);
  const adapter = name => new URL(name, document.baseURI).href;
  const script = name => '<script src="'+adapter(name)+'"></script>';
  const knownModelingPage = url => url.origin === base.origin &&
    [assessment.pathname, hardware.pathname].includes(url.pathname);

  async function read(kind, route, signal) {
    const url = new URL(route);
    const allowed = kind === 'fsdp'
      ? url.origin === base.origin && url.pathname === strategy.pathname
      : knownModelingPage(url);
    if (!allowed) return null;
    try {
      const timeout = AbortSignal.timeout(5000);
      const response = await fetch(url.origin+url.pathname, {
        cache:'no-cache', credentials:'omit', redirect:'error',
        signal:signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
      if (!response.ok) return null;
      let html = (await response.text()).replace(/\r\n/g, '\n');
      if (!html.includes('<head>') || !html.includes('</body>')) return null;
      const version = Date.parse(response.headers.get('Last-Modified'));
      if (Number.isFinite(version)) {
        html = html.replace(/(<(?:script|link)\b[^>]*?\b(?:src|href)=")([^"]+)"/g, (original, prefix, reference) => {
          const asset = new URL(reference,url);
          if (asset.origin!==base.origin || !asset.pathname.startsWith(base.pathname)) return original;
          asset.searchParams.set('v',version);
          return prefix+asset.href+'"';
        });
      }
      if (kind === 'fsdp') {
        html = window.adaptFsdpWebview(html, adapter('webview-scrollbar.js'));
      } else {
        if (!html.includes('<header class="flow-header"')) return null;
        const isAssessment = url.pathname === assessment.pathname;
        if (isAssessment && (!html.includes('id="download-plan"') || !html.includes('function plan('))) return null;
        html = html.replace('</head>', '<style>.flow-header{display:none}</style></head>');
        // Keep the upstream assessment/hardware round trip inside the adapted frame.
        html = html.replace(/window\.location\.href=('(?:硬件画像|部署方案评估)\.html#assessment='[^;]*);/g,
          (_, destination) => `window.parent.postMessage({type:'insightchat:inference-navigate',route:${destination}},location.origin);`);
        html = html.replace('</body>', (isAssessment ? script('inference-webview.js') : script('webview-scrollbar.js') +
          `<script>window.parent.postMessage({type:'insightchat:inference-ready'},location.origin)</script>`) + '</body>');
      }
      return {html:html.replace('<head>', '<head><base href="'+new URL('.',url).href+'">'), hash:url.hash};
    } catch {
      return null;
    }
  }

  function mount(frame, page, fallback, sandbox) {
    frame.dataset.source = page ? 'online' : 'local';
    frame.setAttribute('sandbox', page ? sandbox.replace(/\ballow-same-origin\b\s*/, '') : sandbox);
    if (!page) { frame.src=fallback; return; }
    const objectUrl=URL.createObjectURL(new Blob([page.html],{type:'text/html;charset=utf-8'}));
    frame.src=objectUrl+page.hash;
    setTimeout(()=>URL.revokeObjectURL(objectUrl),30000);
  }

  function modelingRoute(relative) {
    if (!URL.canParse(relative, assessment)) return null;
    const url=new URL(relative, assessment);
    return knownModelingPage(url)
      ? {url:url.href, fallback:'vendor/msmodeling/'+url.pathname.split('/').at(-1)+url.hash}
      : null;
  }

  window.MS_ONLINE_WEBVIEWS={read,mount,modelingRoute};
})();
