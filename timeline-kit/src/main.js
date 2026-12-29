import { mountTimeline } from './render.js';
import { initializeDiagnosis, repaintDiagnosisTheme } from './diagnosis.js';

const status = document.querySelector('#status');
const locationStatus = document.querySelector('#location-status');
const startReview = document.querySelector('#start-review');
const startReviewLabel = document.querySelector('#start-review-label');
const themeSwitch = document.querySelector('#theme-switch');
const themeOptions = [...themeSwitch.querySelectorAll('input')];
const timelineScan = document.querySelector('#timeline-scan');
const workbenchBar = document.querySelector('.workbench-bar');
const diagnosisScrollers = [...document.querySelectorAll('.overview-scroll, .inspector-scroll')];
const captureSwitch = document.querySelector('#capture-switch');
const viewSwitch = document.querySelector('#view-switch');
const viewOptions = [...viewSwitch.querySelectorAll('input')];
const panels = viewOptions.map(option => document.getElementById(option.getAttribute('aria-controls')));
const viewToolbars = [...document.querySelector('.workbench-toolbar-controls').children];
const locationCache = new WeakMap();
const params = new URLSearchParams(location.search);
const embedded = params.get('embed') === '1';
const themeStorageKey = 'timeline-kit-theme';
let currentView = 0;
let visitedDiagnosis = false;
let diagnosisFocus;
let locationRequest = 0;
let captureRequest;
let nativeTimeline;
let staticPreview;
let nativeScrolled = false;
let nativeInteraction = 0;
let scanTimer;
let stopWatchingSwimlane;
let prefetchTimer;
let activeLocation;
const startInstructions = '请先在 timeline-kit 目录运行 node server.js --run "<采集目录或 Trace 文件>"。看到 Timeline 地址后，再刷新这个页面或直接打开终端输出的地址。';
const workloadLabels = new Map([['training', '训练'], ['inference', '推理']]);

function setTheme(theme) {
    const option = themeOptions.find(input => input.value === theme);
    if (!option || theme === document.documentElement.dataset.msTheme) return;
    option.checked = true;
    document.documentElement.dataset.msTheme = theme;
    repaintDiagnosisTheme();
    nativeTimeline?.then(timeline => timeline.setTheme(theme === 'chase'), () => {});
}

if (embedded) {
    document.body.dataset.embedded = '';
    document.querySelector('.workbench-identity').hidden = true;
    setTheme(params.get('theme'));
    window.addEventListener('message', event => {
        if (event.source !== window.parent) return;
        const localFileHost = params.get('fileHost') === '1' && location.hostname === '127.0.0.1' && event.origin === 'null';
        if (event.origin !== location.origin && !localFileHost) return;
        if (event.data?.type === 'msi-timeline-kit-theme') setTheme(event.data.theme);
    });
    window.parent.postMessage({ type: 'msi-timeline-kit-ready' }, '*');
} else {
    try { setTheme(localStorage.getItem(themeStorageKey)); } catch { /* Storage can be disabled in the browser. */ }
    themeSwitch.addEventListener('change', event => {
        setTheme(event.target.value);
        try { localStorage.setItem(themeStorageKey, event.target.value); } catch { /* Keep the current selection in this page. */ }
    });
    window.addEventListener('storage', event => {
        if (event.key === themeStorageKey) setTheme(event.newValue ?? 'calc');
    });
}

function bindTimelineToolbar(timeline) {
    const toolbar = document.querySelector('.timeline-toolbar-row .msi-toolbar');
    const view = toolbar.querySelector('.msi-tb-btn');
    view.setAttribute('aria-label', 'Timeline View');
    view.title = 'Timeline View';
    const menu = document.querySelector('#timeline-view-menu');
    view.setAttribute('popovertarget', menu.id);
    view.style.anchorName = '--timeline-view';
    menu.addEventListener('click', event => {
        const action = event.target.closest('[data-timeline-tool]');
        if (!action) return;
        menu.hidePopover();
        timeline.activateTool(action.dataset.timelineTool);
    });
    const zoomValue = toolbar.querySelector('#msiZoomVal');
    const zoomOut = toolbar.querySelector('#msiZoomOut');
    const zoomIn = toolbar.querySelector('#msiZoomIn');
    zoomValue.textContent = '';
    zoomOut.disabled = zoomIn.disabled = true;
    timeline.watchZoom(value => {
        zoomValue.textContent = value;
        zoomOut.disabled = zoomIn.disabled = !value;
    });
    // The native IDs describe the duration change, so zooming in shortens the window.
    zoomOut.addEventListener('click', () => timeline.activateTool('tool-zoom-in'));
    zoomIn.addEventListener('click', () => timeline.activateTool('tool-zoom-out'));
    const search = toolbar.querySelector('input[type="search"]');
    search.addEventListener('input', () => search.setCustomValidity(''));
    search.addEventListener('keydown', async event => {
        if (event.key !== 'Enter' || event.isComposing) return;
        event.preventDefault();
        if (!await timeline.findByName(search.value.trim())) {
            search.setCustomValidity('搜索未就绪，请重试');
            search.reportValidity();
        }
    });
}

