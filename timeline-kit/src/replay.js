// Answer viewport queries from the native backend's export without a server on Pages.
function sampleViewport(slices, startTime, endTime) {
    // The original Profiler keeps the longest slice per depth in each screen interval.
    const interval = Math.floor((endTime - startTime) / 1000);
    if (!(interval > 0) || slices.length < 2) return slices;
    const visible = [];
    let limit = startTime + interval;
    let longest;
    for (const slice of slices) {
        if (slice.startTime > limit) {
            if (longest) visible.push(longest);
            longest = undefined;
            limit = slice.startTime + interval;
        }
        if (!longest || slice.duration >= longest.duration) longest = slice;
    }
    if (longest) visible.push(longest);
    return visible;
}

// Rehydrate the same FlowPoints used by AscendUnit and its jump-to-linked-slice
// menu. Row ids are local to a rank and table, not unique across the trace.
function indexFlows(card, { dispatch, pairs }) {
    const points = new Map();
    const key = (type, id) => `${type}/${id}`;
    for (const { processId, threads } of card.processes) {
        for (const { metaType, threadId, slices } of threads) {
            // HCCL planes use task ids. Only group lanes contain COMMUNICATION_OP rows.
            if (metaType === 'HCCL' && !threadId.endsWith('group')) continue;
            if (!['PYTORCH_API', 'CANN_API', 'Ascend Hardware', 'HCCL'].includes(metaType)) continue;
            for (const row of slices.data) {
                for (const { id, name, depth, duration, startTime } of row) {
                    points.set(key(metaType, id), {
                        id, name, depth, duration, timestamp: startTime, metaType,
                        pid: processId, tid: threadId, rankId: card.cardId, dbPath: card.dbPath,
                    });
                }
            }
        }
    }
    const bySlice = new Map();
    const find = (type, id) => points.get(key(type, id));
    function register(group, endpoints) {
        for (const point of endpoints) {
            // QueryConnectionId selects the first mapping for a multi-launch API.
            if (point && !bySlice.has(point)) bySlice.set(point, group);
        }
    }
    for (const [id, torchId, cannId, taskIds, commId] of dispatch) {
        const torch = find('PYTORCH_API', torchId);
        const cann = find('CANN_API', cannId);
        const tasks = taskIds.map(task => find('Ascend Hardware', task));
        const comm = find('HCCL', commId);
        register({ id, torch, cann, task: tasks[0], comm }, [torch, cann, ...tasks, comm]);
    }
    for (const [id, sourceId, targetId] of pairs) {
        const from = find('PYTORCH_API', sourceId);
        const to = find('PYTORCH_API', targetId);
        if (!from || !to) continue;
        const cat = from.name.startsWith('Enqueue') && to.name.startsWith('Dequeue') ? 'async_task_queue' : 'fwdbwd';
        register({ id, cat, from, to }, [from, to]);
    }
    return ({ metaType, id, pid, tid }) => {
        const point = find(metaType, id);
        const group = bySlice.get(point);
        if (!group || point.pid !== pid || point.tid !== tid) return [];
        const link = (cat, from, targets) => ({
            cat, flows: targets.map(to => ({ cat, title: '', id: String(group.id), from, to })),
        });
        if (group.cat) return [link(group.cat, group.from, [group.to])];
        // DbTraceDataBase::SelectUnitFlowEndpoint keeps the clicked task even
        // when the same launch dispatched several streams.
        const task = metaType === 'Ascend Hardware' ? point : group.task;
        const targets = [task, group.comm].filter(Boolean);
        const result = [];
        if (group.cann) result.push(link('HostToDevice', group.cann, targets));
        if (group.torch) result.push(link('async_npu', group.torch, targets));
        return result;
    };
}

function indexPlaneTasks(card, planes) {
    const hardware = card.processes.find(process => process.processId === 'Ascend Hardware');
    const comm = card.processes.find(process => process.processId === 'HCCL');
    if (!hardware || !comm || !planes) return;
    const tasks = new Map();
    for (const { slices } of hardware.threads) {
        for (const row of slices.data) for (const slice of row) tasks.set(slice.id, slice);
    }
    for (const thread of comm.threads) {
        const refs = planes[thread.threadId];
        if (refs) thread.selectionRows = [refs.map(([id, name]) => ({
            ...tasks.get(String(id)), name, depth: 0, threadId: thread.threadId,
        }))];
    }
}

