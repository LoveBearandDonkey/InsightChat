import './timeline-colors.js';
import './timeline-foot.js';
import {
  bindFlowLanes, buildFlowGraph, pointId, selectedTableRows, sliceColorKey, syncSlicePalette,
} from '../timeline-kit/src/flow-lanes.js';

const tabs = { chain: 'SliceDetail', list: 'SliceList', system: 'SystemView', find: 'Find' };

function laneNames(events) {
  const names = new Map();
  function visit(rank, unit) {
    if (unit.type === 'thread') {
      const { processId, threadId, threadName } = unit.metadata;
      names.set([rank, processId, threadId].join('/'), threadName);
    }
    for (const child of unit.children ?? []) visit(rank, child);
  }
  for (const { event, body } of events) {
    if (event === 'parse/success') visit(body.unit.metadata.cardId, body.unit);
  }
  return names;
}

function sliceColor(name) {
  const fallback = window.MsiTraceColors.colorForName(name);
  return { bg: 'var(--level2-' + sliceColorKey(name) + ', ' + fallback.bg + ')', fg: '#fff' };
}

function describe(point, lanes) {
  const rank = point.rankId.split('-').at(-1);
  const lane = lanes.get([point.rankId, point.pid, point.tid].join('/')) ?? point.tid;
  const label = {
    PYTORCH_API: 'PyTorch (CPU)',
    CANN_API: 'CANN / ' + lane,
    'Ascend Hardware': 'Ascend Hardware / ' + lane,
    HCCL: 'Communication / ' + lane.split(':')[0],
  }[point.metaType] ?? lane;
  return {
    name: point.name, start: point.timestamp / 1e6, dur: point.duration / 1e6, color: sliceColor(point.name),
    label, fullPath: 'Rank ' + rank + ' / ' + (point.metaType === 'HCCL' ? lane : label),
  };
}

