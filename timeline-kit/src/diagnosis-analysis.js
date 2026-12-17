import { readFile, readdir, stat } from 'node:fs/promises';
import { basename, dirname, join, relative } from 'node:path';
import { parentPort, workerData } from 'node:worker_threads';

const rules = {
    exposure: '通信未掩盖',
    arrival: '跨 Rank 到达偏斜',
    wait: '通信等待',
    dispatch: 'Host 下发间隙',
    sync: 'Host 同步与空窗',
};
const lanes = {
    compute: '计算', comm: '通信', device: '设备任务', cann: 'CANN 下发 / 同步', host: '框架 / 队列',
};
const maxTraceBytes = 256 * 1024 * 1024;
const overlaps = (a, b) => a.start < b.end && b.start < a.end;
const duration = ({ start, end }) => end - start;
const ms = us => `${(us / 1000).toFixed(3)} ms`;

const isProfilerDb = path => /^ascend_pytorch_profiler(?:_\d+)?\.db$/i.test(basename(path));

async function captureFiles(path) {
    if ((await stat(path)).isFile()) return /\.json$/i.test(path) || isProfilerDb(path) ? [path] : [];
    const files = [];
    for (const entry of await readdir(path, { withFileTypes: true })) {
        const child = join(path, entry.name);
        if (entry.isDirectory()) files.push(...await captureFiles(child));
        else if (entry.isFile() && (entry.name === 'trace_view.json' || isProfilerDb(child))) files.push(child);
    }
    return files;
}

function merge(events) {
    const result = [];
    for (const { start, end } of events) {
        const last = result.at(-1);
        if (last && start <= last.end) last.end = Math.max(last.end, end);
        else result.push({ start, end });
    }
    return result;
}

function lowerBound(events, time) {
    let low = 0;
    let high = events.length;
    while (low < high) {
        const mid = Math.floor((low + high) / 2);
        if (events[mid].start < time) low = mid + 1;
        else high = mid;
    }
    return low;
}

function eventRange(event, track) {
    return { track, start: event.start, end: event.end, event: event.name, pid: event.pid, tid: event.tid, connection: event.args?.connection_id };
}

function emptySelection() {
    return { compute: [], comm: [], exposure: [], free: [], device: [], cann: [], host: [], wait: [], steps: [] };
}

async function readProfilerDb(file) {
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync(file, { readOnly: true });
    try {
        const tables = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map(row => row.name));
        const devices = tables.has('RANK_DEVICE_MAP')
            ? db.prepare('SELECT DISTINCT rankId AS rank, deviceId AS device FROM RANK_DEVICE_MAP').all() : [];
        if (devices.length > 1) throw new Error('单个 DB 包含多张设备');
        const { device, rank } = devices[0] ?? {};
        const selected = emptySelection();
        const types = ['compute', 'comm', 'exposure', 'free'];
        const labels = ['Computing', 'Communication', 'Communication(Not Overlapped)', 'Free'];
        const toUs = ns => Number(ns / 1000n) + Number(ns % 1000n) / 1000;
        const read = (sql, section, args = []) => {
            const statement = db.prepare(sql);
            statement.setReadBigInts(true);
            for (const row of statement.iterate(...args)) {
                if (row.startNs == null || row.endNs == null) continue;
                const start = toUs(BigInt(row.startNs));
                const end = toUs(BigInt(row.endNs));
                const key = section ?? types[Number(row.type)];
                if (key && start < end) selected[key].push({ start, end, name: labels[Number(row.type)] });
            }
        };
        const filter = device === undefined ? '' : ' WHERE deviceId = ?';
        const args = device === undefined ? [] : [device];
        if (tables.has('OVERLAP_ANALYSIS')) {
            read(`SELECT startNs, endNs, type FROM OVERLAP_ANALYSIS${filter} ORDER BY startNs`, undefined, args);
        }
        if (tables.has('TASK')) read(`SELECT startNs, endNs FROM TASK${filter} ORDER BY startNs`, 'device', args);
        if (tables.has('CANN_API') && tables.has('STRING_IDS')) {
            read(`SELECT api.startNs, api.endNs FROM CANN_API api JOIN STRING_IDS names ON api.name = names.id
                WHERE (api.type = 10000 AND names.value = 'launch')
                   OR (api.type = 20000 AND names.value LIKE 'aclrtSynchronize%') ORDER BY api.startNs`, 'cann');
        }
        if (tables.has('PYTORCH_API')) {
            read('SELECT startNs, endNs FROM PYTORCH_API WHERE type = 50002 ORDER BY CAST(startNs AS INTEGER)', 'host');
        }
        return { selected, rank };
    } finally {
        db.close();
    }
}

