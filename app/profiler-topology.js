/* Host adapter for the msAgent topology. The source owns the graph and replay. */
(function () {
  const published = 'https://lovebearanddonkey.github.io/AI-Development-Toolchain/msAgent/profiler-analysis-topology.html';
  const title = '性能调优规划-思维链';
  const themeMessage = 'insightchat:profiler-theme';
  const expandMessage = 'insightchat:profiler-expand';
  const playbackMessage = 'insightchat:profiler-playback';
  const playbackReadyMessage = 'insightchat:profiler-playback-ready';
  const themes = ['calc', 'infinite', 'chase'];

  function adaptPlayback(html) {
    const patches = [
      ['    let caseTimer;', `    let caseTimer;
    let applySharedPhase;
    let traceElapsed = 0;`],
      ['    function runScenario() {', `    function runScenario(playback) {
      applySharedPhase = null;`],
      ['      const now = performance.now();\n      let endTime = 0;',
        '      const now = performance.now() - traceElapsed;\n      let endTime = 0;'],
      ['      function advance() {\n        const lastPhase', `      function publishPhase(startedAt) {
        if ("topologyCompact" in document.documentElement.dataset) {
          parent.postMessage({ type: "${playbackMessage}", step: run.step, startedAt, finished: run.finished }, "*");
        }
      }
      function advance() {
        const startedAt = Date.now();
        const lastPhase`],
      ['        const traceTime = updateReplay(lastPhase && !animateReplay, animateReplay);',
        '        const traceTime = updateReplay(lastPhase && !animateReplay, animateReplay);\n        publishPhase(startedAt);'],
      ['            updateReplay(true, false);', '            updateReplay(true, false);\n            publishPhase(startedAt);'],
      ['      advance();\n    }', `      if (playback?.type !== "${playbackMessage}") {
        advance();
        return;
      }
      // The preview owns phase boundaries. Reuse the original trace scheduler
      // and advance its clock by the time already spent in the shared phase.
      applySharedPhase = ({ step, startedAt, finished }) => {
        clearTraces();
        if (finished || !animateReplay) {
          run.step = run.phases.length - 1;
          run.thinking = null;
          updateReplay(true, false);
          return;
        }
        const phase = Math.min(step, run.phases.length - 1);
        if (phase > 0) {
          run.step = phase - 1;
          updateFocus(false, true);
        }
        run.step = phase;
        traceElapsed = Math.max(0, Date.now() - startedAt);
        updateReplay(false, true);
        traceElapsed = 0;
        if (traceFrame) {
          cancelAnimationFrame(traceFrame);
          advanceTraces(performance.now());
        }
      };
      applySharedPhase(playback);
    }`],
      ['    renderScenarioIntents();\n    runScenario();', `    renderScenarioIntents();
    if ("topologyFollow" in document.documentElement.dataset) {
      let awaitingPhase = true;
      let previousPhase;
      addEventListener("message", (event) => {
        const phase = event.data;
        if (event.source !== parent || phase?.type !== "${playbackMessage}") return;
        if (applySharedPhase && previousPhase?.step === phase.step &&
            previousPhase.startedAt === phase.startedAt && previousPhase.finished === phase.finished) return;
        previousPhase = phase;
        if (awaitingPhase || phase.attach) {
          awaitingPhase = false;
          runScenario(phase);
        } else {
          applySharedPhase?.(phase);
        }
      });
      parent.postMessage({ type: "${playbackReadyMessage}" }, "*");
    } else {
      runScenario();
    }`],
    ];
    for (const [anchor, replacement] of patches) {
      if (!html.includes(anchor)) throw new Error('msAgent topology replay markup has changed');
      html = html.replace(anchor, replacement);
    }
    return html;
  }

  function adapt(html, theme = null, follow = false) {
    html = adaptPlayback(html.replace(/\r\n/g, '\n'));
    const graphInit = 'const graph = byId("graph");';
    const replay = 'const animateReplay = !matchMedia("(prefers-reduced-motion: reduce)").matches;';
    if (!html.includes('id="graph-expand"') || !html.includes(graphInit) || !html.includes(replay) || !html.includes('</head>')) {
      throw new Error('msAgent topology embed markup has changed');
    }
    return html.replace(/href="(\.\.\/vendor\/[^"]+)"/g, (_, asset) => 'href="' + new URL(asset, published).href + '"')
      .replaceAll('"../pic/"', JSON.stringify(new URL('../pic/', published).href))
      .replace('link.href = window.location.origin === pagesOrigin ? repositoryPath + path : path;',
        'link.href = repositoryPath + path; link.target = "_blank"; link.rel = "noopener";')
      .replace(graphInit, graphInit + '\n    if ("topologyCompact" in document.documentElement.dataset) graph.dataset.view = "compact";')
      .replace(replay, replay.replace('!matchMedia', '!("topologyStill" in document.documentElement.dataset) && !matchMedia'))
      .replace('</head>', `<style>
        .page-header, .workspace > .sidebar { display: none; }
        main { width: 100%; margin: 0; }
        .workspace {
          grid-template-columns: minmax(0, 1fr);
          grid-template-rows: minmax(292px, 2fr) minmax(200px, 1fr);
          height: 100dvh; min-height: 516px;
        }
        .workspace .graph-slot, .workspace .detail-pane { height: auto; grid-column: auto; }
        @media (min-width: 820px) {
          .workspace { grid-template-columns: minmax(0, 1fr) minmax(280px, 32%); grid-template-rows: minmax(0, 1fr); }
        }
        html[data-topology-compact], html[data-topology-compact] body { background: transparent; }
        [data-topology-compact] :is(.detail-pane, .controls, .legend) { display: none; }
        [data-topology-compact] .workspace { display: block; height: auto; min-height: 0; padding: 0; }
        [data-topology-compact] :is(.graph-slot, .graph-scroll) { border: 0; overflow: clip; }
        [data-topology-compact] :is(.graph-slot, .graph-panel) { border-radius: 0; }
        [data-topology-compact] .graph-scroll { background: transparent; }
        [data-topology-compact] .graph-frame { max-width: 100%; cursor: pointer; }
        .graph-frame:has(.graph[data-view="compact"]) { border: 0; }
        :is([data-ms-theme="calc"], [data-ms-theme="infinite"]) .graph-frame:has(.graph[data-view="compact"]) {
          --canvas-background: var(--card-neutral-bg);
        }
      </style>
      <script>
        (() => {
          const root = document.documentElement;
          const params = new URLSearchParams(location.search);
          if (${follow} || params.has('follow')) root.dataset.topologyFollow = '';
          if (params.get('motion') === 'still') root.dataset.topologyStill = '';
          const theme = ${JSON.stringify(theme)} || params.get('theme');
          const themes = ${JSON.stringify(themes)};
          const setTheme = (value) => { if (themes.includes(value)) root.dataset.msTheme = value; };
          setTheme(theme || 'calc');
          addEventListener('message', (event) => {
            if (event.source === parent && event.data?.type === '${themeMessage}') setTheme(event.data.theme);
          });
          if (params.get('view') === 'compact') {
            root.dataset.topologyCompact = '';
            document.addEventListener('wheel', (event) => event.stopPropagation(), { capture: true });
            document.addEventListener('click', (event) => {
              if (!event.target.closest('#graph-frame')) return;
              event.stopPropagation();
              parent.postMessage({ type: '${expandMessage}' }, '*');
            }, true);
            document.addEventListener('DOMContentLoaded', () => {
              const expand = document.getElementById('graph-expand');
              expand.title = ${JSON.stringify('展开' + title)};
              expand.setAttribute('aria-label', expand.title);
              document.getElementById('graph-scroll').removeAttribute('tabindex');
              document.getElementById('graph').setAttribute('inert', '');
            });
          }
        })();
      </script></head>`);
  }

  if (typeof module === 'object' && module.exports) {
    module.exports = { adapt };
    return;
  }

  const currentTheme = () => document.documentElement.dataset.themeId || 'calc';
  const localFrameOrigin = location.protocol === 'file:' ? 'null' : location.origin;
  const compactFrames = new WeakMap();
  const detailSources = new WeakMap();
  const frameSelector = 'iframe[data-profiler-topology]';
  const detailBootstrap = 'data:text/html;charset=utf-8,' + encodeURIComponent(`<script>
    addEventListener('message', function loadTopology(event) {
      if (event.source !== parent || typeof event.data !== 'string') return;
      removeEventListener('message', loadTopology);
      document.open();
      document.write(event.data);
      document.close();
    });
  </script>`);

  function syncTheme(frame) {
    frame.contentWindow?.postMessage({ type: themeMessage, theme: currentTheme() }, '*');
  }

  function createFrame(mode) {
    const frame = document.createElement('iframe');
    frame.title = title;
    frame.dataset.profilerTopology = mode;
    // The bundled snapshot is same-origin, and the published detail uses an
    // opaque data document. Both avoid sandbox process isolation at DevTools zoom.
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');
    frame.addEventListener('load', () => syncTheme(frame));
    return frame;
  }

  function localSource(mode) {
    return '../vendor/profiler-topology.html?view=' + mode + '&theme=' + encodeURIComponent(currentTheme());
  }

  function createPreview(onExpand) {
    const frame = createFrame('compact');
    frame.className = 'wzh-chat-plan-frame';
    frame.loading = 'lazy';
    frame.src = localSource('compact');
    compactFrames.set(frame, { onExpand, phase: null, completed: false });
    return frame;
  }

  function sendPhase(detail, preview, attach = false) {
    const phase = compactFrames.get(preview)?.phase;
    if (phase) detail.contentWindow?.postMessage({ ...phase, attach }, '*');
  }

  function followPreview(detail, preview) {
    if (!compactFrames.has(preview)) return;
    detailSources.set(detail, preview);
    sendPhase(detail, preview, true);
  }

  function publishPhase(preview, phase) {
    compactFrames.get(preview).phase = phase;
    document.querySelectorAll('iframe[data-profiler-topology="detail"]').forEach((detail) => {
      if (detailSources.get(detail) === preview) sendPhase(detail, preview);
    });
  }

  function showCompletedPreview(frame) {
    compactFrames.get(frame).completed = true;
    publishPhase(frame, { type: playbackMessage, step: 0, startedAt: 0, finished: true });
    frame.src = localSource('compact') + '&motion=still';
  }

  let publishedSource;
  function createDetail() {
    const frame = createFrame('detail');
    if (!publishedSource) {
      publishedSource = fetch(published, {
        credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(3000),
      }).then((response) => {
        if (!response.ok) throw new Error('Topology HTTP ' + response.status);
        return response.text();
      });
    }
    publishedSource.then((html) => {
      if (!frame.isConnected) return;
      const detail = adapt(html, currentTheme(), true);
      frame.addEventListener('load', () => frame.contentWindow?.postMessage(detail, '*'), { once: true });
      frame.src = detailBootstrap;
    }).catch(() => {
      publishedSource = null;
      if (frame.isConnected) frame.src = localSource('detail') + '&follow';
    });
    return frame;
  }

  window.addEventListener('message', (event) => {
    const data = event.data;
    if (![expandMessage, playbackMessage, playbackReadyMessage].includes(data?.type)) return;
    const frame = Array.from(document.querySelectorAll(frameSelector)).find(
      (item) => item.contentWindow === event.source,
    );
    if (!frame) return;
    if (data.type === playbackReadyMessage) {
      if (detailSources.has(frame) && (event.origin === 'null' || event.origin === localFrameOrigin)) {
        sendPhase(frame, detailSources.get(frame), true);
      }
      return;
    }
    const preview = compactFrames.get(frame);
    if (!preview || event.origin !== localFrameOrigin) return;
    if (data.type === expandMessage && frame.getClientRects().length) preview.onExpand(frame);
    if (data.type === playbackMessage && !preview.completed && Number.isInteger(data.step) && data.step >= 0 &&
        Number.isFinite(data.startedAt) && typeof data.finished === 'boolean') {
      publishPhase(frame, { type: playbackMessage, step: data.step, startedAt: data.startedAt, finished: data.finished });
    }
  });

  new MutationObserver(() => document.querySelectorAll(frameSelector).forEach(syncTheme))
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme-id'] });
  window.MSI_PROFILER_TOPOLOGY = { title, createPreview, showCompletedPreview, createDetail, followPreview };
})();