function showError(error) {
    status.textContent = `Timeline 加载失败。\n${error.message}`;
    status.hidden = false;
}

async function resolveKitUrl() {
    if (location.protocol === 'file:') throw new Error(startInstructions);
    if (!['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)) return;
    const response = await fetch('./timeline.local.json', { cache: 'no-store' });
    if (response.status === 404) return;
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
        throw new Error(startInstructions);
    }
    const { url } = await response.json();
    const target = URL.canParse(url) ? new URL(url) : undefined;
    if (target?.protocol !== 'http:' || target.hostname !== '127.0.0.1' || !target.port || target.href !== `${target.origin}/`) {
        throw new Error(startInstructions);
    }
    return target;
}

function loadCapture() {
    captureRequest ??= fetch(staticPreview ? './sample/capture.json' : './api/diagnosis').then(async response => {
        if (!response.ok) throw new Error('诊断数据不可用。');
        const data = await response.json();
        if (data.error) throw new Error(data.error);
        return data;
    }).catch(error => {
        captureRequest = undefined;
        throw error;
    });
    return captureRequest;
}

async function mountOriginalTimeline(options) {
    const container = document.querySelector('#timeline');
    if (staticPreview) {
        const [data, { createReplayBackend }, host] = await Promise.all([
            staticPreview, import('./replay.js'), embedded && import('../../app/level2-foot.js'),
        ]);
        const timeline = mountTimeline(container, {
            ...data.config, ...options, replay: createReplayBackend(data), mountFooter: host?.mountLevel2Footer,
        });
        await timeline.ready;
        return timeline;
    }
    const response = await fetch('./config.json');
    if (!response.ok) throw new Error(`读取配置失败（HTTP ${response.status}）`);
    const config = await response.json();
    renderCaptureSwitch(config.captures);
    const timeline = mountTimeline(container, { ...config, ...options });
    await timeline.ready;
    return timeline;
}

function cancelOtherLocation(range) {
    clearTimeout(prefetchTimer);
    if (!activeLocation || activeLocation.range === range) return;
    locationCache.delete(activeLocation.range);
    activeLocation.controller.abort();
    activeLocation = undefined;
}

function prepareLocation(trace, range) {
    cancelOtherLocation(range);
    const cached = locationCache.get(range);
    if (cached) return cached;

    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]);
    const prepared = new Promise((resolve, reject) => {
        const onAbort = () => reject(signal.reason);
        signal.addEventListener('abort', onAbort, { once: true });
        nativeTimeline.then(async timeline => {
            const plan = await timeline.prepareLocation(trace, range, signal);
            return { timeline, ...plan };
        }).finally(() => signal.removeEventListener('abort', onAbort)).then(resolve, reject);
    });
    const entry = { controller, range, prepared };
    entry.resolution = prepared.then(({ match }) => {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(4500)]);
        return match(signal);
    }).then(location => ({ location }), error => ({ error })).then(outcome => {
        entry.outcome = outcome;
        if (activeLocation === entry) activeLocation = undefined;
        if (outcome.error && locationCache.get(range) === entry) locationCache.delete(range);
        return outcome;
    });
    activeLocation = entry;
    locationCache.set(range, entry);
    return entry;
}

function prefetchLocation(trace, range) {
    cancelOtherLocation(range);
    if (range && !locationCache.has(range)) prefetchTimer = setTimeout(() => prepareLocation(trace, range), 100);
}

