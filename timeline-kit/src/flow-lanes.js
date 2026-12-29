// Timeline 26.0.0 exposes locateUnit (select + scroll) but no expansion-only message.
// Use the mounted Scroller's session and its own ordering for virtual rows.
// Keep the React-specific lookup here, scoped to the bundled Level 2 frame.
function* mountedProps(node) {
  if (!node) return;
  const fiber = Object.keys(node).find(name => name.startsWith('__reactFiber$'));
  let current = node[fiber];
  if (current?.alternate) {
    // React can keep the DOM reference on the previous render after a sort or theme switch.
    let root = current;
    while (root.return) root = root.return;
    if (root.stateNode?.current === root.alternate) current = current.alternate;
  }
  for (; current; current = current.return) yield current.memoizedProps;
}

function nativeProps(node, key) {
  for (const props of mountedProps(node)) {
    if (props?.session && props[key]) return props;
  }
}

// AscendUnit uses the original name (including digits) and this palette order.
// Read the actual theme colors so that hidden and off-screen slices match too.
const sliceColors = [
  'deepBlue', 'coralRed', 'tealGreen', 'aquaBlue', 'raspberryPink', 'vividBlue',
  'vividRed', 'royalPurple', 'skyBlue', 'sunsetOrange', 'amethystPurple', 'limeGreen',
];

export function sliceColorKey(name) {
  let sum = 0;
  for (let i = 0; i < name.length; i++) sum += 31 * name.charCodeAt(i);
  return sliceColors[sum % sliceColors.length];
}

export function syncSlicePalette(drawer) {
  for (const props of mountedProps(drawer)) {
    const palette = props?.theme?.colorPalette;
    if (!palette) continue;
    for (const key of sliceColors) drawer.style.setProperty('--level2-' + key, palette[key]);
    return;
  }
}

export function selectedTableRows(row) {
  // The outer Table receives the entire sorted, filtered result. Its virtual
  // children only receive the rows currently rendered in the viewport.
  let rows;
  for (const props of mountedProps(row)) {
    const data = props?.dataSource;
    if (Array.isArray(data) && data[0]?.wallDuration != null) rows = data;
  }
  return rows;
}

export const pointId = point => [point.rankId, point.metaType, point.pid, point.tid, point.id].join('/');

export function buildFlowGraph(params, groups, detail) {
  const points = new Map();
  const edges = [];
  for (const { flows } of groups) {
    for (const { from, to } of flows) {
      const source = pointId(from);
      const target = pointId(to);
      points.set(source, from);
      points.set(target, to);
      edges.push({ source, target });
    }
  }
  // Unlinked events, including zero-duration markers, still have a real
  // timestamp and lane. Use the detail response for their one locatable node.
  const selectedId = pointId(params);
  if (!points.size && detail?.title && Number.isFinite(detail.duration)) {
    points.set(selectedId, { ...params, name: detail.title, duration: detail.duration, timestamp: params.startTime });
  }
  return { selectedId, points, ordered: [...points.keys()], edges };
}

function matches(unit, point) {
  const m = unit.metadata;
  return unit.name === 'Thread' && m?.cardId === point.rankId && m.metaType === point.metaType &&
    m.processId === point.pid && m.threadId === point.tid;
}

// Follow UnitInfo.onExpand, without its selectSelf side effect. A collapsed
// stack needs its chart height updated in addition to opening the parent rows.
function setExpanded(session, unit, open) {
  if (unit.isExpanded === open) return;
  delete unit.onceExpand;
  unit.isExpanded = open;
  if (unit.collapsible) unit.collapseAction?.(unit);
  if (!open) return;
  for (const child of unit.children ?? []) {
    if (child.name !== 'Thread' || child.hasExpanded || !child.chart) continue;
    const { cardId, processId, threadId } = child.metadata;
    session.threadsToFetch?.set([cardId, processId, threadId].join('_'), child);
  }
}

export function expandFlowPaths(session, points) {
  const path = new Set();
  function visit(unit) {
    let found = points.some(point => matches(unit, point));
    for (const child of unit.children ?? []) {
      if (visit(child)) found = true;
    }
    if (found && !unit.isExpanded && (unit.children?.length || unit.collapsible)) path.add(unit);
    return found;
  }
  for (const root of session.units) {
    if (points.some(point => point.rankId === root.metadata.cardId)) visit(root);
  }
  for (const unit of path) setExpanded(session, unit, true);
  if (path.size) session.renderTrigger = !session.renderTrigger;
}

// A row can be unmounted between a tree change and scroll compensation.
// Measure the selected depth in the full layout, including row dividers.
export function blockTop({ session, orderOptions }, unit, depth, pinned) {
  const { preOrderFlatten, options } = orderOptions;
  const roots = pinned ? session.pinnedUnits : session.units;
  let top = 0;
  for (const row of preOrderFlatten(roots, 0, options)) {
    if (!row.isUnitVisible || row.isMerged) continue;
    if (row === unit) {
      const config = unit.chart?.config;
      return top + (config?.isCollapse ? 0 : depth * (config?.rowHeight ?? 20));
    }
    top += row.height() + 1;
  }
}

