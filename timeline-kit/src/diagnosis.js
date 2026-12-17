const $ = id => document.getElementById(id);
const plots = new Map();
const relations = new Map();
const issuesByMark = new WeakMap();
let capture;
let rankActivity;
let activityView;
let filter = '';
let selected;
let selectedEvidence = 0;
let nearbyIssues = [];
let selectedMarker;
let onPrepareLocation;
let onOpenOriginal;
let initializing;

function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function button(className, text) {
    const node = element('button', className, text);
    node.type = 'button';
    return node;
}

const displayTime = us => `${(us / 1000).toFixed(3)} ms`;
const rangeText = (start, end) => start === end ? displayTime(start) : `${displayTime(start)} – ${displayTime(end)}`;
const traceFor = id => capture.traces.find(trace => trace.id === id.split(':')[0]);
const showsFinding = hit => filter !== null && (!filter || hit.rule === filter);

function summarizeRankActivity(data) {
    if (data.span <= 0 || (!data.alignedClocks && data.traces.length > 1)) return;
    const compute = data.tracks.filter(track => track.kind === 'compute' && track.count > 0);
    if (!compute.length) return;
    const values = new Float64Array(400);
    const bucketUs = data.span / values.length;
    for (const { intervals } of compute) {
        for (const [start, end] of intervals) {
            const first = Math.max(0, Math.floor(start / bucketUs));
            const last = Math.min(values.length - 1, Math.ceil(end / bucketUs) - 1);
            for (let i = first; i <= last; i++) {
                const overlap = Math.min(end, (i + 1) * bucketUs) - Math.max(start, i * bucketUs);
                values[i] += Math.max(0, overlap) / bucketUs;
            }
        }
    }
    return { values, bucketUs, rankCount: compute.length };
}

function paintRankActivity() {
    const { plot, canvas } = activityView;
    const { values, rankCount } = rankActivity;
    const { width, height } = plot.getBoundingClientRect();
    if (!width || !height) return;
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    const style = getComputedStyle(canvas);
    const baseline = height - 1;
    ctx.strokeStyle = style.getPropertyValue('--divider-weak').trim();
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
        const x = width * i / 4;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, baseline);
    }
    ctx.moveTo(0, baseline);
    ctx.lineTo(width, baseline);
    ctx.stroke();

    const steps = new Path2D();
    const bucketWidth = width / values.length;
    steps.moveTo(0, baseline - Math.min(1, values[0] / rankCount) * (baseline - 2));
    for (const [index, count] of values.entries()) {
        const y = baseline - Math.min(1, count / rankCount) * (baseline - 2);
        steps.lineTo(index * bucketWidth, y);
        steps.lineTo((index + 1) * bucketWidth, y);
    }
    ctx.strokeStyle = style.getPropertyValue('--foreground-secondary').trim();
    ctx.stroke(steps);
    steps.lineTo(width, baseline);
    steps.lineTo(0, baseline);
    steps.closePath();
    ctx.fillStyle = ctx.strokeStyle;
    ctx.globalAlpha = 0.2;
    ctx.fill(steps);
}