function diagnoseTrace(events, id) {
    const processes = new Map(events.filter(e => e.ph === 'M' && e.name === 'process_name').map(e => [e.pid, e.args?.name]));
    const selected = emptySelection();
    for (const e of events) {
        const start = Number(e.ts);
        const span = Number(e.dur);
        if (e.ph !== 'X' || !Number.isFinite(start) || !Number.isFinite(span) || span <= 0 || typeof e.name !== 'string') continue;
        const process = processes.get(e.pid);
        const item = { start, end: start + span, name: e.name, pid: e.pid, tid: e.tid, args: e.args };
        if (process === 'Overlap Analysis') {
            const track = { Computing: 'compute', Communication: 'comm', 'Communication(Not Overlapped)': 'exposure', Free: 'free' }[e.name];
            if (typeof track === 'string') selected[track].push(item);
        } else if (process === 'Ascend Hardware') selected.device.push(item);
        else if (process === 'Communication' && /^Notify[_ ]Wait$/i.test(e.name)) selected.wait.push(item);
        else if (process === 'CANN' && (e.name === 'Node@launch' || /^(?:AscendCL@aclrt|aclrt)Synchronize/i.test(e.name))) selected.cann.push(item);
        else if (process === 'Python' && /^ProfilerStep#\d+$/.test(e.name)) selected.steps.push(item);
        else if (process === 'Python' && ['enqueue', 'dequeue'].includes(e.cat)) selected.host.push(item);
    }
    return { selected, findings: diagnoseSelected(selected, id) };
}

function diagnoseSelected(selected, id, schedule = true) {
    for (const list of Object.values(selected)) list.sort((a, b) => a.start - b.start);
    const findings = [];
    const add = (rule, metric, evidence, summary, ranges, confidence = 'observed') => {
        findings.push({ rule, title: rules[rule], metric, evidence, summary, ranges, confidence, impactUs: duration(ranges[0]) });
    };
    const key = track => `${id}:${track}`;
    const { compute, comm, exposure, free, device, cann, wait, steps } = selected;
    // These native tracks are already computed from device activity. Union prevents double-counting.
    if (compute.length && comm.length) {
        const total = merge(comm).reduce((sum, e) => sum + duration(e), 0);
        const uncovered = merge(exposure).reduce((sum, e) => sum + duration(e), 0);
        for (const e of exposure.filter(e => duration(e) >= 500)) {
            add('exposure', ms(duration(e)), 'Overlap Analysis / Communication(Not Overlapped)',
                `整段采集的未掩盖通信 ${ms(uncovered)}，占通信活跃时间 ${(100 * uncovered / total).toFixed(1)}%。本标注定位该轨的一个区间。`,
                [eventRange(e, key('comm'))]);
        }
    }
    for (const e of wait.filter(e => duration(e) >= 1000)) {
        add('wait', ms(duration(e)), 'Communication / Notify_Wait',
            '该通信任务记录了等待。核对同一通信实例、通信组及对端到达时间后，可以继续定位等待来源。',
            [eventRange(e, key('comm'))]);
    }
    const uniqueLaunches = new Map();
    for (const e of cann.filter(e => e.name === 'Node@launch')) {
        const connection = e.args?.connection_id;
        if (connection == null || connection === '' || connection === -1 || connection === 4294967295) continue;
        uniqueLaunches.set(connection, uniqueLaunches.has(connection) ? null : e);
    }
    const syncCalls = cann.filter(e => /Synchronize/i.test(e.name));
    if (schedule && device.length) {
        const active = merge([...device, ...comm].sort((a, b) => a.start - b.start));
        let activeIndex = 0;
        let syncIndex = 0;
        for (const e of free) {
            if (duration(e) < 50 || e.start < device[0].start) continue;
            const after = lowerBound(device, e.end - 2);
            const next = device[after];
            if (!next || Math.abs(next.start - e.end) > 2) continue;
            while (active[activeIndex]?.end <= e.start + 2) activeIndex++;
            if (active[activeIndex]?.start < e.end - 2) continue;
            if (steps.length && !steps.some(step => step.start <= e.start && next.end <= step.end)) continue;
            while (syncCalls[syncIndex]?.end <= e.start) syncIndex++;
            const sync = syncCalls.slice(syncIndex, lowerBound(syncCalls, e.end))
                .filter(call => overlaps(e, call))
                .sort((a, b) => duration(b) - duration(a))[0];
            if (sync && Math.min(sync.end, e.end) - Math.max(sync.start, e.start) >= duration(e) * 0.5) {
                add('sync', ms(duration(e)), '设备 Free + CANN 同步 API',
                    '同步 API 与设备空窗重合至少一半。可结合调用栈与流依赖核对是谁发起同步，以及同步等待的对象。',
                    [eventRange(e, key('device')), eventRange(sync, key('cann'))], 'candidate');
                continue;
            }
            const launch = uniqueLaunches.get(next.args?.connection_id);
            if (!launch || launch.start < e.start || launch.start > next.start || Math.abs(next.start - launch.end) > 30) continue;
            const launchName = launch.args?.item_id;
            if (launchName && launchName !== next.name) continue;
            add('dispatch', ms(duration(e)), '设备 Free + Node@launch + connection_id',
                '设备空窗之后的首个任务与本空窗内的 CANN launch 相连，任务开始贴近 launch 结束。继续核对 Enqueue、Dequeue 和 Host 线程状态以定位具体原因。',
                [eventRange(e, key('device')), eventRange(launch, key('cann')), eventRange(next, key('device'))], 'candidate');
        }
    }
    return findings;
}

function reportInstances(data, steps, peers) {
    for (const [step, groups] of Object.entries(data)) {
        if (!steps.some(event => event.name === `ProfilerStep#${step.replace(/^step/, '')}`)) continue;
        for (const type of ['collective', 'p2p']) {
            for (const [name, value] of Object.entries(groups?.[type] ?? {})) {
                if (!name.includes('@') || !/^hcom_/i.test(name)) continue;
                const timing = value?.['Communication Time Info'];
                const start = Number(timing?.['Start Timestamp(us)']);
                const elapsed = Number(timing?.['Elapse Time(ms)']) * 1000;
                const window = steps.find(event => event.name === `ProfilerStep#${step.replace(/^step/, '')}`);
                if (!Number.isFinite(start) || !Number.isFinite(elapsed) || elapsed <= 0 ||
                    start < window.start - 2 || start + elapsed > window.end + 2) continue;
                peers.push({ instance: `${step} / ${type} / ${name}`, start, end: start + elapsed, name });
            }
        }
    }
}

function diagnoseArrivals(traces) {
    const groups = new Map();
    for (const trace of traces) {
        for (const e of trace.instances) {
            if (!groups.has(e.instance)) groups.set(e.instance, []);
            groups.get(e.instance).push({ ...e, trace });
        }
    }
    const findings = [];
    for (const group of groups.values()) {
        if (new Set(group.map(e => e.trace.rank)).size < 2 || new Set(group.map(e => e.trace.rank)).size !== group.length) continue;
        group.sort((a, b) => a.start - b.start);
        const early = group[0];
        const late = group.at(-1);
        const skew = late.start - early.start;
        if (skew < 1000 || late.start >= early.end) continue;
        const ends = group.map(e => e.end);
        if (Math.max(...ends) - Math.min(...ends) > Math.min(500, skew * 0.2)) continue;
        const wait = early.trace.wait.find(e => e.start >= early.start - 2 && e.end <= early.end + 2 &&
            Math.min(e.end, late.start) - Math.max(e.start, early.start) >= skew * 0.5);
        if (!wait) continue;
        findings.push({
            rule: 'arrival', title: rules.arrival, metric: ms(skew), confidence: 'candidate', impactUs: skew,
            evidence: early.instance,
            summary: `${early.trace.label} 先进入该通信并记录 Notify_Wait，${late.trace.label} 晚到，两侧结束接近。按通信组核对全体成员，并回看晚到侧的计算、下发和依赖。`,
            ranges: [
                eventRange(wait, `${early.trace.id}:comm`),
                { ...eventRange(late, `${late.trace.id}:comm`), end: late.start, point: true },
                eventRange(late, `${late.trace.id}:comm`),
            ],
        });
    }
    return findings;
}

export async function analyzeCapture(path, alignedClocks = false) {
    const sourceFiles = (await captureFiles(path)).sort();
    const files = sourceFiles.filter(file => !isProfilerDb(file));
    const databases = sourceFiles.filter(isProfilerDb);
    const traces = [];
    const findings = [];
    const notes = [];
    const base = (await stat(path)).isDirectory() ? path : dirname(path);
    const trackList = [];
    let origin = Infinity;
    const textDirectories = new Set();
    const dbFindings = [];
    const addTracks = (selected, id) => {
        for (const [kind, name] of Object.entries(lanes)) {
            const list = kind === 'comm' ? [...selected.comm, ...selected.wait].sort((a, b) => a.start - b.start) : selected[kind];
            const intervals = merge(list);
            if (intervals.length) origin = Math.min(origin, intervals[0].start);
            trackList.push({ id: `${id}:${kind}`, group: id, kind, name, count: list.length, intervals });
        }
    };
    for (const [index, file] of files.entries()) {
        const source = relative(base, file).replaceAll('\\', '/');
        if ((await stat(file)).size > maxTraceBytes) {
            notes.push(`${source} 超过 256 MiB，需按步骤裁剪 Trace。`);
            continue;
        }
        try {
            const document = JSON.parse((await readFile(file, 'utf8')).replace(/^\uFEFF/, ''));
            const events = Array.isArray(document) ? document : document?.traceEvents;
            if (!Array.isArray(events)) throw new Error('缺少 Trace 事件数组');
            const id = `trace-${index}`;
            let rank = file.match(/(?:^|[\\/])rank[_-]?(\d+)(?:[\\/_-]|$)/i)?.[1];
            if (rank == null) {
                const output = dirname(file);
                const profile = basename(output) === 'ASCEND_PROFILER_OUTPUT' ? dirname(output) : output;
                const names = await readdir(profile);
                const matches = names.flatMap(name => name.match(/^profiler_info_(\d+)\.json$/)?.[1] ?? []);
                if (matches.length === 1) rank = matches[0];
            }
            const label = rank == null ? `Trace ${index + 1}` : `Rank ${rank}`;
            const { selected, findings: hits } = diagnoseTrace(events, id);
            if (!selected.device.length && !selected.compute.length && !selected.comm.length) {
                notes.push(`${source} 缺少 Ascend 设备或通算轨。`);
                continue;
            }
            const instances = [];
            if (alignedClocks && rank != null) {
                try {
                    const comm = JSON.parse(await readFile(join(dirname(file), 'communication.json'), 'utf8'));
                    reportInstances(comm, selected.steps, instances);
                } catch (error) {
                    notes.push(`${label} 的通信明细${error.code === 'ENOENT' ? '缺失' : '无法解析'}。`);
                }
            }
            traces.push({ id, rank, label, source, format: 'Trace', instances, wait: selected.wait });
            textDirectories.add(dirname(file));
            addTracks(selected, id);
            findings.push(...hits);
        } catch (error) {
            notes.push(`${source} 无法解析（${error.name}）。`);
        }
    }
    if (alignedClocks) findings.push(...diagnoseArrivals(traces));
    for (const [index, file] of databases.entries()) {
        if (textDirectories.has(dirname(file))) continue;
        const source = relative(base, file).replaceAll('\\', '/');
        try {
            const { selected, rank } = await readProfilerDb(file);
            if (!selected.device.length && !selected.compute.length && !selected.comm.length) {
                notes.push(`${source} 缺少 Ascend 设备或通算轨。`);
                continue;
            }
            const id = `db-${index}`;
            const label = rank == null ? `设备 ${index + 1}` : `Rank ${rank}`;
            traces.push({ id, rank: rank == null ? undefined : String(rank), label, source, format: 'DB' });
            dbFindings.push(...diagnoseSelected(selected, id, false));
            addTracks(selected, id);
        } catch (error) {
            notes.push(`${source} 无法读取（${error.message}）。`);
        }
    }
    if (!traces.length) return { error: '没有可分析的 Ascend trace_view.json 或 Profiler DB。', notes };
    traces.sort((a, b) => Number(a.rank ?? Infinity) - Number(b.rank ?? Infinity));
    const groupOrder = new Map(traces.map((trace, index) => [trace.id, index]));
    trackList.sort((a, b) => groupOrder.get(a.group) - groupOrder.get(b.group));
    if (traces.length > 1 && !alignedClocks) {
        notes.push('跨 Rank 轨道各用本地相对时间。确认采集时钟已对齐后，可用 --aligned-clocks 启用到达偏斜检查。');
    }
    const groupStarts = Object.fromEntries(traces.map(trace => [trace.id, alignedClocks ? origin :
        Math.min(...trackList.filter(track => track.group === trace.id && track.intervals.length).map(track => track.intervals[0].start))]));
    const offset = (value, group) => Math.round((value - groupStarts[group]) * 100) / 100;
    findings.sort((a, b) => b.impactUs - a.impactUs);
    const allFindings = [
        ...findings.map((hit, index) => ({ ...hit, id: `finding-${index + 1}` })),
        ...dbFindings.map((hit, index) => ({ ...hit, id: `db-finding-${index + 1}` })),
    ].sort((a, b) => b.impactUs - a.impactUs);
    const span = Math.max(...trackList.filter(track => track.intervals.length).map(track => offset(track.intervals.at(-1).end, track.group)));
    return {
        version: 1, name: basename(path), alignedClocks, span, notes, rules,
        traces: traces.map(({ id, rank, label, source, format }) => ({ id, rank, label, source, format, originUs: groupStarts[id] })),
        tracks: trackList.map(({ intervals, ...track }) => ({
            ...track, intervals: intervals.map(e => [offset(e.start, track.group), offset(e.end, track.group)]),
        })),
        findings: allFindings.map(hit => ({
            ...hit,
            ranges: hit.ranges.map(e => {
                const group = e.track.split(':')[0];
                return { ...e, start: offset(e.start, group), end: offset(e.end, group) };
            }),
        })),
    };
}

if (parentPort) {
    analyzeCapture(workerData.path, workerData.alignedClocks).then(
        result => parentPort.postMessage(result),
        error => parentPort.postMessage({ error: error.message }),
    );
}
