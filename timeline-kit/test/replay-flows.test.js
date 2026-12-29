import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createReplayBackend } from '../src/replay.js';

const sample = name => JSON.parse(readFileSync(new URL('../sample/' + name + '.json', import.meta.url), 'utf8'));
const { cards, events } = sample('replay');
const details = sample('details');
const replay = createReplayBackend({ cards, events, details });
const query = params => replay.query('timeline', { command: 'unit/flows', params }).unitAllFlows;
const task = (id, tid = '2', rankId = 'sample/rank-0') => ({
    rankId, pid: 'Ascend Hardware', metaType: 'Ascend Hardware', tid, id,
});
const torch = id => ({
    rankId: 'sample/rank-0', pid: '14735581824440815', metaType: 'PYTORCH_API', tid: 'pytorch', id,
});

test('all four ranks reference existing events in the same capture', () => {
    assert.equal(cards.length, 4);
    for (const { cardId, processes } of cards) {
        const ids = new Set();
        for (const { threads } of processes) {
            for (const { metaType, threadId, slices } of threads) {
                if (metaType === 'HCCL' && !threadId.endsWith('group')) continue;
                for (const row of slices.data) for (const { id } of row) ids.add(metaType + '/' + id);
            }
        }
        const check = (type, id) => assert.ok(ids.has(type + '/' + id), cardId + ' missing ' + type + '/' + id);
        const { dispatch, pairs, planes } = details[cardId];
        assert.ok(dispatch.length && pairs.length);
        for (const [, cpu, cann, tasks, comm] of dispatch) {
            if (cpu != null) check('PYTORCH_API', cpu);
            if (cann != null) check('CANN_API', cann);
            for (const id of tasks) check('Ascend Hardware', id);
            if (comm != null) check('HCCL', comm);
        }
        for (const [, from, to] of pairs) {
            check('PYTORCH_API', from);
            check('PYTORCH_API', to);
        }
        for (const plane of Object.values(planes)) {
            for (const [id] of plane) check('Ascend Hardware', id);
        }
    }
});

test('a device task links to CANN and PyTorch and can be located from either end', () => {
    const groups = query(task('1'));
    assert.deepEqual(groups.map(group => group.cat), ['HostToDevice', 'async_npu']);
    const [launch, op] = groups.map(group => group.flows[0]);
    assert.equal(launch.id, '33190');
    assert.equal(launch.from.name, 'launch');
    assert.equal(op.from.name, 'aclnnInplaceZero');
    assert.equal(op.to.timestamp, 393640);
    assert.equal(op.to.duration, 1892920);
    assert.deepEqual(query(launch.from), groups);
    assert.deepEqual(query(op.from), groups);
    assert.deepEqual(query(op.to), groups);
    const other = query(task('1', '2', 'sample/rank-1'))[0].flows[0];
    assert.equal(other.id, '37273');
    assert.equal(other.to.timestamp, 631830);
    assert.deepEqual(query({ ...op.to, dbPath: other.to.dbPath }), []);
    assert.deepEqual(query({ ...op.to, rankId: 'unknown' }), []);
});

test('multiple device tasks in a launch retain the clicked endpoint', () => {
    const edge = query(task('50'))[0].flows[0];
    assert.equal(edge.id, '33736');
    assert.equal(edge.to.id, '50');
    assert.equal(query(edge.from)[0].flows[0].to.id, '49');
});

test('HCCL group operations and device tasks share upstream operators', () => {
    const groups = query(task('1018', '7'));
    assert.equal(groups.length, 2);
    for (const group of groups) {
        assert.deepEqual(group.flows.map(edge => edge.to.name), ['SDMA', 'hcom_batchSendRecv__128_4_1']);
    }
    const comm = groups[0].flows[1].to;
    assert.equal(comm.tid, '120group');
    assert.deepEqual(query(comm)[0].flows.map(edge => edge.to.id), ['1017', '7']);
    assert.deepEqual(query({ ...comm, tid: '120' }), []);
});

test('PyTorch queue and forward/backward pairs preserve direction and skip unlinked events', () => {
    for (const [id, cat, target] of [['1', 'async_task_queue', '2729'], ['5517', 'fwdbwd', '14739']]) {
        const groups = query(torch(id));
        assert.equal(groups[0].cat, cat);
        assert.equal(groups[0].flows[0].to.id, target);
        assert.deepEqual(query(groups[0].flows[0].to), groups);
    }
    assert.deepEqual(query(torch('5458')), []);
    assert.deepEqual(query(task('1', '7')), []);
});

test('a range selection uses all events and lists individual occurrences in duration order', () => {
    const params = { rankId: 'sample/rank-0', startTime: 16940892, endTime: 235478410, metadataList: [task('1')] };
    const { data } = replay.query('timeline', { command: 'unit/threads', params });
    assert.equal(data.length, 23);
    assert.equal(data.reduce((n, row) => n + row.occurrences, 0), 882);
    const row = data.find(group => group.title === 'RmsNorm');
    assert.equal(row.wallDuration, 3366040);
    const { sameOperatorsDetails, count } = replay.query('timeline', {
        command: 'query/all/same/operators/duration',
        params: { ...params, ...row, name: row.title, orderBy: 'duration', order: 'descend', pageSize: 1 },
    });
    assert.equal(count, 104);
    assert.deepEqual(sameOperatorsDetails.map(event => [event.id, event.duration]), [['813', 45420]]);
    const cpu = replay.query('timeline', {
        command: 'unit/threads', params: { ...params, metadataList: [torch('1')], startDepth: '0', endDepth: '0' },
    });
    assert.equal(cpu.data.length, 1);
    assert.equal(cpu.data[0].selfTime, 731280600);
});

test('HCCL selection counts tasks omitted from the sampled plane preview', () => {
    const { data } = replay.query('timeline', {
        command: 'unit/threads', params: {
            rankId: 'sample/rank-0', startTime: 0, endTime: 900000000,
            metadataList: [{ pid: 'HCCL', tid: '116_0', metaType: 'HCCL' }],
        },
    });
    assert.equal(data.length, 4);
    assert.equal(data.reduce((n, row) => n + row.occurrences, 0), 28);
});

test('the system view shows the requested rank and never substitutes full totals for a filtered view', () => {
    const overall = params => replay.query('timeline', { command: 'systemView/overall', params });
    const totals = cards.map(({ cardId }) => overall({ rankId: cardId }).data.find(row => row.name === 'E2E Time').totalTime);
    assert.equal(new Set(totals).size, 4);
    assert.equal(overall({ rankId: 'sample/rank-0' }).count, 4);
    assert.equal(overall({ rankId: 'sample/rank-0', endTime: 5000 }).count, 0);
});