function drawRankActivity(chart) {
    if (!rankActivity) return;
    const { values, bucketUs, rankCount } = rankActivity;
    const row = element('div', 'track rank-activity');
    const name = element('div', 'track-name', '计算活跃 Rank');
    name.append(element('span', 'rank-activity-scale', `0–${rankCount} Rank`));
    name.title = `按时间窗取有计算任务的平均 Rank 数，覆盖 ${rankCount} 张有计算数据的卡`;
    const plot = element('div', 'rank-activity-plot');
    plot.tabIndex = 0;
    plot.setAttribute('role', 'slider');
    plot.setAttribute('aria-label', '计算活跃 Rank 时间采样');
    plot.setAttribute('aria-valuemin', '1');
    plot.setAttribute('aria-valuemax', String(values.length));
    const canvas = element('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const readout = element('span', 'rank-activity-readout');
    readout.hidden = true;
    readout.setAttribute('aria-hidden', 'true');
    plot.append(canvas, readout);
    row.append(name, plot);
    chart.append(row);
    activityView = { plot, canvas };
    resize.observe(plot);

    let index = 0;
    const inspect = (next, visible = true) => {
        index = Math.min(values.length - 1, Math.max(0, next));
        const text = `${rangeText(index * bucketUs, (index + 1) * bucketUs)} · ${values[index].toFixed(2)} / ${rankCount} Rank`;
        plot.setAttribute('aria-valuenow', String(index + 1));
        plot.setAttribute('aria-valuetext', text);
        plot.style.setProperty('--activity-cursor', `${100 * (index + 0.5) / values.length}%`);
        plot.classList.toggle('is-inspected', visible);
        readout.hidden = !visible;
        readout.textContent = text;
    };
    inspect(0, false);
    plot.addEventListener('pointermove', event => {
        const box = plot.getBoundingClientRect();
        inspect(Math.floor((event.clientX - box.left) / box.width * values.length));
    });
    plot.addEventListener('pointerleave', () => inspect(index, plot.matches(':focus-visible')));
    plot.addEventListener('focus', () => inspect(index));
    plot.addEventListener('blur', () => inspect(index, plot.matches(':hover')));
    plot.addEventListener('keydown', event => {
        const next = {
            ArrowLeft: index - 1, ArrowDown: index - 1, ArrowRight: index + 1, ArrowUp: index + 1,
            Home: 0, End: values.length - 1,
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        inspect(next);
    });
}

function paint(plot) {
    const { canvas, track, start, end, compact, showActivity } = plots.get(plot);
    const { width, height } = plot.getBoundingClientRect();
    if (!width || !height) return;
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    const style = getComputedStyle(canvas);
    ctx.strokeStyle = style.getPropertyValue('--divider-weak').trim();
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
        const x = width * i / 4;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
    }
    ctx.stroke();
    if (!showActivity) return;
    ctx.fillStyle = style.getPropertyValue('--foreground-secondary').trim();
    const opacity = track.kind === 'host' ? 0.26 : 0.46;
    const bins = new Float32Array(Math.ceil(width));
    const toX = time => width * (time - start) / (end - start);
    let low = 0;
    let high = track.intervals.length;
    while (low < high) {
        const middle = (low + high) >>> 1;
        if (track.intervals[middle][1] <= start) low = middle + 1;
        else high = middle;
    }
    for (let i = low; i < track.intervals.length; i++) {
        const [left, right] = track.intervals[i];
        if (left >= end) break;
        const a = Math.max(0, toX(left));
        const b = Math.min(width, toX(right));
        for (let x = Math.floor(a); x < Math.ceil(b); x++) bins[x] += Math.min(b, x + 1) - Math.max(a, x);
    }
    for (let x = 0; x < bins.length; x++) {
        if (bins[x] <= 0) continue;
        const bar = compact ? 3 : 6;
        ctx.globalAlpha = opacity * (0.35 + 0.65 * Math.min(1, bins[x]));
        ctx.fillRect(x, (height - bar) / 2, 1, bar);
    }
}

function preferredHit(hits) {
    return hits.includes(selected) ? selected : hits[0];
}

function showGroup(hits, track, control) {
    nearbyIssues = hits;
    const hit = preferredHit(hits);
    selectHit(hit, hit.ranges.findIndex(range => range.track === track.id), control);
}

function previewIssue(chart) {
    const active = chart.querySelector('.highlight:hover') ?? chart.querySelector('.highlight:focus-visible');
    const focused = issuesByMark.get(active);
    for (const item of chart.querySelectorAll('.highlight')) {
        const matches = focused && issuesByMark.get(item)?.some(issue => focused.includes(issue));
        item.classList.toggle('is-preview', Boolean(matches));
    }
    const hit = focused && preferredHit(focused);
    updateRelation(chart, hit?.rule === 'arrival' ? hit : undefined);
}

function paintMarks(plot) {
    const { layer, marks, track, compact } = plots.get(plot);
    const width = plot.clientWidth;
    if (!width || !compact || layer.dataset.width === String(width)) return;
    layer.dataset.width = width;
    layer.replaceChildren();
    const entries = marks.map(mark => {
        const markWidth = mark.range.point ? 8 : Math.max(6, (mark.right - mark.left) * width / 100);
        const left = Math.min(mark.left * width / 100, Math.max(0, width - markWidth));
        return { ...mark, x1: left, x2: Math.min(width, left + markWidth) };
    }).sort((a, b) => a.x1 - b.x1);
    const groups = [];
    for (const entry of entries) {
        const last = groups.at(-1);
        if (last && last.end > entry.x1) {
            last.end = Math.max(last.end, entry.x2);
            last.items.push(entry);
        } else {
            groups.push({ start: entry.x1, end: entry.x2, items: [entry] });
        }
    }
    for (const [index, group] of groups.entries()) {
        const [first] = group.items;
        const only = group.items.length === 1;
        const mark = only ? makeMark(first, track, false) : button('highlight is-group');
        if (!only) {
            const hits = [...new Set(group.items.map(item => item.finding))];
            const count = hits.length;
            mark.dataset.rule = first.finding.rule;
            mark.dataset.marker = `${track.id}-${first.finding.rule}-${index}`;
            mark.classList.toggle('is-selected', hits.includes(selected));
            mark.title = `${traceFor(track.id).label} · ${first.finding.title} · ${count} 项 · 查看问题`;
            mark.setAttribute('aria-label', mark.title);
            if (count > 1 && group.end - group.start >= 20) mark.textContent = count;
            mark.addEventListener('click', () => showGroup(hits, track, mark));
            issuesByMark.set(mark, hits);
        }
        mark.style.left = `${group.start}px`;
        mark.style.width = `${group.end - group.start}px`;
        layer.append(mark);
    }
}

function relationFor(hit) {
    if (hit?.rule === 'arrival') {
        const from = hit.ranges.find(range => range.event === 'Notify_Wait');
        const to = hit.ranges.find(range => range.point);
        if (from && to) return { from, to, start: Math.min(from.end, to.start) };
    }
    if (hit?.rule === 'dispatch') {
        const [, from, to] = hit.ranges;
        if (from?.connection != null && from.connection === to?.connection) {
            return { from, to, start: Math.min(from.end, to.start) };
        }
    }
}

function updateRelation(chart, preview) {
    const layer = relations.get(chart);
    if (!layer) return;
    const hit = preview ?? (selected && showsFinding(selected) ? selected : undefined);
    if (hit === layer.hit) return;
    layer.hit = hit;
    const relation = relationFor(hit);
    const from = relation && layer.lookup(relation.from.track, hit.rule);
    const to = relation && layer.lookup(relation.to.track, hit.rule);
    if (!from || !to) {
        layer.canvas?.remove();
        layer.canvas = undefined;
        return;
    }
    if (!layer.canvas) {
        layer.canvas = element('canvas', 'chart-relation');
        layer.canvas.setAttribute('aria-hidden', 'true');
        chart.append(layer.canvas);
    }
    layer.canvas.dataset.rule = hit.rule;
    Object.assign(layer, {
        from, to, x1: layer.percent(relation.start), x2: layer.percent(relation.to.start),
    });
    paintRelation(chart);
}

function paintRelation(chart) {
    const { canvas, from, to, x1, x2 } = relations.get(chart);
    if (!canvas) return;
    const area = chart.getBoundingClientRect();
    if (!area.width || !area.height) return;
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(area.width * scale);
    canvas.height = Math.round(area.height * scale);
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    const point = (plot, percent) => {
        const box = plot.getBoundingClientRect();
        return [box.left - area.left + box.width * percent / 100, box.top - area.top + box.height / 2];
    };
    const [startX, startY] = point(from, x1);
    const [endX, endY] = point(to, x2);
    ctx.strokeStyle = getComputedStyle(canvas).getPropertyValue('--mark').trim();
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    const midY = (startY + endY) / 2;
    ctx.bezierCurveTo(startX, midY, endX, midY, endX, endY);
    ctx.stroke();
}

const resize = new ResizeObserver(entries => {
    for (const { target } of entries) {
        if (plots.has(target)) {
            paint(target);
            paintMarks(target);
        }
        if (relations.has(target)) paintRelation(target);
        if (activityView?.plot === target) paintRankActivity();
    }
});

function clearChart(chart) {
    if (activityView && chart.contains(activityView.plot)) {
        resize.unobserve(activityView.plot);
        activityView = undefined;
    }
    for (const plot of chart.querySelectorAll('.track-plot')) {
        resize.unobserve(plot);
        plots.delete(plot);
    }
    resize.unobserve(chart);
    relations.delete(chart);
    chart.replaceChildren();
}

function makeMark({ finding, range, index }, track, local) {
    const mark = button('highlight');
    mark.dataset.rule = finding.rule;
    mark.dataset.marker = `${finding.id}-${index}`;
    mark.classList.toggle('is-point', Boolean(range.point));
    mark.classList.toggle('is-selected', selected?.id === finding.id);
    mark.classList.toggle('has-wait-end', finding.rule === 'arrival' && range.event === 'Notify_Wait');
    mark.setAttribute('aria-label', `${local ? '选中证据' : '查看问题详情'}：${finding.title}，${traceFor(track.id).label}，${rangeText(range.start, range.end)}`);
    mark.setAttribute('aria-pressed', String(local ? index === selectedEvidence : selected === finding));
    mark.title = `${finding.title} · ${finding.metric} · ${range.event}`;
    issuesByMark.set(mark, [finding]);
    mark.addEventListener('click', () => {
        if (local) selectEvidence(index);
        else {
            nearbyIssues = [];
            selectHit(finding, index, mark);
        }
    });
    return mark;
}

function drawChart(chart, start, end, tracks, findings, local = false) {
    clearChart(chart);
    const axis = element('div', 'axis');
    const ticks = element('div', 'axis-grid');
    for (let t = 0; t <= 4; t++) {
        const tick = element('span', 'axis-time', displayTime(start + (end - start) * t / 4));
        tick.style.setProperty('--tick', `${25 * t}%`);
        ticks.append(tick);
    }
    axis.append(element('div', 'track-name', '采集相对时间'), ticks);
    chart.append(axis);
    if (!local) drawRankActivity(chart);
    const percent = time => Math.min(100, Math.max(0, 100 * (time - start) / (end - start)));
    const marksByTrack = new Map(tracks.map(track => [track.id, []]));
    for (const finding of findings) {
        for (const [index, range] of finding.ranges.entries()) {
            if (range.end < start || range.start > end) continue;
            marksByTrack.get(range.track)?.push({ finding, index, range, left: percent(range.start), right: percent(range.end) });
        }
    }
    const trackPlots = new Map();
    const plotKey = (trackId, rule = '') => `${trackId}/${rule}`;
    const rows = tracks.flatMap(track => {
        const marks = marksByTrack.get(track.id);
        const byRule = Map.groupBy(marks, mark => mark.finding.rule);
        if (local || byRule.size < 2) return [{ track, marks, name: track.name, showActivity: true }];
        return Object.entries(capture.rules).filter(([rule]) => byRule.has(rule))
            .map(([rule, title], index) => ({
                track, rule, name: `${track.name}-${title}`, marks: byRule.get(rule), showActivity: index === 0,
            }));
    });
    let labelled = false;
    let group;
    for (const { track, rule, name, marks, showActivity } of rows) {
        if (group !== track.group) {
            group = track.group;
            const trace = traceFor(group);
            const heading = element('h3', 'group-heading', trace.label);
            if (trace.format) heading.append(element('span', 'group-format', trace.format));
            chart.append(heading);
        }
        const row = element('div', 'track');
        const plot = element('div', 'track-plot');
        const canvas = element('canvas');
        canvas.setAttribute('aria-hidden', 'true');
        const layer = element('div', 'mark-layer');
        plot.append(canvas, layer);
        if (local) {
            for (const entry of marks) {
                const { finding, range, left, right } = entry;
                const mark = makeMark(entry, track, local);
                mark.style.left = range.point
                    ? `clamp(0px, calc(${left}% - 4.5px), calc(100% - 9px))`
                    : `min(${left}%, calc(100% - 10px))`;
                if (!range.point) mark.style.width = `max(6px, ${right - left}%)`;
                layer.append(mark);
                if (!range.point && !labelled) {
                    labelled = true;
                    const label = element('span', 'mark-label', finding.title);
                    label.dataset.rule = finding.rule;
                    label.style.left = `min(calc(${left}% + 4px), calc(100% - 120px))`;
                    layer.append(label);
                }
            }
        }
        const label = element('div', 'track-name', name);
        label.title = name;
        row.append(label, plot);
        chart.append(row);
        const visibleMarks = local ? marks : marks.filter(mark => showsFinding(mark.finding));
        plots.set(plot, { canvas, layer, track, start, end, marks: visibleMarks, compact: !local, showActivity });
        trackPlots.set(plotKey(track.id, rule), plot);
        resize.observe(plot);
    }
    for (const plot of trackPlots.values()) paintMarks(plot);
    const lookup = (trackId, rule) => trackPlots.get(plotKey(trackId, rule)) ?? trackPlots.get(plotKey(trackId));
    relations.set(chart, { lookup, percent });
    if (local && findings.length) {
        const guide = element('div', 'evidence-guide');
        guide.dataset.rule = selected.rule;
        guide.setAttribute('aria-hidden', 'true');
        chart.append(guide);
        positionEvidenceGuide(chart);
    }
    updateRelation(chart);
    resize.observe(chart);
}

function drawFilters() {
    const controls = $('filters');
    for (const [rule, title] of [['', '全部'], [null, '关闭标注'], ...Object.entries(capture.rules)]) {
        const count = rule === null ? 0 : capture.findings.filter(hit => !rule || hit.rule === rule).length;
        if (rule && !count) continue;
        const control = button('msds-button');
        const icon = element('span', rule === null ? 'rule-off' : rule ? 'rule-dot' : 'rule-all');
        icon.setAttribute('aria-hidden', 'true');
        control.append(icon, title);
        if (rule) control.dataset.rule = rule;
        if (rule !== null) control.append(element('span', 'filter-count', count));
        control.setAttribute('aria-pressed', String(filter === rule));
        control.addEventListener('click', () => {
            filter = rule;
            if (selected && rule && selected.rule !== rule) {
                selected = null;
                nearbyIssues = [];
                selectedMarker = undefined;
            }
            for (const option of controls.children) {
                option.setAttribute('aria-pressed', String(option === control));
            }
            render();
        });
        controls.append(control);
    }
}

function selectHit(hit, index = 0, source) {
    selected = hit;
    selectedEvidence = Math.max(0, index);
    if (source) selectedMarker = source.dataset.marker;
    render();
    $('inspector-scroll').scrollTop = 0;
    $('detail-title').focus({ preventScroll: true });
}

function selectEvidence(index) {
    selectedEvidence = index;
    $('events').querySelectorAll('input').forEach(input => { input.checked = Number(input.value) === index; });
    const chart = $('detail-chart');
    chart.querySelectorAll('[data-marker]').forEach(mark => {
        mark.setAttribute('aria-pressed', String(mark.dataset.marker === `${selected.id}-${index}`));
    });
    positionEvidenceGuide(chart);
    prepareSelectedEvent();
}

function prepareSelectedEvent() {
    const range = selected?.ranges[selectedEvidence];
    onPrepareLocation(range && traceFor(range.track), range);
}

function positionEvidenceGuide(chart) {
    const guide = chart.querySelector('.evidence-guide');
    const layer = relations.get(chart);
    if (!guide || !layer) return;
    guide.style.setProperty('--evidence-position', `${layer.percent(selected.ranges[selectedEvidence].start)}%`);
}

function drawDetail(hit) {
    const detail = $('detail');
    const events = $('events');
    const issueIndex = nearbyIssues.indexOf(hit);
    detail.replaceChildren();
    events.replaceChildren();
    $('inspector').hidden = !hit;
    $('open-original').hidden = !hit;
    $('issue-navigation').hidden = nearbyIssues.length < 2;
    $('issue-number').textContent = `${issueIndex + 1} / ${nearbyIssues.length}`;
    $('previous-issue').disabled = issueIndex < 1;
    $('next-issue').disabled = issueIndex >= nearbyIssues.length - 1;
    prepareSelectedEvent();
    if (!hit) {
        $('focus-range').textContent = '';
        clearChart($('detail-chart'));
        return;
    }
    const from = Math.min(...hit.ranges.map(r => r.start));
    const to = Math.max(...hit.ranges.map(r => r.end));
    const margin = Math.max(80, (to - from) * 0.15);
    const start = Math.max(0, from - margin);
    const end = Math.min(capture.span, to + margin);
    $('focus-range').textContent = rangeText(start, end);
    const title = element('div', 'selection-title');
    title.dataset.rule = hit.rule;
    title.append(element('strong', '', hit.title), element('span', 'metric', hit.metric));
    detail.append(title, element('p', 'selection-summary', hit.summary), element('p', 'metadata', hit.evidence));
    const trackIds = new Set(hit.ranges.map(range => range.track));
    const groups = new Set(hit.ranges.map(range => traceFor(range.track).id));
    const context = capture.tracks.filter(track => trackIds.has(track.id) ||
        (groups.has(track.group) && (track.kind === 'compute' || (hit.rule === 'dispatch' && track.kind === 'host')) && track.count));
    drawChart($('detail-chart'), start, end, context, filter === null ? [] : [hit], true);
    for (const [index, range] of hit.ranges.entries()) {
        const item = element('li');
        const label = element('label', 'evidence-option');
        const input = element('input');
        input.type = 'radio';
        input.name = 'original-event';
        input.value = String(index);
        input.checked = index === selectedEvidence;
        input.addEventListener('change', () => selectEvidence(index));
        const trace = traceFor(range.track);
        const detail = range.pid === undefined ? '' : ` · PID ${range.pid} / TID ${range.tid}`;
        const connection = range.connection === undefined ? '' : ` · connection_id ${range.connection}`;
        const description = element('span', 'evidence-description');
        description.append(element('code', '', range.event),
            element('small', '', `${trace.label} · ${rangeText(range.start, range.end)}${detail}${connection}`));
        label.append(input, description);
        item.append(label);
        events.append(item);
    }
}

function render() {
    const overview = $('overview').parentElement;
    const inspector = $('inspector-scroll');
    const overviewTop = overview.scrollTop;
    const inspectorTop = inspector.scrollTop;
    drawChart($('overview-chart'), 0, capture.span, capture.tracks, capture.findings);
    drawDetail(selected);
    overview.scrollTop = overviewTop;
    inspector.scrollTop = inspectorTop;
}

for (const id of ['overview-chart', 'detail-chart']) {
    const chart = $(id);
    for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout']) {
        chart.addEventListener(type, event => {
            if (event.target.closest('.highlight')) requestAnimationFrame(() => previewIssue(chart));
        });
    }
}

