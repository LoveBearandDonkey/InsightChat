import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const url = new URL(process.argv[2] ?? 'http://127.0.0.1:57484/');
assert.equal(url.href, `${url.origin}/`);
assert.equal(url.protocol, 'http:');
assert.equal(url.hostname, '127.0.0.1');
const traceOutput = process.argv[3];
assert.ok(traceOutput, '指定 build-sample.js 生成的合成采集目录。');
const scratch = resolve(traceOutput);

async function get(path) {
    const response = await fetch(new URL(path, url), { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
    return response.json();
}

const { dataSource, importResult, language } = await get('config.json');
const { projectName } = dataSource;
assert.match(projectName, /^insight-public-trace-[a-f0-9]{32}$/);
const expected = JSON.parse(await readFile(join(scratch, 'diagnosis-sample.json'), 'utf8'));
const capture = await get('api/diagnosis');
assert.deepEqual({ ...capture, name: expected.name }, expected, 'The backend must be serving the synthetic sample');

async function query(command, params) {
    const response = await fetch(new URL('api/query', url), {
        method: 'POST', headers: { Origin: url.origin, 'Content-Type': 'application/json' },
        body: JSON.stringify({ module: 'timeline', command, params }), signal: AbortSignal.timeout(15000),
    });
    const result = await response.json();
    if (!response.ok || result.error) throw new Error(`${command}: ${result.error?.message ?? response.status}`);
    return result;
}

async function readEvents() {
    const response = await fetch(new URL('api/events', url), { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`api/events: HTTP ${response.status}`);
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    const events = [];
    let pending = '';
    const included = ['parse/success', 'allPagesSuccess'];
    try {
        while (!events.some(event => event.event === 'allPagesSuccess') ||
            events.filter(event => event.event === 'parse/success').length < capture.traces.length) {
            const { value, done } = await reader.read();
            if (done) throw new Error('Native event stream ended before parsing all ranks');
            const chunks = (pending + value).split('\n\n');
            pending = chunks.pop();
            for (const chunk of chunks) {
                const payload = chunk.split('\n').find(line => line.startsWith('data: '));
                if (!payload) continue;
                const event = JSON.parse(payload.slice(6));
                if (event.event === 'parse/fail') throw new Error('The native backend could not parse the sample');
                if (included.includes(event.event)) events.push(event);
            }
        }
    } finally {
        await reader.cancel();
    }
    return events;
}

const events = await readEvents();
const cards = [];
for (const { body } of events.filter(event => event.event === 'parse/success')) {
    const cardId = body.unit.metadata.cardId;
    const card = importResult.result.find(item => item.rankId === cardId);
    assert.ok(card?.result);
    card.cardName = cardId.match(/[\\/]rank(\d+)[\\/]trace_view\.json$/i)?.[1];
    assert.ok(card.cardName !== undefined);
    const dbPath = body.dbPath;
    const base = { cardId, rankId: cardId, dbPath, startTime: 0, endTime: body.maxTimeStamp, timePerPx: 1 };
    const processes = [];
    for (const process of body.unit.children) {
        const { processId, metaType } = process.metadata;
        const summary = await query('unit/threadTracesSummary', { ...base, processId, metaType, unitType: 'process' });
        const threads = [];
        for (const thread of process.children) {
            const { threadId, metaType: threadType } = thread.metadata;
            const slices = await query('unit/threadTraces', { ...base, processId, threadId, metaType: threadType });
            const details = {};
            for (const slice of slices.data.flat()) {
                details[slice.id] = await query('unit/threadDetail', {
                    ...base, pid: processId, tid: threadId, metaType: threadType,
                    id: slice.id, startTime: slice.startTime, depth: slice.depth,
                });
            }
            threads.push({ threadId, slices, details });
        }
        processes.push({ processId, summary, threads });
    }
    cards.push({ cardId, dbPath, processes });
}

const root = dataSource.dataPath[0];
function normalize(_key, value) {
    if (typeof value !== 'string') return value;
    return value.replaceAll(root, 'sample').replaceAll(projectName, 'sample').replaceAll('\\', '/');
}
const replay = { config: { dataSource: { ...dataSource, remote: 'sample', port: 0 }, importResult, language }, events, cards };
for (const event of replay.events) event.body.dataSource = replay.config.dataSource;
const content = JSON.stringify(replay, normalize, 2);
assert.doesNotMatch(content, /[A-Z]:[\\/]|127\.0\.0\.1|insight-public-trace-/i, 'Replay must contain public sample identifiers only');
await writeFile(join(scratch, 'replay-sample.json'), `${content}\n`);
