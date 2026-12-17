// Answer viewport queries from the native backend's export without a server on Pages.
export function createReplayBackend({ events, cards }) {
    const byRank = new Map(cards.map(card => [card.cardId, card]));
    const overlaps = (slice, start = -Infinity, end = Infinity) =>
        slice.startTime < end && slice.startTime + slice.duration >= start;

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
                        rankId: card.cardId, deviceId: card.cardId, dbPath: card.dbPath, metaType: lane?.metaType || 'TEXT',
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
        const card = byRank.get(params.cardId ?? params.rankId) ?? cards.find(card => card.dbPath === params.dbPath);
        const process = card?.processes.find(process => process.processId === (params.processId ?? params.pid));
        const thread = process?.threads.find(thread => thread.threadId === (params.threadId ?? params.tid));
        const inWindow = slice => overlaps(slice, params.startTime, params.endTime);

        switch (command) {
            case 'unit/threadTracesSummary':
                return { data: process?.summary.data.filter(inWindow) ?? [] };
            case 'unit/threadTraces': {
                const threads = params.threadIdList?.length
                    ? process?.threads.filter(thread => params.threadIdList.includes(thread.threadId)) ?? []
                    : thread ? [thread] : [];
                const maxDepth = Math.max(0, ...threads.map(thread => thread.slices.maxDepth));
                const data = Array.from({ length: maxDepth }, (_, depth) => threads
                    .flatMap(thread => thread.slices.data[depth] ?? []).filter(inWindow)
                    .sort((a, b) => a.startTime - b.startTime));
                return { maxDepth, currentMaxDepth: maxDepth, havePythonFunction: false, isLoading: false, data };
            }
            case 'unit/threadDetail':
                return thread?.details[params.id] ?? { emptyFlag: true, data: {} };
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
