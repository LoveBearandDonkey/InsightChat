// The original Timeline iframe speaks this postMessage protocol in the desktop app.
export function mountTimeline(container, {
    dataSource, importResult, language, dark, onError = () => {}, onScroll = () => {}, onInteract = () => {}, replay, mountFooter,
}) {
    const frame = document.createElement('iframe');
    frame.id = 'Timeline';
    frame.name = 'Timeline';
    frame.title = 'MindStudio Insight Timeline';
    frame.src = new URL(replay ? '../original/index.html' : '../vendor/Timeline/index.html', import.meta.url).href;
    let isDark = dark;
    let events;
    let stopRankExpansion;
    let stopPreservingBottomPanel;
    let stopCenteringLocation;
    let stopDecoratingPanels;
    let footer;
    let zoomObserver;
    const interactionEvents = ['pointerdown', 'click', 'wheel', 'keydown'];

    function onFrameInput(event) {
        if (!event.isTrusted) return;
        stopCenteringLocation?.();
        stopCenteringLocation = undefined;
        // Keep the guard through mouseup and click, including the native
        // selection effect which may run just after either event.
        if (event.type === 'pointerdown' || event.type === 'keydown') releaseBottomPanelGuard();
        onInteract();
    }

    function releaseBottomPanelGuard() {
        stopPreservingBottomPanel?.();
        stopPreservingBottomPanel = undefined;
    }

    function preserveBottomPanel({ onlyIfOpen = false } = {}) {
        if (stopPreservingBottomPanel) return;
        const drawer = frame.contentDocument?.querySelector('.bottomPanelContainer')?.closest('.dragContainer');
        const panel = drawer?.parentElement;
        if (!panel) return;

        // Native location may toggle the details panel as it selects an event.
        const collapsed = drawer.getAttribute('aria-disabled') === 'true';
        if (onlyIfOpen && collapsed) return;
        const previousMaxHeight = panel.style.maxHeight;
        if (collapsed) panel.style.maxHeight = `${panel.clientHeight}px`;
        const observer = new MutationObserver(() => {
            if ((drawer.getAttribute('aria-disabled') === 'true') === collapsed) return;
            releaseBottomPanelGuard();
            toggleNativeDetails(panel);
        });
        observer.observe(drawer, { attributes: true, attributeFilter: ['aria-disabled'] });
        stopPreservingBottomPanel = () => {
            observer.disconnect();
            panel.style.maxHeight = previousMaxHeight;
        };
    }

    function onFrameScroll(event) {
        if (event.target.matches?.('.laneWrapper')) {
            onScroll([...frame.contentDocument.querySelectorAll('.laneWrapper')].some(scroller => scroller.scrollTop > 0));
        }
    }

    function send(event, body, extra = {}) {
        frame.contentWindow?.postMessage(JSON.stringify({ event, body, ...extra }), location.origin);
    }

    function setTheme(nextDark) {
        isDark = nextDark;
        send('setTheme', { isDark });
    }

    function activateTool(name) {
        const control = frame.contentDocument?.querySelector(`[data-testid="${name}"]`);
        control?.dispatchEvent(new frame.contentWindow.MouseEvent('click', { bubbles: true }));
    }

    function watchZoom(update) {
        const doc = frame.contentDocument;
        function bindZoom() {
            const zoom = doc.querySelector('[data-testid="tool-zoom-in"]')?.parentElement?.parentElement;
            if (!zoom?.querySelector('span')) return;
            const updateValue = () => update(zoom.querySelector('span')?.textContent ?? '');
            zoomObserver.disconnect();
            zoomObserver = new MutationObserver(updateValue);
            zoomObserver.observe(zoom, { childList: true, characterData: true, subtree: true });
            zoom.style.display = 'none';
            const searchButton = doc.querySelector('[data-testid="tool-search"]');
            if (searchButton) {
                // Keep an anchor for the native search popover without adding another tab stop.
                searchButton.style.position = 'absolute';
                searchButton.style.visibility = 'hidden';
            }
            updateValue();
        }
        zoomObserver = new MutationObserver(bindZoom);
        zoomObserver.observe(doc.body, { childList: true, subtree: true });
        bindZoom();
    }

    async function findByName(name) {
        const doc = frame.contentDocument;
        const view = frame.contentWindow;
        const findInput = () => doc.querySelector('.insight-category-search-overlay:not(.ant-tooltip-hidden) input.ant-input');
        if (!findInput()) activateTool('tool-search');
        const input = findInput() ?? await new Promise(resolve => {
            const observer = new MutationObserver(() => {
                const node = findInput();
                if (!node) return;
                clearTimeout(timeout);
                observer.disconnect();
                resolve(node);
            });
            const timeout = setTimeout(() => {
                observer.disconnect();
                resolve(null);
            }, 1500);
            observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
        });
        if (!input) return false;
        if (footer) preserveBottomPanel({ onlyIfOpen: true });
        const setValue = Object.getOwnPropertyDescriptor(view.HTMLInputElement.prototype, 'value').set;
        setValue.call(input, name);
        input.dispatchEvent(new view.Event('input', { bubbles: true }));
        await new Promise(resolve => requestAnimationFrame(resolve));
        input.dispatchEvent(new view.KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true }));
        return true;
    }

    function watchSwimlaneOutline(update) {
        const doc = frame.contentDocument;
        let chart;
        const measure = () => {
            if (!chart) return;
            const rect = chart.getBoundingClientRect();
            const viewport = frame.getBoundingClientRect();
            const edges = [rect.top, viewport.width - rect.right, viewport.height - rect.bottom, rect.left];
            const { borderRadius, borderTopWidth } = doc.defaultView.getComputedStyle(chart);
            update({ inset: edges.map(edge => `${edge}px`).join(' '), borderRadius, borderTopWidth });
        };
        const observer = new ResizeObserver(measure);
        const waitForChart = new MutationObserver(observeChart);
        function observeChart() {
            chart = doc.querySelector('[data-kit-panels] > .topC');
            if (!chart) return;
            waitForChart.disconnect();
            observer.observe(chart);
            measure();
        }
        observer.observe(frame);
        waitForChart.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-kit-panels'] });
        observeChart();
        return () => {
            waitForChart.disconnect();
            observer.disconnect();
        };
    }

    async function query(module, args, signal) {
        if (replay) {
            signal?.throwIfAborted();
            return replay.query(module, args);
        }
        const response = await fetch('./api/query', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ module, ...args }), signal,
        });
        return response.json();
    }

    async function request(message) {
        const { id, args, module, remote = dataSource } = message;
        if (!Number.isFinite(id) || !args?.command) return;
        let body;
        try {
            body = await query(module, args);
        } catch (error) {
            body = { error: { code: -1, message: error.message } };
        }
        send('request', body, { id, dataSource: remote });
        if (args.command === 'unit/threads') footer?.selectRange(args.params, body);
        // A detail response also identifies unlinked events and search selections.
        if (args.command === 'unit/flows' || args.command === 'unit/threadDetail') footer?.select(args.params, body);
    }

    function onMessage(event) {
        if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
        const message = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        switch (message?.event) {
            case 'getTheme':
                setTheme(isDark);
                break;
            case 'getLanguage':
                send('switchLanguage', { lang: language });
                break;
            case 'updateCategory':
                send(message.event, message.body);
                break;
            case 'request':
                void request(message);
                break;
        }
    }

    const parsedCards = new Map();
    const failedCards = new Set();
    const pendingCards = new EventTarget();
    const pendingRanks = new Map((importResult.result ?? [])
        .filter(card => card.result && /^[0-3]$/.test(card.cardName))
        .map(card => [card.rankId, String(card.cardName)]));
    const initialRanks = new Set();
    const ready = new Promise(resolve => frame.addEventListener('load', resolve, { once: true })).then(() => {
        const frameDocument = frame.contentDocument;
        if (frameDocument) {
            stopDecoratingPanels = decorateNativePanels(frameDocument, container, mountFooter && (options => {
                footer = mountFooter({ ...options, showLocation, preserveBottomPanel, replay });
            }));
        }
        frameDocument?.addEventListener('scroll', onFrameScroll, { capture: true, passive: true });
        for (const type of interactionEvents) {
            frameDocument?.addEventListener(type, onFrameInput, { capture: true, passive: true });
        }
        send('frame/loaded', {});
        send('remote/import', { dataSource, importResult, switchProject: true });
        // The host registers cards before replaying their parse notifications.
        function onEvent({ event, body }) {
            if (event === 'kit/closed') onError(new Error(body.message));
            else {
                send(event, body);
                if (event === 'parse/success' && body.unit?.metadata?.cardId) {
                    const cardId = body.unit.metadata.cardId;
                    failedCards.delete(cardId);
                    parsedCards.set(cardId, body);
                    pendingCards.dispatchEvent(new Event(cardId));
                }
                if (event === 'parse/fail' && body.rankId) {
                    failedCards.add(body.rankId);
                    pendingCards.dispatchEvent(new Event(body.rankId));
                }
                if (event === 'parse/success' || event === 'parse/fail') {
                    const cardId = event === 'parse/success' ? body.unit?.metadata?.cardId : body.rankId;
                    if (event === 'parse/success' && pendingRanks.has(cardId)) initialRanks.add(pendingRanks.get(cardId));
                    if (pendingRanks.delete(cardId) && !pendingRanks.size && initialRanks.size) {
                        stopRankExpansion = expandInitialRanks(frame, initialRanks);
                    }
                }
            }
        }
        if (replay) replay.replayEvents.forEach(onEvent);
        else {
            events = new EventSource('./api/events');
            events.onmessage = ({ data }) => onEvent(JSON.parse(data));
        }
        return importResult;
    });

    window.addEventListener('message', onMessage);
    container.append(frame);

    async function prepareLocation(trace, range, signal) {
        const card = findCard(importResult.result ?? [], trace);
        if (!card) throw new Error('这份采集在原版 Timeline 中没有对应的卡。');
        await ready;
        signal.throwIfAborted();
        if (!parsedCards.has(card.rankId) && !failedCards.has(card.rankId)) {
            await new Promise((resolve, reject) => {
                const onAbort = () => reject(signal.reason);
                pendingCards.addEventListener(card.rankId, () => {
                    signal.removeEventListener('abort', onAbort);
                    resolve();
                }, { signal, once: true });
                signal.addEventListener('abort', onAbort, { once: true });
            });
        }
        const parsed = parsedCards.get(card.rankId);
        if (!parsed) throw new Error('原版 Timeline 未能解析目标卡。');
        // Native queries and locateUnit use nanoseconds relative to parse/success.startTime.
        const start = Math.round((trace.originUs + range.start - Number(parsed.startTime) / 1000) * 1000);
        const duration = Math.round((range.end - range.start) * 1000);
        if (!Number.isFinite(start) || start < -2000 || start > parsed.maxTimeStamp) {
            throw new Error('标注时间超出原版 Timeline 的采集范围。');
        }
        const lanes = matchingLanes(parsed.unit, range);
        const name = /^hcom_/i.test(range.event) ? range.event.split('@')[0] : range.event;
        function location(lane, slice) {
            return {
                lane: lane.threadName.trim(),
                target: {
                    ...(slice ?? { startTime: Math.max(0, start), duration: Math.max(duration, 100000), name }),
                    rankId: card.rankId, dbPath: card.dbPath,
                    processId: lane.processId, threadId: lane.threadId, showSelectedData: Boolean(slice),
                },
            };
        }
        async function match(signal) {
            const tolerance = 2000;
            const startTime = Math.max(0, start - tolerance);
            const endTime = Math.max(1, start + tolerance + 1);
            const isMatch = (slice, lane) => lane && matchesEventName(slice, lane, name, range.connection) &&
                Math.abs(slice.startTime - start) <= tolerance &&
                (range.point || Math.abs(slice.duration - duration) <= tolerance);
            function uniqueLocation(matches) {
                matches.sort((a, b) => Math.abs(a.slice.startTime - start) - Math.abs(b.slice.startTime - start));
                const [best, second] = matches;
                if (best && (!second || Math.abs(second.slice.startTime - start) > Math.abs(best.slice.startTime - start))) {
                    return location(best.lane, best.slice);
                }
            }

            if (/^hcom_/i.test(name) && lanes.exact.length > 1 && lanes.exact.every(lane => lane.metaType === 'HCCL')) {
                const body = await query('timeline', {
                    command: 'search/all/slices',
                    params: {
                        rankId: card.rankId, dbPath: card.dbPath,
                        searchContent: name, isMatchCase: true, isMatchExact: true,
                        pageSize: 64, current: 1, orderBy: 'timestamp', order: 'ascend',
                        metadataList: lanes.exact.map(lane => ({
                            processId: lane.processId, threadId: lane.threadId, metaType: lane.metaType,
                            lockStartTime: startTime, lockEndTime: endTime,
                        })),
                    },
                }, signal);
                const found = body.searchAllSlicesDetails ?? [];
                if (body.count <= found.length) {
                    const matching = found.flatMap(({ pid, tid, timestamp, ...event }) => {
                        const lane = lanes.exact.find(item => item.processId === pid && item.threadId === tid);
                        const slice = { ...event, startTime: timestamp };
                        return isMatch(slice, lane) ? [{ lane, slice }] : [];
                    });
                    if (matching.length) return uniqueLocation(matching);
                }
            }

            const exact = [];
            const groups = [...Map.groupBy(lanes.exact, lane => lane.metaType === 'HCCL' ? `HCCL:${lane.processId}` : lane).values()];
            for (let i = 0; i < groups.length; i += 3) {
                signal.throwIfAborted();
                // Query around the start only. Native slices keep their original duration.
                const batch = await Promise.allSettled(groups.slice(i, i + 3).map(async candidates => {
                    const [first] = candidates;
                    const byThread = new Map(candidates.map(lane => [lane.threadId, lane]));
                    const body = await query('timeline', {
                        command: 'unit/threadTraces',
                        params: {
                            cardId: card.rankId, dbPath: card.dbPath, processId: first.processId,
                            threadId: first.threadId, metaType: first.metaType,
                            ...(candidates.length > 1 ? { threadIdList: [...byThread.keys()] } : {}),
                            startTime, endTime,
                            timePerPx: 1,
                        },
                    }, signal);
                    if (body.error) throw new Error('原始事件索引暂不可用。');
                    return (body.data?.flat() ?? []).flatMap(slice => {
                        const lane = candidates.length === 1 ? first : byThread.get(slice.threadId);
                        return isMatch(slice, lane) ? [{ lane, slice }] : [];
                    });
                }));
                for (const result of batch) {
                    if (result.status === 'rejected') throw result.reason;
                    exact.push(...result.value);
                }
            }
            return uniqueLocation(exact);
        }
        return { context: lanes.context && location(lanes.context), match };
    }

    function showLocation(location, canCenter) {
        pendingRanks.clear();
        stopRankExpansion?.();
        preserveBottomPanel();
        stopCenteringLocation?.();
        send('locateUnit', location.target);
        stopCenteringLocation = centerLocatedOperator(frame, location.target, canCenter);
    }

    function dispose() {
        zoomObserver?.disconnect();
        stopDecoratingPanels?.();
        stopRankExpansion?.();
        stopCenteringLocation?.();
        releaseBottomPanelGuard();
        events?.close();
        frame.contentDocument?.removeEventListener('scroll', onFrameScroll, true);
        for (const type of interactionEvents) frame.contentDocument?.removeEventListener(type, onFrameInput, true);
        window.removeEventListener('message', onMessage);
        frame.remove();
    }
    return { ready, dispose, prepareLocation, showLocation, setTheme, activateTool, watchZoom, watchSwimlaneOutline, findByName };
}