$('reset').addEventListener('click', () => {
    selected = null;
    nearbyIssues = [];
    render();
    const marker = selectedMarker && $('overview-chart').querySelector(`[data-marker="${selectedMarker}"]`);
    (marker || $('filters').querySelector('[aria-pressed="true"]'))?.focus({ preventScroll: true });
    selectedMarker = undefined;
});

for (const [id, offset] of [['previous-issue', -1], ['next-issue', 1]]) {
    $(id).addEventListener('click', () => {
        const next = nearbyIssues[nearbyIssues.indexOf(selected) + offset];
        if (next) selectHit(next);
    });
}

$('open-original').addEventListener('click', () => {
    const range = selected.ranges[selectedEvidence];
    const link = `#${new URLSearchParams({ diagnosis: selected.id, range: String(selectedEvidence) })}`;
    onOpenOriginal(traceFor(range.track), range, link);
});

$('theme').addEventListener('change', event => {
    const theme = event.currentTarget.value;
    $('diagnosis-panel').dataset.msTheme = theme;
    if (document.body.dataset.view === 'diagnosis') document.documentElement.dataset.msTheme = theme;
    for (const plot of plots.keys()) paint(plot);
    for (const chart of relations.keys()) paintRelation(chart);
    if (activityView) paintRankActivity();
});

export function initializeDiagnosis({ loadCapture, prepareLocation, openOriginal }) {
    onPrepareLocation = prepareLocation;
    onOpenOriginal = openOriginal;
    return () => {
        initializing ??= loadCapture().then(data => {
            capture = data;
            rankActivity = summarizeRankActivity(capture);
            for (const note of capture.notes ?? []) $('notes').append(element('li', '', note));
            $('notes').hidden = !$('notes').children.length;
            $('range-label').textContent = rangeText(0, capture.span);
            $('range-label').title = capture.alignedClocks ? '共用已对齐时钟' : '各 Trace 独立时间原点';
            $('diagnosis-content').hidden = false;
            $('no-findings').hidden = capture.findings.length > 0;
            drawFilters();
            render();
            $('diagnosis-status').hidden = true;
        }).catch(error => {
            $('diagnosis-status').textContent = error.message;
            initializing = undefined;
        });
        return initializing;
    };
}
