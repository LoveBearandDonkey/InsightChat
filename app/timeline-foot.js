/* Shared interaction state and layout for the workbench and Level 2. */
(() => {
  'use strict';

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]
  ));

  function syncHeader(panel, collapsed, tabName) {
    panel.classList.toggle('is-collapsed', collapsed);
    panel.setAttribute('aria-expanded', String(!collapsed));
    const toggle = panel.querySelector('.msi-foot-close');
    toggle.setAttribute('aria-expanded', String(!collapsed));
    toggle.title = collapsed ? '展开详情栏' : '收起详情栏';
    toggle.setAttribute('aria-label', toggle.title);
    panel.querySelectorAll('.msi-foot-tab').forEach(tab => {
      const active = tabName ? tab.dataset.footTab === tabName : tab.classList.contains('is-active');
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active && !collapsed));
      tab.tabIndex = active ? 0 : -1;
    });
  }

  function bindHeader(panel, { setCollapsed, activateTab, onFold, signal }) {
    const head = panel.querySelector('.msi-foot-head');
    const fold = head.querySelector('.msi-foot-fold');
    head.addEventListener('click', event => {
      const collapsed = panel.classList.contains('is-collapsed');
      if (event.target.closest('.msi-foot-close')) return setCollapsed(!collapsed);
      if (fold.contains(event.target)) {
        const folded = panel.classList.toggle('is-detail-collapsed');
        fold.setAttribute('aria-expanded', String(!folded));
        fold.title = folded ? '展开选中详情' : '折叠选中详情';
        fold.setAttribute('aria-label', fold.title);
        onFold?.();
        return;
      }
      const tab = event.target.closest('.msi-foot-tab');
      if (collapsed) setCollapsed(false);
      if (tab) activateTab(tab.dataset.footTab);
    }, { signal });
    head.addEventListener('keydown', event => {
      const tabs = [...head.querySelectorAll('.msi-foot-tab:enabled')];
      const index = tabs.indexOf(event.target);
      if (index < 0) return;
      const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      const tab = tabs[(next + tabs.length) % tabs.length];
      tab.focus();
      tab.click();
    }, { signal });
  }

  function selectedChainPathEdges(edges, selectedId) {
    const upstream = new Set([selectedId]);
    const downstream = new Set([selectedId]);
    let grew = true;
    while (grew) {
      grew = false;
      edges.forEach((edge) => {
        if (upstream.has(edge.target) && !upstream.has(edge.source)) {
          upstream.add(edge.source);
          grew = true;
        }
        if (downstream.has(edge.source) && !downstream.has(edge.target)) {
          downstream.add(edge.target);
          grew = true;
        }
      });
    }
    return new Set(edges.filter((edge) =>
      (upstream.has(edge.source) && upstream.has(edge.target)) ||
      (downstream.has(edge.source) && downstream.has(edge.target))));
  }

  function drawChainGraphLinks(graph, edges, stackVerticalEdges, selectedPathEdges) {
    if (!graph?.isConnected) return;
    const svg = graph.querySelector('.msi-chain-graph-links');
    const mount = svg?.querySelector('g');
    if (!svg || !mount) return;
    const graphRect = graph.getBoundingClientRect();
    const cards = new Map([...graph.querySelectorAll('[data-chain-id]')]
      .map((card) => [card.dataset.chainId, card]));
    svg.setAttribute('viewBox', '0 0 ' + graphRect.width + ' ' + graphRect.height);
    mount.innerHTML = edges.map((edge) => {
      const source = cards.get(edge.source)?.querySelector('.msi-chain-taskbar')?.getBoundingClientRect();
      const target = cards.get(edge.target)?.querySelector('.msi-chain-taskbar')?.getBoundingClientRect();
      if (!source || !target) return '';
      const type = edge.type === 'communication' ? 'communication' : edge.type === 'operator' ? 'operator' : 'dispatch';
      const selectedPath = selectedPathEdges.has(edge);
      const pathClass = selectedPath ? ' is-selected-path' : '';
      const marker = selectedPath ? 'selected' : type;
      const endpoints = ' data-source="' + esc(edge.source) + '" data-target="' + esc(edge.target) + '"';
      if (edge.vertical && stackVerticalEdges) {
        const x = (source.left + source.right) / 2 - graphRect.left;
        const y1 = source.bottom - graphRect.top + 2;
        const y2 = target.top - graphRect.top - 2;
        return '<path class="msi-chain-graph-link msi-chain-graph-link--' + type +
          pathClass + '"' + endpoints + ' d="M' + x.toFixed(1) + ',' + y1.toFixed(1) + ' V' + y2.toFixed(1) +
          '" marker-end="url(#msiChainGraphArrow-' + marker + ')"></path>';
      }
      const x1 = source.right - graphRect.left;
      const y1 = (source.top + source.bottom) / 2 - graphRect.top;
      const x2 = target.left - graphRect.left - 2;
      const y2 = (target.top + target.bottom) / 2 - graphRect.top;
      const bend = Math.max(22, (x2 - x1) * .45);
      return '<path class="msi-chain-graph-link msi-chain-graph-link--' + type +
        pathClass + (edge.inferred && !edge.demo ? ' is-inferred' : '') + '"' + endpoints + ' d="M' + x1.toFixed(1) + ',' + y1.toFixed(1) +
        ' C' + (x1 + bend).toFixed(1) + ',' + y1.toFixed(1) + ' ' +
        (x2 - bend).toFixed(1) + ',' + y2.toFixed(1) + ' ' + x2.toFixed(1) + ',' + y2.toFixed(1) +
        '" marker-end="url(#msiChainGraphArrow-' + marker + ')"></path>';
    }).join('');
  }

  function chainPrompt({ ordered, edges }, selectedId, describe) {
    const numbers = new Map(ordered.map((id, index) => [id, index + 1]));
    const nodes = ordered.map((id, index) => {
      const node = describe(id);
      return (index + 1) + '. ' + node.name + (id === selectedId ? '（当前选中）' : '') +
        '；泳道：' + node.fullPath +
        '；开始：' + node.start.toFixed(5) + ' ms；耗时：' + node.dur.toFixed(5) + ' ms';
    });
    const relations = edges.map(edge =>
      numbers.get(edge.source) + ' → ' + numbers.get(edge.target) +
      (edge.demo ? '（演示关系）' : edge.inferred ? '（推断关系）' : '（原始调用关系）'));
    return '请分析以下调用链的上下游关系和性能瓶颈：\n' +
      nodes.join('\n') + (relations.length ? '\n关系：' + relations.join('，') : '');
  }

  function renderChainGraph(chain, component, selectedId, describe, { reuseNodes = false } = {}) {
    const availableWidth = chain.clientWidth || chain.parentElement?.clientWidth || 420;
    const columnsFor = (stackVerticalEdges) => {
      const level = new Map(component.ordered.map((id) => [id, 0]));
      component.ordered.forEach((id) => {
        component.edges.filter((edge) => edge.source === id).forEach((edge) => {
          level.set(edge.target, Math.max(level.get(edge.target) || 0,
            (level.get(id) || 0) + (edge.vertical && stackVerticalEdges ? 0 : 1)));
        });
      });
      const columns = [];
      component.ordered.forEach((id) => {
        const index = level.get(id) || 0;
        (columns[index] ||= []).push(id);
      });
      return columns;
    };
    const horizontalColumns = columnsFor(false);
    const stackVerticalEdges = horizontalColumns.length * 120 + (horizontalColumns.length - 1) * 24 + 4 > availableWidth;
    const columns = stackVerticalEdges ? columnsFor(true) : horizontalColumns;
    const nodeWidth = Math.min(190, Math.max(120,
      Math.floor((availableWidth - (columns.length - 1) * 24 - 4) / columns.length)));
    chain.dataset.layoutWidth = String(availableWidth);
    chain.style.setProperty('--msi-chain-node-w', nodeWidth + 'px');
    const cardHtml = (id) => {
      const { name, dur, color, label, fullPath } = describe(id);
      return '<div class="msi-chain-graph-node" data-chain-id="' + esc(id) + '">' +
        '<span class="msi-chain-path" title="' + esc(fullPath) + '">' + esc(label) + '</span>' +
        '<button class="msi-chain-taskbar' + (id === selectedId ? ' is-current' : '') +
          '" type="button" data-locate-task="' + esc(id) + '"' +
          ' style="background:' + color.bg + ';color:' + color.fg + '" title="' + esc(fullPath + ' / ' + name) + '">' +
          esc(name) + '</button>' +
        '<span class="msi-chain-dur">耗时 ' + esc(dur.toFixed(3)) + ' ms</span>' +
      '</div>';
    };
    if (!reuseNodes) chain.innerHTML = '<div class="msi-chain-graph">' +
      '<svg class="msi-chain-graph-links" aria-hidden="true"><defs>' +
        ['dispatch', 'operator', 'communication', 'selected'].map((type) =>
          '<marker id="msiChainGraphArrow-' + type + '" markerUnits="userSpaceOnUse"' +
          ' markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">' +
          '<path class="msi-chain-graph-arrow msi-chain-graph-arrow--' + type +
          (type === 'selected' ? ' is-selected-path' : '') +
          '" d="M1 1 L8 5 L1 9"></path></marker>').join('') +
      '</defs><g></g></svg>' +
      columns.map((ids) => '<div class="msi-chain-graph-column">' + ids.map(cardHtml).join('') + '</div>').join('') +
      '</div>';
    chain.scrollLeft = 0;
    chain.scrollTop = 0;
    requestAnimationFrame(() => {
      const graph = chain.querySelector('.msi-chain-graph');
      drawChainGraphLinks(graph, component.edges, stackVerticalEdges,
        selectedChainPathEdges(component.edges, selectedId));
      chain.scrollLeft = 0;
    });
  }

  window.MsiTimelineFoot = Object.freeze({ bindHeader, syncHeader, renderChainGraph, selectedChainPathEdges, chainPrompt });
})();