function toggleNativeDetails(split) {
    const native = split.querySelector(':scope > [data-testid="drawer-btn"], :scope > .buttonShow [data-testid="drawer-btn"]');
    native?.dispatchEvent(new split.ownerDocument.defaultView.MouseEvent('click', { bubbles: true }));
}

function decorateNativePanels(doc, container, mountFooter) {
    const style = doc.createElement('style');
    style.textContent = `
        html:has(> body.theme_dark) { color-scheme: dark; }

        [data-kit-panels] {
          box-sizing: border-box;
          padding: 4px 16px 12px;
        }

        [data-kit-panels] > .topC,
        [data-kit-panels] > .bottomC > .dragContainer {
          box-sizing: border-box;
          overflow: hidden;
          border: 1px solid var(--kit-panel-border);
          border-radius: 8px;
          background: var(--kit-panel-background);
        }

        [data-kit-panels] > .topC { min-height: 0; padding: 0 !important; }
        /* The native renderer sets its own dark surfaces inside the bordered panels. */
        body.theme_dark [data-kit-panels] > .topC :is(
          #main-container, .timeStamp, #main-container > .gap, #main-container > .gap > .bottomC,
          .unit:not(.unit-selected) > .unit-info
        ),
        body.theme_dark [data-kit-panels] .bottomPanelContainer :is(
          .ant-tabs-content-holder, .ant-tabs-content, .ant-tabs-tabpane,
          .ant-tabs-tabpane > div, .ant-tabs-tabpane > div > div, .ant-tabs-tabpane .bottomC,
          .ant-card, .ant-card-head, .ant-card-head-wrapper, .ant-card-head-title, .ant-card-body
        ) {
          background-color: var(--kit-panel-background);
        }
        [data-kit-panels] > .bottomC {
          margin-top: 12px;
          max-height: min(52dvh, 332px);
        }
        [data-kit-panels] > .bottomC > .buttonShow,
        [data-kit-panels] > .bottomC > .splitLine[aria-disabled="true"] { display: none; }
        [data-kit-panels] > .bottomC > .splitLine {
          top: -12px;
          height: 12px;
          border: 0;
          background: transparent;
        }
        [data-kit-panels] .bottomPanelContainer > .ant-tabs > .ant-tabs-nav { padding: 0 8px 0 16px; }

        .kit-details-toggle {
          display: inline-grid;
          flex: 0 0 28px;
          place-items: center;
          align-self: center;
          width: 28px;
          height: 28px;
          padding: 0;
          border: 0;
          border-radius: 4px;
          background: transparent;
          color: var(--kit-panel-foreground);
          cursor: pointer;
        }
        .kit-details-toggle:hover { background: var(--kit-panel-hover); }
        .kit-details-toggle:focus-visible { outline: 2px solid var(--kit-panel-focus); outline-offset: -2px; }
        .kit-details-toggle svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
        .kit-details-toggle[aria-expanded="true"] .kit-expand-icon,
        .kit-details-toggle[aria-expanded="false"] .kit-collapse-icon { display: none; }
    `;
    doc.head.append(style);

    const colors = {
        '--kit-panel-border': '--divider-strong',
        '--kit-panel-background': '--surface-1',
        '--kit-panel-foreground': '--foreground-secondary',
        '--kit-panel-hover': '--brand-fill',
        '--kit-panel-focus': '--brand-blue',
    };
    const syncColors = () => {
        const computed = getComputedStyle(container);
        for (const [name, token] of Object.entries(colors)) {
            doc.documentElement.style.setProperty(name, computed.getPropertyValue(token));
        }
    };
    syncColors();
    const themeObserver = new MutationObserver(syncColors);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-ms-theme'] });

    let drawerObserver;
    let lifetime;
    const mounted = new MutationObserver(setup);
    mounted.observe(doc.body, { childList: true, subtree: true, attributeFilter: ['id'] });
    setup();
    function setup() {
        const details = doc.querySelector('.bottomC > .dragContainer > .bottomPanelContainer');
        const tabBar = details?.querySelector(':scope > .ant-tabs > .ant-tabs-nav');
        if (!tabBar) return;
        // Ant assigns tab and pane IDs after its first render.
        if (mountFooter && !details.querySelector('[id$="-panel-SliceDetail"]')) return;
        mounted.disconnect();
        lifetime = new AbortController();
        const { signal } = lifetime;
        const drawer = details.parentElement;
        const split = drawer.parentElement;
        split.parentElement.dataset.kitPanels = '';
        if (mountFooter) {
            mountFooter({ doc, drawer, details, tabBar, signal, toggle: () => toggleNativeDetails(split) });
            return;
        }
        details.id ||= 'kit-native-details';
        const button = doc.createElement('button');
        button.type = 'button';
        button.className = 'kit-details-toggle';
        button.setAttribute('aria-controls', details.id);
        button.innerHTML = '<svg class="kit-expand-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 10 5-5 5 5"/></svg>' +
            '<svg class="kit-collapse-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8"/></svg>';
        tabBar.append(button);

        const isCollapsed = () => drawer.getAttribute('aria-disabled') === 'true';
        const syncButton = () => {
            button.title = isCollapsed() ? '展开详情栏' : '收起详情栏';
            button.setAttribute('aria-label', button.title);
            button.setAttribute('aria-expanded', String(!isCollapsed()));
        };
        const toggle = () => toggleNativeDetails(split);
        const openOnTab = event => {
            const popup = tabBar.querySelector('.ant-tabs-nav-more')?.getAttribute('aria-controls');
            const tab = tabBar.contains(event.target) && event.target.closest('[role="tab"]');
            const overflowTab = popup && doc.getElementById(popup)?.contains(event.target) &&
                event.target.closest('[role="option"], [role="menuitem"]');
            if ((tab || overflowTab) && isCollapsed()) queueMicrotask(() => { if (isCollapsed()) toggle(); });
        };
        button.addEventListener('click', toggle, { signal });
        doc.addEventListener('click', openOnTab, { capture: true, signal });
        doc.addEventListener('keydown', event => {
            if (!event.repeat && (event.key === 'Enter' || event.key === ' ')) openOnTab(event);
        }, { capture: true, signal });
        drawerObserver = new MutationObserver(syncButton);
        drawerObserver.observe(drawer, { attributes: true, attributeFilter: ['aria-disabled'] });
        syncButton();
    }

    return () => {
        lifetime?.abort();
        drawerObserver?.disconnect();
        themeObserver.disconnect();
        mounted.disconnect();
    };
}