// QueryThreads counts the full duration of each intersecting slice. Compute
// self time from its immediate children before applying the depth selection.
function selectedThreads(card, { metadataList = [], startDepth = 0, endDepth = Infinity }, inWindow) {
    const groups = new Map();
    for (const { pid, tid, metaType } of metadataList) {
        const process = card?.processes.find(item => item.processId === pid);
        const thread = process?.threads.find(item => item.threadId === tid && item.metaType === metaType);
        if (!thread) continue;
        const rows = (thread.selectionRows ?? thread.slices.data).map(row => row.filter(inWindow));
        for (const [depth, row] of rows.entries()) {
            const children = rows[depth + 1] ?? [];
            let next = 0;
            for (const { name, duration, startTime, endTime } of row) {
                if (!name) continue;
                if (!groups.has(name)) groups.set(name, {
                    title: name, wallDuration: 0, selfTime: 0, occurrences: 0, minWallDuration: Infinity, maxWallDuration: 0,
                    processes: new Map(), metaTypeList: new Set(),
                });
                const group = groups.get(name);
                let self = duration;
                while (next < children.length && children[next].endTime <= endTime) {
                    const child = children[next++];
                    if (child.startTime >= startTime && child.duration <= self) self -= child.duration;
                }
                group.selfTime += self;
                if (depth < startDepth || depth > endDepth) continue;
                group.wallDuration += duration;
                group.occurrences++;
                group.minWallDuration = Math.min(group.minWallDuration, duration);
                group.maxWallDuration = Math.max(group.maxWallDuration, duration);
                group.metaTypeList.add(metaType);
                if (!group.processes.has(pid)) group.processes.set(pid, new Set());
                group.processes.get(pid).add(tid);
            }
        }
    }
    const data = [];
    for (const { processes, metaTypeList, ...group } of groups.values()) {
        if (!group.occurrences) continue;
        data.push({
            ...group, avgWallDuration: Math.floor(group.wallDuration / group.occurrences),
            processes: Array.from(processes, ([pid, tids]) => ({ pid, tidList: [...tids].sort() })),
            metaTypeList: [...metaTypeList].sort(),
        });
    }
    return { emptyFlag: !data.length, data };
}

