function element(tag, className, text = '') {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
}

const timeText = us => `${(us / 1000).toFixed(3)} ms`;

export function mountStaticTimeline(container, { capture, events }, { onScroll, onInteract }) {
    const viewport = element('div', 'static-timeline msds-scrollbar');
    viewport.tabIndex = 0;
    viewport.setAttribute('role', 'region');
    viewport.setAttribute('aria-label', '原始事件时间线');

    const chart = element('div', 'static-chart');
    const axis = element('div', 'static-row static-axis');
    const ticks = element('div', 'static-ticks');
    for (let tick = 0; tick <= 4; tick++) {
        ticks.append(element('span', '', timeText(capture.span * tick / 4)));
    }
    axis.append(element('span', '', '采集相对时间'), ticks);
    chart.append(axis);

    const detail = element('p', 'static-event-detail metadata');
    detail.setAttribute('role', 'status');
    detail.hidden = true;
    const controls = new Map();
    let selected;

    function showLocation(event, reveal = true) {
        selected?.setAttribute('aria-pressed', 'false');
        selected = controls.get(event);
        selected.setAttribute('aria-pressed', 'true');
        const trace = capture.traces.find(trace => trace.id === event.track.split(':')[0]);
        detail.textContent = `${trace.label} · ${event.event} · ${timeText(event.start)} – ${timeText(event.end)}`;
        detail.hidden = false;
        if (reveal) selected.scrollIntoView({ block: 'nearest', inline: 'center' });
    }

    for (const trace of capture.traces) {
        chart.append(element('h2', 'static-group', trace.label));
        for (const track of capture.tracks.filter(track => track.group === trace.id)) {
            const lanes = Map.groupBy(events.filter(event => event.track === track.id), event => event.lane ?? track.name);
            for (const [lane, entries] of lanes) {
                const row = element('div', 'static-row');
                const bars = element('div', 'static-bars');
                for (const event of entries) {
                    const bar = element('button', 'static-event', event.event);
                    bar.type = 'button';
                    bar.dataset.kind = track.kind;
                    bar.style.insetInlineStart = `${event.start / capture.span * 100}%`;
                    bar.style.inlineSize = `${(event.end - event.start) / capture.span * 100}%`;
                    bar.title = `${event.event} · ${timeText(event.start)} – ${timeText(event.end)}`;
                    bar.setAttribute('aria-label', `${trace.label} · ${bar.title}`);
                    bar.setAttribute('aria-pressed', 'false');
                    bar.addEventListener('click', () => showLocation(event, false));
                    controls.set(event, bar);
                    bars.append(bar);
                }
                row.append(element('span', '', lane), bars);
                chart.append(row);
            }
        }
    }

    viewport.append(chart);
    container.append(viewport, detail);
    viewport.addEventListener('scroll', () => onScroll(viewport.scrollTop > 0), { passive: true });
    for (const type of ['pointerdown', 'keydown', 'wheel']) {
        viewport.addEventListener(type, onInteract, { passive: true });
    }

    return {
        prepareLocation(_trace, range) {
            const event = events.find(event => event.track === range.track && event.event === range.event &&
                event.start === range.start && event.end === range.end);
            if (!event) throw new Error('找不到对应的合成采集事件。');
            return { context: event, match: () => event };
        },
        showLocation,
    };
}
