import assert from 'node:assert/strict';
import test from 'node:test';
import { blockTop, buildFlowGraph, expandFlowPaths, selectedTableRows, sliceColorKey } from '../src/flow-lanes.js';

function buildRank(cardId) {
    const lane = (name, children, pid, tid) => ({
        name, children, isExpanded: false, isUnitVisible: true,
        metadata: { cardId, processId: pid, threadId: tid, metaType: pid },
        height: () => 20,
    });
    const stack = lane('Thread', undefined, 'PYTORCH_API', 'pytorch');
    stack.collapsible = true;
    stack.chart = { config: { isCollapse: true, rowHeight: 20 } };
    stack.collapseAction = () => { stack.chart.config.isCollapse = !stack.chart.config.isCollapse; };
    stack.height = () => stack.chart.config.isCollapse ? 25 : 100;
    const cpu = lane('Process', [lane('Process', [stack]), lane('Process', [])]);
    const task = lane('Thread', undefined, 'Ascend Hardware', '7');
    const device = lane('Process', [task]);
    const comm = lane('Process', [lane('Thread', undefined, 'HCCL', '120group')]);
    const card = lane('Card', [cpu, device, comm]);
    card.isExpanded = device.isExpanded = true;
    return { card, cpu, task, comm, stack };
}

const orderOptions = {
    preOrderFlatten: roots => roots.flatMap(unit => [
        unit, ...(unit.isExpanded ? orderOptions.preOrderFlatten(unit.children ?? []) : []),
    ]),
};
const points = [
    { rankId: 'sample/rank-0', metaType: 'PYTORCH_API', pid: 'PYTORCH_API', tid: 'pytorch' },
    { rankId: 'sample/rank-0', metaType: 'Ascend Hardware', pid: 'Ascend Hardware', tid: '7' },
    { rankId: 'sample/rank-0', metaType: 'HCCL', pid: 'HCCL', tid: '120group' },
];

test('node colors follow the native slice palette, keeping digits in operator names', () => {
    assert.equal(sliceColorKey('AI_CORE'), 'tealGreen');
    assert.equal(sliceColorKey('launch'), 'vividBlue');
    assert.equal(sliceColorKey('HcclBatchSendRecv'), 'amethystPurple');
    assert.equal(sliceColorKey('ProfilerStep#13'), 'tealGreen');
    assert.equal(sliceColorKey('ProfilerStep#14'), 'sunsetOrange');
});

test('an unlinked selection gets a single locatable node only when its detail arrives', () => {
    const params = { ...points[1], id: '3233', startTime: 818946440, depth: 0 };
    assert.equal(buildFlowGraph(params, []).points.size, 0);
    const graph = buildFlowGraph(params, [], { title: 'PROFILING_DISABLE', duration: 0 });
    assert.deepEqual(graph.ordered, [graph.selectedId]);
    assert.deepEqual(graph.edges, []);
    assert.deepEqual(graph.points.get(graph.selectedId), {
        ...params, name: 'PROFILING_DISABLE', timestamp: params.startTime, duration: 0,
    });
});

test('a list insert reads the full sorted result instead of the virtual window', () => {
    const rows = ['B', 'A', 'C'].map(title => ({ title, wallDuration: 1 }));
    const table = { memoizedProps: { dataSource: rows } };
    const viewport = { memoizedProps: { dataSource: rows.slice(1, 2) }, return: table };
    assert.equal(selectedTableRows({ __reactFiber$test: viewport }), rows);
    assert.equal(selectedTableRows(null), undefined);
});

test('expansion opens only flow paths on the matching rank and does not toggle an open stack', () => {
    const first = buildRank('sample/rank-0');
    const other = buildRank('sample/rank-1');
    const session = { units: [first.card, other.card], selectedUnits: [first.task] };
    expandFlowPaths(session, points);
    expandFlowPaths(session, points);
    assert.equal(first.cpu.isExpanded, true);
    assert.equal(first.cpu.children[0].isExpanded, true);
    assert.equal(first.stack.chart.config.isCollapse, false);
    assert.equal(first.cpu.children[1].isExpanded, false);
    assert.equal(first.comm.isExpanded, true);
    assert.equal(other.cpu.isExpanded || other.comm.isExpanded, false);
    assert.equal(session.selectedUnits[0], first.task);
});

test('only heights above the selection contribute to its scroll correction, including stack depth', () => {
    const { card, task, stack, cpu, comm } = buildRank('sample/rank-0');
    const model = { session: { units: [card] }, orderOptions };
    const before = blockTop(model, task, 0);
    expandFlowPaths(model.session, points);
    // Expanding the CPU branch adds two process headers and a five-deep stack.
    const added = 2 * 21 + 101;
    assert.equal(blockTop(model, task, 0) - before, added);
    assert.equal(blockTop(model, stack, 3) - blockTop(model, stack, 0), 60);
    comm.isExpanded = false;
    assert.equal(blockTop(model, task, 0) - before, added);
    cpu.isExpanded = false;
    assert.equal(blockTop(model, task, 0), before);
    assert.equal(blockTop(model, stack, 0), undefined);
});