export function createReplayBackend({ events, cards, details = {} }) {
    for (const card of cards) {
        for (const { threads } of card.processes) {
            for (const { threadId, slices } of threads) {
                if (!slices.compact) continue;
                slices.data = slices.data.map((row, depth) => row.map(
                    ([name, startTime, duration, id, cname = '', sliceThread = threadId]) => ({
                        name, startTime, duration, endTime: startTime + duration, depth, id, threadId: sliceThread, cname,
                    }),
                ));
                delete slices.compact;
            }
        }
        indexPlaneTasks(card, details[card.cardId]?.planes);
    }
    const byRank = new Map(cards.map(card => [card.cardId, card]));
    const byDatabase = new Map(cards.map(card => [card.dbPath, card]));
    const flowIndexes = new Map();
    const overlaps = (slice, start = -Infinity, end = Infinity) =>
        slice.startTime <= end && slice.startTime + slice.duration >= start;

    function search(card, params) {
        if (!card) return [];
        const { searchContent = '', isMatchCase, isMatchExact, metadataList, order } = params;
        const normalize = text => isMatchCase ? text : text.toLowerCase();
        const content = normalize(searchContent);
        const matches = [];
        for (const process of card.processes) {
            for (const thread of process.threads) {
                const lane = metadataList?.find(lane => lane.processId === process.processId && lane.threadId === thread.threadId);
                if (metadataList?.length && !lane) continue;
                for (const slice of thread.slices.data.flat()) {
                    if (!overlaps(slice, lane?.lockStartTime, lane?.lockEndTime)) continue;
                    const name = normalize(slice.name);
                    if (isMatchExact ? name !== content : !name.includes(content)) continue;
                    matches.push({
                        ...slice, timestamp: slice.startTime, pid: process.processId, tid: thread.threadId,
                        rankId: card.cardId, deviceId: card.cardId, dbPath: card.dbPath,
                        metaType: thread.metaType ?? (lane?.metaType || 'TEXT'),
                    });
                }
            }
        }
        const sortField = ['name', 'duration'].includes(params.orderBy) ? params.orderBy : 'timestamp';
        matches.sort((a, b) => {
            const diff = sortField === 'name' ? a.name.localeCompare(b.name) : a[sortField] - b[sortField];
            return order === 'descend' ? -diff : diff;
        });
        return matches;
    }

    function query(_module, { command, params = {} }) {
        const card = byRank.get(params.cardId ?? params.rankId) ?? byDatabase.get(params.dbPath);
        const process = card?.processes.find(process => process.processId === (params.processId ?? params.pid));
        const threadsOfType = process?.threads.filter(thread => thread.metaType === undefined || thread.metaType === params.metaType) ?? [];
        const thread = threadsOfType.find(thread => thread.threadId === (params.threadId ?? params.tid));
        const inWindow = slice => overlaps(slice, params.startTime, params.endTime);

        switch (command) {
            case 'unit/threadTracesSummary': {
                const summary = card?.summaries?.find(summary => summary.processId === params.processId &&
                    summary.metaType === params.metaType && summary.unitType === params.unitType)?.summary ?? process?.summary;
                return { data: summary?.data.filter(inWindow) ?? [] };
            }
            case 'unit/threadTraces': {
                const threads = params.threadIdList?.length
                    ? threadsOfType.filter(thread => params.threadIdList.includes(thread.threadId))
                    : thread ? [thread] : [];
                const maxDepth = Math.max(0, ...threads.map(thread => thread.slices.maxDepth));
                const data = Array.from({ length: maxDepth }, (_, depth) => {
                    const slices = threads.flatMap(thread => thread.slices.data[depth] ?? []).filter(inWindow)
                        .sort((a, b) => a.startTime - b.startTime);
                    return threads.length === 1 ? sampleViewport(slices, params.startTime, params.endTime) : slices;
                });
                return { maxDepth, currentMaxDepth: maxDepth, havePythonFunction: false, isLoading: false, data };
            }
            case 'unit/counter': {
                const counter = card?.counters?.find(counter => counter.processId === (params.pid ?? params.processId) &&
                    counter.threadId === params.threadId && counter.metaType === params.metaType);
                return { data: counter?.data.filter(point => point.timestamp >= params.startTime && point.timestamp <= params.endTime) ?? [] };
            }
            case 'unit/threadDetail': {
                if (!thread) return { emptyFlag: true, data: {} };
                const detail = thread.details?.[params.id];
                if (detail) return detail;
                const slice = thread.slices.data.flat().find(slice => slice.id === params.id && slice.startTime === params.startTime);
                return slice ? { emptyFlag: false, data: {
                    title: slice.name, duration: slice.duration,
                    rawStartTime: String(slice.startTime), rawEndTime: String(slice.endTime),
                } } : { emptyFlag: true, data: {} };
            }
            case 'search/all/slices': {
                const matches = search(card, params);
                const { pageSize = 10, current = 1 } = params;
                const offset = (current - 1) * pageSize;
                return { searchAllSlicesDetails: matches.slice(offset, offset + pageSize), count: matches.length };
            }
            case 'search/count': {
                const count = search(card, params).length;
                return { totalCount: count, countList: count ? [{ rankId: card.cardId, dbPath: card.dbPath, count }] : [] };
            }
            case 'search/slice':
                return search(card, params)[(params.index ?? 1) - 1] ?? {};
            case 'unit/flows': {
                if (!card || !details[card.cardId] ||
                    (params.rankId && params.rankId !== card.cardId) ||
                    (params.dbPath && params.dbPath !== card.dbPath)) return { unitAllFlows: [] };
                if (!flowIndexes.has(card)) flowIndexes.set(card, indexFlows(card, details[card.cardId]));
                return { unitAllFlows: flowIndexes.get(card)(params) };
            }
            case 'tableData/nameList':
                return { layers: [] };
            case 'systemView/overall': {
                const overall = details[card?.cardId]?.overall;
                // The exported report is the unfiltered whole-rank summary.
                if (!overall || params.startTime || params.endTime || params.customClassificationRules?.length)
                    return { data: [], count: 0 };
                const { current = 1, pageSize = 10 } = params;
                return { ...overall, pageSize, current, data: overall.data.slice((current - 1) * pageSize, current * pageSize) };
            }
            case 'unit/threads':
                return selectedThreads(card, params, inWindow);
            case 'query/all/same/operators/duration': {
                const { processes = [], metaTypeList = [], name, orderBy, order, current = 1, pageSize = 10 } = params;
                const rows = [];
                for (const { processId: pid, threads } of card?.processes ?? []) {
                    const tids = processes.find(process => process.pid === pid)?.tidList;
                    for (const { metaType, threadId: tid, slices, selectionRows } of threads) {
                        if (!tids?.includes(tid) || !metaTypeList.includes(metaType)) continue;
                        for (const row of selectionRows ?? slices.data) {
                            for (const slice of row) {
                                if (slice.name !== name || !inWindow(slice)) continue;
                                const { startTime: timestamp, duration, depth, id } = slice;
                                rows.push({ timestamp, duration, depth, id, tid, pid });
                            }
                        }
                    }
                }
                const key = orderBy === 'timestamp' ? 'timestamp' : 'duration';
                rows.sort((a, b) => (a[key] - b[key]) * (order === 'ascend' ? 1 : -1));
                return {
                    sameOperatorsDetails: rows.slice((current - 1) * pageSize, current * pageSize),
                    currentPage: current, pageSize, count: rows.length,
                };
            }
            default:
                return { error: { code: -1, message: '此查询需要本地 Profiler 服务。' } };
        }
    }

    return { query, replayEvents: events };
}