function renderCaptureSwitch(captures) {
    if (captures?.length !== 2) return;
    for (const { workload, url } of captures) {
        const current = new URL(url).origin === location.origin;
        const item = document.createElement(current ? 'span' : 'a');
        item.textContent = workloadLabels.get(workload);
        if (current) item.setAttribute('aria-current', 'page');
        else item.href = currentView === 1 ? `${url}#view=diagnosis` : url;
        captureSwitch.append(item);
    }
    captureSwitch.hidden = false;
}

function updateReviewLabel() {
    const scanning = scanTimer !== undefined;
    const idleLabel = visitedDiagnosis ? '重新诊断' : '智能诊断';
    startReviewLabel.textContent = scanning ? '诊断中…' : idleLabel;
    startReview.setAttribute('aria-busy', String(scanning));
}

function stopTimelineScan() {
    if (scanTimer === undefined) return;
    clearTimeout(scanTimer);
    scanTimer = undefined;
    stopWatchingSwimlane?.();
    stopWatchingSwimlane = undefined;
    timelineScan.hidden = true;
    updateReviewLabel();
}

function updateHeader() {
    const scrolled = currentView === 0 ? nativeScrolled : diagnosisScrollers.some(scroller => scroller.scrollTop > 0);
    workbenchBar.classList.toggle('is-scrolled', scrolled);
}

function showView(index, { updateUrl = true, focus = false, restoreFocus = false } = {}) {
    stopTimelineScan();
    if (index !== currentView) {
        const activeElement = document.activeElement;
        if (currentView === 1 && panels[1].contains(activeElement) && !viewSwitch.contains(activeElement)) {
            diagnosisFocus = activeElement;
        }
        locationRequest++;
        currentView = index;
    }
    panels.forEach((panel, position) => {
        const active = position === index;
        panel.inert = !active;
        panel.setAttribute('aria-hidden', String(!active));
        viewToolbars[position].inert = !active;
        viewToolbars[position].setAttribute('aria-hidden', String(!active));
    });
    if (index === 1) {
        visitedDiagnosis = true;
        locationStatus.hidden = true;
    }
    viewSwitch.hidden = !visitedDiagnosis;
    viewOptions[index].checked = true;
    updateReviewLabel();
    document.body.dataset.view = index === 1 ? 'diagnosis' : 'native';
    updateHeader();
    for (const link of captureSwitch.querySelectorAll('a')) {
        const target = new URL(link.href);
        target.hash = index === 1 ? 'view=diagnosis' : '';
        link.href = target.href;
    }
    if (updateUrl) {
        const hash = index === 1 ? '#view=diagnosis' : '';
        if (location.hash !== hash) history.pushState(null, '', `${location.pathname}${location.search}${hash}`);
    }
    if (restoreFocus && diagnosisFocus?.isConnected) diagnosisFocus.focus({ preventScroll: true });
    else if (focus) (visitedDiagnosis ? viewOptions[index] : startReview).focus({ preventScroll: true });
}

async function openOriginal(trace, range, link) {
    const entry = prepareLocation(trace, range);
    showView(0, { updateUrl: false, focus: true });
    if (link && location.hash !== link) history.pushState(null, '', link);
    const request = ++locationRequest;
    const interaction = nativeInteraction;
    const canCenter = () => request === locationRequest && interaction === nativeInteraction;
    locationStatus.hidden = false;
    locationStatus.textContent = '正在定位诊断事件…';
    try {
        const { timeline, context } = await entry.prepared;
        if (request !== locationRequest) return;
        if (interaction !== nativeInteraction) {
            locationStatus.hidden = true;
            return;
        }
        const confirmed = entry.outcome?.location;
        if (confirmed) {
            timeline.showLocation(confirmed, canCenter);
            locationStatus.hidden = true;
            return;
        }
        const contextMessage = context && `已定位到「${context.lane}」泳道的时间范围。`;
        if (context) {
            timeline.showLocation(context, canCenter);
            locationStatus.textContent = `${contextMessage}正在匹配原始事件…`;
        }

        const { location, error } = await entry.resolution;
        if (request !== locationRequest) return;
        if (interaction !== nativeInteraction) {
            locationStatus.hidden = true;
        } else if (location) {
            timeline.showLocation(location, canCenter);
            locationStatus.hidden = true;
        } else if (context) {
            const message = error?.name === 'TimeoutError' ? '精确事件匹配超时。' :
                error ? error.message : '未匹配到唯一的原始事件。';
            locationStatus.textContent = `${contextMessage}${message}`;
        } else {
            throw error ?? new Error('原版 Timeline 未识别到对应的事件或泳道。');
        }
    } catch (error) {
        if (request === locationRequest) {
            const message = error.name === 'TimeoutError' ? '等待原始泳道或事件超时。' : error.message;
            locationStatus.textContent = `定位失败。${message}`;
        }
    }
}