function centerLocatedOperator(frame, target, canCenter) {
    const doc = frame.contentDocument;
    const view = frame.contentWindow;
    if (!doc || !view) return;
    const laneClass = `${target.processId}_${target.threadId}`.replace(/\s+/g, '_');
    const expires = view.performance.now() + 1800;
    let previousChart;
    let scheduled = view.requestAnimationFrame(update);

    function update(now) {
        if (now >= expires || !canCenter()) return;
        scheduled = view.requestAnimationFrame(update);

        // The native locator opens parent lanes and scrolls to the selected row first.
        const scroller = doc.getElementById('unitWrapperScroller');
        const chart = scroller?.querySelector(`.chart-selected.${CSS.escape(laneClass)}`);
        if (!chart || previousChart !== chart) {
            previousChart = chart;
            return;
        }

        const bounds = (chart.querySelector('canvas.drawCanvas') ?? chart).getBoundingClientRect();
        if (!bounds.height) return;
        // Expanded native charts draw each stack depth into a 20px row.
        const rowHeight = 20;
        const sliceBottom = (target.depth + 1) * rowHeight;
        const offset = target.showSelectedData && Number.isInteger(target.depth) && sliceBottom <= bounds.height
            ? sliceBottom - rowHeight / 2 : bounds.height / 2;
        const viewportTop = scroller.getBoundingClientRect().top + scroller.clientTop;
        const centered = scroller.scrollTop + bounds.top + offset - viewportTop - scroller.clientHeight / 2;
        const scrollTop = Math.min(Math.max(centered, 0), scroller.scrollHeight - scroller.clientHeight);
        if (Math.abs(scroller.scrollTop - scrollTop) > 1) scroller.scrollTop = scrollTop;
    }

    return () => view.cancelAnimationFrame(scheduled);
}