// Keep the original tab panes mounted. React owns the data, search results,
// range selection and splitter. The workbench owns the header and call graph.
export function mountLevel2Footer({ doc, drawer, details, tabBar, signal, toggle, showLocation, preserveBottomPanel, replay }) {
  const { bindHeader, syncHeader, renderChainGraph, chainPrompt } = window.MsiTimelineFoot;
  const lanes = laneNames(replay.replayEvents);
  const expandLanes = bindFlowLanes(doc, drawer, signal, preserveBottomPanel);
  const content = details.querySelector('.ant-tabs-content');
  const head = doc.importNode(document.getElementById('timeline-foot-head').content, true);
  const actions = doc.importNode(document.getElementById('timeline-foot-actions').content, true);
  const analyze = actions.querySelector('#msiChainAnalyze');
  const insert = actions.querySelector('#msiListInsert');
  for (const href of [
    '../timeline-kit/src/msds/tokens.css', '../timeline-kit/src/msds/calculate.css', '../timeline-kit/src/msds/chase.css',
    './timeline-swim.css', './timeline-foot.css', './level2-foot.css',
  ]) {
    const link = doc.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL(href, import.meta.url);
    doc.head.append(link);
  }
  const syncTheme = () => {
    const theme = document.documentElement.dataset.msTheme;
    doc.documentElement.dataset.msTheme = theme;
    doc.documentElement.dataset.theme = theme === 'chase' ? 'dark' : 'light';
  };
  syncTheme();
  const themes = new MutationObserver(syncTheme);
  themes.observe(document.documentElement, { attributes: true, attributeFilter: ['data-ms-theme'] });
  // The native body class changes just before React commits its new theme.
  const palette = new MutationObserver(() => doc.defaultView.requestAnimationFrame(() => {
    if (!signal.aborted) syncSlicePalette(drawer);
  }));
  palette.observe(doc.body, { attributes: true, attributeFilter: ['class'] });
  syncSlicePalette(drawer);

  drawer.id = 'msiSelectionPanel';
  drawer.classList.add('msi-content-foot');
  drawer.prepend(head);
  details.id = 'msiFootBody';
  content.classList.add('msi-foot-body');
  const verticalTitle = doc.createElement('span');
  verticalTitle.className = 'msi-foot-title-vert';
  verticalTitle.textContent = '选中详情';
  verticalTitle.setAttribute('aria-hidden', 'true');
  const right = doc.createElement('section');
  right.className = 'msi-foot-right';
  right.id = 'msiChainPanel';
  right.setAttribute('role', 'tabpanel');
  right.innerHTML = '<div class="msi-chain-flow" id="msiCallChain" hidden></div>' +
    '<p class="msi-foot-placeholder">请选择泳道对象</p>';
  content.append(verticalTitle, right, actions);
  const chain = right.querySelector('.msi-chain-flow');
  const placeholder = right.querySelector('.msi-foot-placeholder');
  const detail = content.querySelector('[id$="-panel-SliceDetail"]');
  const range = doc.createElement('dl');
  range.className = 'msi-basic-grid msi-range-details';
  range.setAttribute('aria-labelledby', 'msiDetailTitle');
  content.append(range);
  const nativeTab = name => tabBar.querySelector(`[role="tab"][id$="-tab-${tabs[name]}"]`);
  const isCollapsed = () => drawer.getAttribute('aria-disabled') === 'true';
  const activateTab = name => nativeTab(name)?.click();
  bindHeader(drawer, {
    signal, activateTab, onFold: sync,
    setCollapsed(collapsed) {
      if (isCollapsed() !== collapsed) toggle();
    },
  });
  right.setAttribute('aria-labelledby', 'msiFootTab-chain');

  let graph;
  let rangeRows = [];
  const describeNode = id => describe(graph.points.get(id), lanes);
  const expandGraph = () => expandLanes(graph.points.get(graph.selectedId), [...graph.points.values()]);
  function render() {
    if (!chain.clientWidth || !graph?.points.size) return;
    // A resize only changes the two column widths. Keep the focused node alive.
    renderChainGraph(chain, graph, graph.selectedId, describeNode, { reuseNodes: chain.childElementCount > 0 });
  }
  function syncSelection() {
    // Clicking empty canvas clears the native detail without sending a query.
    const title = detail?.querySelector('.sliceDetailMsg');
    if (title) {
      const { bg, fg } = sliceColor(graph?.points.get(graph.selectedId)?.name ?? title.textContent);
      title.classList.add('msi-basic-taskbar');
      title.style.background = bg;
      title.style.color = fg;
    }
    chain.hidden = !title || !graph?.points.size;
    placeholder.hidden = !chain.hidden;
    analyze.title = chain.hidden ? '请先选择泳道对象' : '分析调用链';
    if (!chain.hidden && !chain.childElementCount) render();
  }
  function select(params, { unitAllFlows, data }) {
    range.replaceChildren();
    rangeRows = [];
    if (graph?.selectedId === pointId(params) && graph.points.size) {
      if (unitAllFlows) expandGraph();
      return;
    }
    // Search navigation may request details without a canvas flow query.
    unitAllFlows ??= replay.query('timeline', { command: 'unit/flows', params }).unitAllFlows;
    graph = buildFlowGraph(params, unitAllFlows, data);
    chain.replaceChildren();
    delete chain.dataset.layoutWidth;
    syncSelection();
    if (graph.points.size) expandGraph();
  }
  function selectRange({ rankId, metadataList, startTime, endTime }, { data = [] }) {
    range.replaceChildren();
    rangeRows = data;
    if (!data.length) return;
    const ms = ns => (ns / 1e6).toFixed(5) + ' ms';
    const rows = [
      ['Rank', rankId.split('-').at(-1)],
      ['泳道', metadataList.map(({ pid, tid }) => lanes.get([rankId, pid, tid].join('/')) ?? tid).join('、')],
      ['开始时间', ms(startTime)],
      ['结束时间', ms(endTime)],
      ['框选时长', ms(endTime - startTime)],
      ['事件数', data.reduce((count, group) => count + group.occurrences, 0)],
    ];
    for (const [label, value] of rows) {
      const key = doc.createElement('dt');
      const item = doc.createElement('dd');
      key.textContent = label;
      item.textContent = value;
      range.append(key, item);
    }
  }
  const parentOrigin = location.hostname === '127.0.0.1' && new URLSearchParams(location.search).get('fileHost') === '1'
    ? '*' : location.origin;
  const insertInChat = payload => window.parent.postMessage({ type: 'msi-timeline-kit-insert', ...payload }, parentOrigin);
  analyze.addEventListener('click', () => {
    if (!chain.hidden) insertInChat({ prompt: chainPrompt(graph, graph.selectedId, describeNode) });
  }, { signal });
  insert.addEventListener('click', () => {
    const row = content.querySelector('[id$="-panel-SliceList"] .ant-table-row');
    if (!row) return;
    const items = (selectedTableRows(row) ?? rangeRows).map(({ title: name, wallDuration, occurrences }) => ({
      name, title: name + ' · ' + (wallDuration / 1e6).toFixed(6) + ' ms · ' + occurrences + ' 次',
    }));
    if (items.length) insertInChat({ items });
  }, { signal });
  const size = new ResizeObserver(entries => {
    // Native tables measure their height on bottomResize. The drawer may
    // still be hidden when React emits its initial resize.
    if (entries.some(entry => entry.target === details && entry.contentRect.height > 0)) {
      doc.defaultView.dispatchEvent(new doc.defaultView.Event('bottomResize'));
    }
    if (chain.clientWidth && Number(chain.dataset.layoutWidth) !== chain.clientWidth) render();
  });
  size.observe(chain);
  size.observe(details);
  chain.addEventListener('click', event => {
    const point = graph?.points.get(event.target.closest('[data-locate-task]')?.dataset.locateTask);
    if (!point) return;
    showLocation({ target: {
      ...point, processId: point.pid, threadId: point.tid, startTime: point.timestamp, showSelectedData: true,
    } }, () => !signal.aborted);
  }, { signal });

  function sync() {
    for (const tab of drawer.querySelectorAll('.msi-foot-tab')) {
      const name = tab.dataset.footTab;
      tab.id = 'msiFootTab-' + name;
      const target = name === 'chain' ? right.id : nativeTab(name)?.getAttribute('aria-controls');
      if (target) tab.setAttribute('aria-controls', target);
    }
    const active = Object.keys(tabs).find(name => nativeTab(name)?.getAttribute('aria-selected') === 'true');
    syncHeader(drawer, isCollapsed(), active);
    right.hidden = active !== 'chain';
    analyze.hidden = active !== 'chain';
    insert.hidden = active !== 'list';
    detail.setAttribute('aria-hidden', String(drawer.classList.contains('is-detail-collapsed')));
    detail.setAttribute('aria-labelledby', 'msiDetailTitle');
  }
  const state = new MutationObserver(sync);
  state.observe(drawer, { attributes: true, attributeFilter: ['aria-disabled'] });
  state.observe(tabBar, { subtree: true, attributes: true, attributeFilter: ['aria-selected', 'id', 'aria-controls'] });
  const selection = new MutationObserver(syncSelection);
  selection.observe(detail, { childList: true, characterData: true, subtree: true });
  if (isCollapsed()) activateTab('chain');
  sync();
  signal.addEventListener('abort', () => {
    themes.disconnect();
    palette.disconnect();
    state.disconnect();
    selection.disconnect();
    size.disconnect();
  }, { once: true });
  return { select, selectRange };
}
