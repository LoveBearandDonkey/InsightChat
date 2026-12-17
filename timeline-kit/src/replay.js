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

export function createReplayBackend({ events, cards }) {
    for (const { processes } of cards) {
        for (const { threads } of processes) {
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
    }
    const byRank = new Map(cards.map(card => [card.cardId, card]));
    const byDatabase = new Map(cards.map(card => [card.dbPath, card]));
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
            case 'unit/flows':
                return { unitAllFlows: [] };
            case 'tableData/nameList':
                return { layers: [] };
            case 'systemView/overall':
                return { data: [], count: 0 };
            case 'unit/threads':
                return { emptyFlag: true, data: [] };
            default:
                return { error: { code: -1, message: '此查询需要本地 Profiler 服务。' } };
        }
    }

    return { query, replayEvents: events };
}