export function bindFlowLanes(doc, drawer, signal, preserveBottomPanel) {
  const view = doc.defaultView;
  const panel = drawer.parentElement;
  let pressed;
  let toggle;
  let stop;

  function release() {
    stop?.();
    stop = pressed = toggle = undefined;
  }

  function hold(scroller, model, unit, depth, clickY) {
    stop?.();
    const pinned = scroller.id === 'pinnedUnitWrapperScroller';
    const offset = () => blockTop(model, unit, depth, pinned);
    const y = clickY ?? (offset() - scroller.scrollTop);
    const laneView = scroller.querySelector('.laneView');
    if (!laneView || !Number.isFinite(y) || y < 0 || (clickY == null && y >= scroller.clientHeight)) return;
    const restore = () => {
      const top = offset();
      if (top === undefined || !scroller.clientHeight) return;
      // Opening the footer can cover a low row. Move only as far as needed
      // to keep the block visible, and leave the horizontal domain untouched.
      const visibleY = Math.min(y, Math.max(0, scroller.clientHeight - 21));
      const next = Math.min(scroller.scrollHeight - scroller.clientHeight, Math.max(0, top - visibleY));
      if (Math.abs(next - scroller.scrollTop) > 0.5) {
        scroller.scrollTop = next;
        // Update the native virtual row range before the next paint.
        scroller.dispatchEvent(new view.Event('scroll'));
      }
    };
    const layout = new view.MutationObserver(restore);
    layout.observe(laneView, { attributes: true, attributeFilter: ['style'] });
    const size = new view.ResizeObserver(restore);
    size.observe(scroller);
    stop = () => { layout.disconnect(); size.disconnect(); };
  }

  const listen = (type, fn) => doc.addEventListener(type, fn, { capture: true, signal });
  listen('wheel', release);
  listen('keydown', release);
  listen('pointerdown', event => {
    release();
    const closed = drawer.classList.contains('is-collapsed');
    if (closed || event.target.closest?.('.splitLine')) panel.style.removeProperty('--level2-footer-limit');
    const row = event.target.closest?.('.unit');
    const scroller = row?.closest('.laneWrapper');
    if (!scroller || event.button !== 0) return;
    const unit = nativeProps(row.querySelector('.unit-info'), 'unit')?.unit;
    if (!unit) return;
    if (event.target.closest('.chart, .chart-selected')) {
      const rowHeight = unit.chart?.config?.rowHeight || 20;
      const top = row.getBoundingClientRect().top;
      const depth = unit.chart?.config?.isCollapse ? 0 : Math.floor((event.clientY - top) / rowHeight);
      const y = top + depth * rowHeight - scroller.getBoundingClientRect().top - scroller.clientTop;
      pressed = { scroller, unit, y };
      // The native first-selection effect toggles even a manually opened
      // drawer. Keep it open, or closed if a header and a row would not fit.
      const available = panel.clientHeight + scroller.clientHeight - y - rowHeight - 2;
      if (!closed || available < 104) preserveBottomPanel();
      else if (unit.name === 'Thread') panel.style.setProperty('--level2-footer-limit', available + 'px');
    } else if (event.target.closest('[data-testid="expand-btn"]')) {
      // An arrow click changes the tree only. Leave clicks on the lane title
      // and lazy-loaded groups to the original selection handler.
      const model = nativeProps(scroller, 'orderOptions');
      const selected = model?.session.selectedData;
      if (selected && !unit.spreadUnits?.action) toggle = { scroller, model, unit, selected };
    }
  });
  listen('mousedown', event => {
    if (toggle) event.stopPropagation();
  });
  listen('mouseup', event => {
    if (!toggle) return;
    const { scroller, model, unit, selected } = toggle;
    toggle = undefined;
    if (!event.target.closest?.('[data-testid="expand-btn"]')) return;
    event.stopPropagation();
    const { session } = model;
    const source = session.selectedDataUnit ?? session.selectedUnits[0];
    if (source) hold(scroller, model, source, selected.depth ?? 0);
    setExpanded(session, unit, !unit.isExpanded);
    session.renderTrigger = !session.renderTrigger;
  });
  signal.addEventListener('abort', release, { once: true });

  return (selected, points) => {
    const scroller = pressed?.scroller ?? doc.getElementById('unitWrapperScroller');
    const model = scroller && nativeProps(scroller, 'orderOptions');
    if (!model || !selected) return;
    if (pressed && matches(pressed.unit, selected)) {
      hold(scroller, model, pressed.unit, selected.depth ?? 0, pressed.y);
    }
    pressed = undefined;
    expandFlowPaths(model.session, points);
  };
}
