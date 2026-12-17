import { mountTimeline } from './render.js';
import { initializeDiagnosis } from './diagnosis.js';

const status = document.querySelector('#status');
const locationStatus = document.querySelector('#location-status');
const startReview = document.querySelector('#start-review');
const review = document.querySelector('#review');
const nativeThemeSelect = document.querySelector('#native-theme');
const timelineScan = document.querySelector('#timeline-scan');
const scanStatus = document.querySelector('#timeline-scan-status');
const workbenchBar = document.querySelector('.workbench-bar');
const diagnosisScrollers = [...document.querySelectorAll('.overview-scroll, .inspector-scroll')];
const openOriginalButton = document.querySelector('#open-original');
const captureSwitch = document.querySelector('#capture-switch');
const tabs = [...document.querySelectorAll('.workbench-tabs [role="tab"]')];
const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
const locationCache = new WeakMap();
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
let prefetchTimer;
let activeLocation;
const startInstructions = '请先在 timeline-kit 目录运行 node server.js --run "<采集目录或 Trace 文件>"。看到 Timeline 地址后，再刷新这个页面或直接打开终端输出的地址。';
const workloadLabels = new Map([['training', '训练'], ['inference', '推理']]);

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
        const [data, { createReplayBackend }] = await Promise.all([staticPreview, import('./replay.js')]);
        const timeline = mountTimeline(container, { ...data.config, ...options, replay: createReplayBackend(data) });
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

function stopTimelineScan() {
    if (scanTimer === undefined) return;
    clearTimeout(scanTimer);
    scanTimer = undefined;
    timelineScan.hidden = true;
    scanStatus.textContent = '';
    startReview.disabled = false;
}

function updateHeader() {
    const scrolled = currentView === 0 ? nativeScrolled : diagnosisScrollers.some(scroller => scroller.scrollTop > 0);
    workbenchBar.classList.toggle('is-scrolled', scrolled);
}

function showView(index, { updateUrl = true, focus = false, restoreFocus = false } = {}) {
    stopTimelineScan();
    if (index !== currentView) {
        const activeElement = document.activeElement;
        if (currentView === 1 && (activeElement === openOriginalButton || panels[1].contains(activeElement))) {
            diagnosisFocus = activeElement;
        }
        locationRequest++;
        currentView = index;
    }
    tabs.forEach((tab, position) => {
        const active = position === index;
        tab.tabIndex = active ? 0 : -1;
        tab.setAttribute('aria-selected', String(active));
        panels[position].inert = !active;
        panels[position].setAttribute('aria-hidden', String(!active));
    });
    if (index === 1) {
        visitedDiagnosis = true;
        locationStatus.hidden = true;
    }
    startReview.hidden = index === 1;
    startReview.classList.toggle('msds-button--primary', !visitedDiagnosis);
    review.hidden = index === 1 || !visitedDiagnosis;
    document.body.dataset.view = index === 1 ? 'diagnosis' : 'native';
    document.documentElement.dataset.msTheme = index === 1 ? panels[1].dataset.msTheme : nativeThemeSelect.value;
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
    else if (focus) tabs[index].focus({ preventScroll: true });
}

async function openOriginal(trace, range, link) {
    const entry = prepareLocation(trace, range);
    showView(0, { updateUrl: false, focus: true });
    if (link && location.hash !== link) history.pushState(null, '', link);
    const request = ++locationRequest;
    const interaction = nativeInteraction;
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
            timeline.showLocation(confirmed);
            locationStatus.hidden = true;
            return;
        }
        const contextMessage = context && `已定位到「${context.lane}」泳道的时间范围。`;
        if (context) {
            timeline.showLocation(context);
            locationStatus.textContent = `${contextMessage}正在匹配原始事件…`;
        }

        const { location, error } = await entry.resolution;
        if (request !== locationRequest) return;
        if (interaction !== nativeInteraction) {
            locationStatus.hidden = true;
        } else if (location) {
            timeline.showLocation(location);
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
    const kitUrl = await resolveKitUrl();
    if (kitUrl && kitUrl.origin !== location.origin) {
        kitUrl.hash = location.hash;
        location.replace(kitUrl.href);
    } else {
        if (!kitUrl) {
            document.querySelector('#capture-source').hidden = false;
            document.querySelector('#start-review-label').textContent = '查看诊断';
            staticPreview = fetch('./sample/replay.json').then(response => {
                if (!response.ok) throw new Error('无法读取合成采集。');
                return response.json();
            });
        }
        new ResizeObserver(([{ borderBoxSize }]) => {
            document.body.style.setProperty('--workbench-bar-height', `${borderBoxSize[0].blockSize}px`);
        }).observe(workbenchBar);
        for (const scroller of diagnosisScrollers) scroller.addEventListener('scroll', updateHeader, { passive: true });
        nativeTimeline = mountOriginalTimeline({
            dark: nativeThemeSelect.value === 'chase',
            onError: showError,
            onScroll: scrolled => {
                nativeScrolled = scrolled;
                updateHeader();
            },
            onInteract: () => { nativeInteraction++; },
        }).then(timeline => {
            nativeThemeSelect.addEventListener('change', () => {
                const theme = nativeThemeSelect.value;
                timeline.setTheme?.(theme === 'chase');
                if (currentView === 0) document.documentElement.dataset.msTheme = theme;
            });
            nativeThemeSelect.disabled = false;
            status.hidden = true;
            startReview.disabled = false;
            return timeline;
        });
        nativeTimeline.catch(showError);
        const showDiagnosis = initializeDiagnosis({ loadCapture, prepareLocation: prefetchLocation, openOriginal });
        tabs.forEach((tab, index) => {
            tab.addEventListener('click', () => {
                showView(index);
                if (index === 1) void showDiagnosis();
            });
            tab.addEventListener('keydown', event => {
                const next = { ArrowLeft: 1 - index, ArrowRight: 1 - index, Home: 0, End: 1 }[event.key];
                if (next === undefined) return;
                event.preventDefault();
                showView(next, { focus: true });
            });
        });
        startReview.addEventListener('click', () => {
            if (currentView !== 0 || scanTimer !== undefined) return;
            if (staticPreview) {
                showView(1, { focus: true });
                void showDiagnosis();
                return;
            }
            startReview.disabled = true;
            timelineScan.hidden = false;
            scanStatus.textContent = '正在诊断时间线…';
            void showDiagnosis();
            scanTimer = setTimeout(() => showView(1, { focus: true, restoreFocus: true }), 3000);
        });
        review.addEventListener('click', () => {
            showView(1, { focus: true, restoreFocus: true });
            void showDiagnosis();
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