function expandInitialRanks(frame, pending) {
    const doc = frame.contentDocument;
    const view = frame.contentWindow;
    if (!doc?.body || !view) return;
    let scheduled;

    function rankName(row) {
        return row?.querySelector('.insight-lane-info span')?.textContent.trim();
    }

    function stop() {
        observer.disconnect();
        view.cancelAnimationFrame(scheduled);
        doc.removeEventListener('pointerdown', preserveManualToggle, true);
    }

    function preserveManualToggle(event) {
        if (event.isTrusted && pending.delete(rankName(event.target.closest('.unit-info'))) && !pending.size) stop();
    }

    function expandVisibleRanks() {
        scheduled = undefined;
        // Work from the bottom so an expanded card cannot push the next card out of the virtualized viewport.
        for (const row of [...doc.querySelectorAll('.unit-info')].reverse()) {
            const rank = rankName(row);
            const arrow = row.querySelector('[data-testid="expand-btn"]');
            if (!pending.has(rank) || !arrow) continue;
            pending.delete(rank);
            if (arrow.classList.contains('insight-unit-fold')) {
                // Native Timeline toggles the lane from its mouseup handler after mousedown on the row.
                for (const type of ['mousedown', 'mouseup']) {
                    arrow.dispatchEvent(new view.MouseEvent(type, { bubbles: true, button: 0 }));
                }
                break;
            }
        }
        if (!pending.size) stop();
    }

    function schedule() {
        scheduled ??= view.requestAnimationFrame(expandVisibleRanks);
    }

    const observer = new view.MutationObserver(schedule);
    observer.observe(doc.body, { childList: true, subtree: true, attributeFilter: ['class'] });
    doc.addEventListener('pointerdown', preserveManualToggle, true);
    schedule();
    return stop;
}