async function restoreView() {
    const params = new URLSearchParams(location.hash.slice(1));
    showView(params.get('view') === 'diagnosis' ? 1 : 0, { updateUrl: false });
    if (!params.has('diagnosis')) {
        locationRequest++;
        locationStatus.hidden = true;
        return;
    }
    const hash = location.hash;
    try {
        const data = await loadCapture();
        if (location.hash !== hash) return;
        const hit = data.findings.find(item => item.id === params.get('diagnosis'));
        const index = Number(params.get('range') ?? 0);
        const range = Number.isSafeInteger(index) ? hit?.ranges[index] : undefined;
        const trace = range && data.traces.find(item => item.id === range.track.split(':')[0]);
        if (!trace) throw new Error('找不到链接中的诊断标注。');
        void openOriginal(trace, range);
    } catch (error) {
        if (location.hash !== hash) return;
        locationStatus.hidden = false;
        locationStatus.textContent = `定位失败。${error.message}`;
    }
}

try {
    const kitUrl = embedded ? undefined : await resolveKitUrl();
    if (kitUrl && kitUrl.origin !== location.origin) {
        kitUrl.hash = location.hash;
        location.replace(kitUrl.href);
    } else {
        if (!kitUrl) {
            document.querySelector('#capture-source').hidden = embedded;
            const readSample = async file => {
                const response = await fetch(`./sample/${file}.json`);
                if (!response.ok) throw new Error('无法读取四卡训练采集。');
                return response.json();
            };
            staticPreview = Promise.all([readSample('replay'), readSample('details')])
                .then(([data, details]) => ({ ...data, details }));
        }
        for (const scroller of diagnosisScrollers) scroller.addEventListener('scroll', updateHeader, { passive: true });
        nativeTimeline = mountOriginalTimeline({
            dark: document.documentElement.dataset.msTheme === 'chase',
            onError: showError,
            onScroll: scrolled => {
                nativeScrolled = scrolled;
                updateHeader();
            },
            onInteract: () => { nativeInteraction++; },
        }).then(timeline => {
            timeline.setTheme(document.documentElement.dataset.msTheme === 'chase');
            bindTimelineToolbar(timeline);
            status.hidden = true;
            startReview.disabled = false;
            return timeline;
        });
        nativeTimeline.catch(showError);
        const showDiagnosis = initializeDiagnosis({ loadCapture, prepareLocation: prefetchLocation, openOriginal });
        viewOptions.forEach((option, index) => {
            option.addEventListener('change', () => {
                if (!option.checked) return;
                showView(index, { focus: true });
                if (index === 1) void showDiagnosis();
            });
        });
        startReview.addEventListener('click', async () => {
            if (currentView !== 0 || scanTimer !== undefined) return;
            void showDiagnosis();
            const delay = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 4000;
            scanTimer = setTimeout(() => showView(1, { focus: true, restoreFocus: true }), delay);
            updateReviewLabel();
            if (!delay) return;
            const timer = scanTimer;
            const timeline = await nativeTimeline;
            if (scanTimer !== timer) return;
            stopWatchingSwimlane = timeline.watchSwimlaneOutline(({ inset, borderRadius, borderTopWidth }) => {
                timelineScan.style.inset = inset;
                timelineScan.style.borderRadius = borderRadius;
                timelineScan.style.setProperty('--scan-border-width', borderTopWidth);
                timelineScan.hidden = false;
            });
        });
        window.addEventListener('pagehide', () => {
            stopTimelineScan();
            cancelOtherLocation();
        });
        window.addEventListener('popstate', () => void restoreView());
        void showDiagnosis();
        void restoreView();
    }
} catch (error) {
    showError(error);
}