const cannTracePrefixes = { acl: 'AscendCL', node: 'Node', runtime: 'Runtime' };

function matchesEventName(slice, lane, name, connection) {
    if (slice.name === name) return true;
    if (lane.metaType !== 'CANN_API') return false;
    const prefix = cannTracePrefixes[lane.threadName];
    if (!prefix || `${prefix}@${slice.name}` !== name) return false;
    // The native DB uses the CANN connection ID as the slice ID.
    return connection == null || String(slice.id) === String(connection);
}

function findCard(cards, trace) {
    const normalize = path => path.replaceAll('\\', '/').replace(/\/$/, '').toLowerCase();
    const source = normalize(trace.source);
    const folder = source.includes('/') ? source.slice(0, source.lastIndexOf('/')) : '';
    const candidates = cards.filter(card => card.result && card.dataPathList?.some(path => {
        const native = normalize(path);
        return native === source || native.endsWith(`/${source}`) || Boolean(folder && native.endsWith(`/${folder}`));
    }));
    return candidates.length === 1 ? candidates[0] : undefined;
}

function matchingLanes(root, range) {
    const all = [];
    function collect(unit, ancestors = []) {
        const names = [...ancestors, unit.metadata?.processName].filter(Boolean);
        if (unit.type === 'thread') all.push({ ...unit.metadata, ancestors });
        for (const child of unit.children ?? []) collect(child, names);
    }
    collect(root);
    const text = all.filter(lane => lane.processId === String(range.pid) && lane.threadId === String(range.tid));
    const named = all.filter(lane => lane.metaType === 'OVERLAP_ANALYSIS' && lane.threadName.trim() === range.event);
    if (text.length || named.length) {
        const exact = [...text, ...named];
        return { exact, context: exact[0] };
    }
    if (range.track.endsWith(':comm')) {
        const exact = all.filter(lane => lane.metaType === 'HCCL' ||
            (lane.metaType === 'TEXT' && lane.ancestors.some(name => /^Communication(?: |$)/.test(name))));
        const context = all.find(lane => lane.threadName.trim() === 'Communication' &&
            (lane.metaType === 'OVERLAP_ANALYSIS' || lane.ancestors.some(name => name.startsWith('Overlap Analysis'))));
        return { exact, context: context ?? (exact.length === 1 ? exact[0] : undefined) };
    }
    if (range.track.endsWith(':device')) {
        const exact = all.filter(lane => lane.processId === 'Ascend Hardware' && lane.threadId === String(range.tid));
        return { exact, context: exact[0] };
    }
    const exact = all.filter(lane => lane.metaType === 'CANN_API' && lane.ancestors.includes(`Thread ${range.tid}`));
    const prefix = range.event.split('@')[0];
    const matchingApi = exact.filter(lane => cannTracePrefixes[lane.threadName] === prefix);
    return {
        exact: matchingApi.length ? matchingApi : exact,
        context: matchingApi[0] ?? exact.find(lane => lane.threadName === 'runtime') ?? exact[0],
    };
}
