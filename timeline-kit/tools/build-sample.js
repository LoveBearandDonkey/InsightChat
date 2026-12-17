import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { analyzeCapture } from '../src/diagnosis-analysis.js';

// Synthetic Ascend Trace events. Times are relative microseconds on a shared clock.
const processes = ['Overlap Analysis', 'Ascend Hardware', 'Communication', 'CANN', 'Python'];
const laneInfo = {
    compute: [1, 1, 'Computing'], comm: [1, 2, 'Communication'],
    exposure: [1, 3, 'Communication(Not Overlapped)'], free: [1, 4, 'Free'],
    device: [2, 1, 'Stream 1'], wait: [3, 1, 'Communication'], cann: [4, 1, 'Runtime API'],
    host: [5, 1, 'CPU'],
};
const tempRoot = await realpath(tmpdir());
const traceOutput = process.argv[2];
const scratch = traceOutput ? resolve(traceOutput) : await mkdtemp(join(tempRoot, 'timeline-sample-'));
if (traceOutput) await mkdir(scratch);

try {
    for (const rank of [0, 1]) {
        const directory = join(scratch, `rank${rank}`);
        await mkdir(directory);
        const trace = processes.map((name, index) => ({ ph: 'M', name: 'process_name', pid: index + 1, args: { name } }));
        for (const [pid, tid, name] of Object.values(laneInfo)) {
            trace.push({ ph: 'M', name: 'thread_name', pid, tid, args: { name } });
        }
        function add(kind, name, start, end, args, cat) {
            const [pid, tid] = laneInfo[kind];
            trace.push({ ph: 'X', name, ts: start, dur: end - start, pid, tid, args, cat });
        }
        for (let step = 0; step < 4; step++) {
            const start = step * 24000;
            const firstEnd = start + (step === 2 && rank === 0 ? 5000 : 6900 + rank * 300);
            const nextStart = start + (step === 2 && rank === 0 ? 9900 : 7300 + rank * 300);
            const nextEnd = start + 13500 + rank * 300;
            const commStart = start + 12100 + rank * 300;
            const commEnd = start + 16600 + rank * 700;
            const connection_id = 10 * rank + step;
            const next = step % 2 ? 'FlashAttention' : 'MatMul';

            add('host', 'Enqueue', start + 800, firstEnd - 120, undefined, 'enqueue');
            add('compute', 'Computing', start, firstEnd);
            add('device', 'RmsNorm', start, firstEnd);
            add('free', 'Free', firstEnd, nextStart);
            add('cann', 'Node@launch', nextStart - 240, nextStart, { connection_id, item_id: next });
            add('compute', 'Computing', nextStart, nextEnd);
            add('device', next, nextStart, nextEnd, { connection_id });
            add('comm', 'Communication', commStart, commEnd);
            add('exposure', 'Communication(Not Overlapped)', nextEnd, commEnd);
            if (step === 2 && rank === 0) add('wait', 'Notify_Wait', commStart, commStart + 1800);
            add('compute', 'Computing', commEnd, start + 24000);
            add('device', 'AdamW', commEnd, start + 24000);
        }
        await writeFile(join(directory, 'trace_view.json'), JSON.stringify({ traceEvents: trace }));
        await writeFile(join(directory, 'communication.json'), '{}');
    }

    const capture = await analyzeCapture(scratch, true);
    if (capture.error || !capture.findings.length) throw new Error(capture.error ?? '合成采集缺少诊断标注。');
    capture.name = 'Ascend 合成训练采集';
    const file = new URL('../sample/capture.json', import.meta.url);
    await mkdir(new URL('.', file), { recursive: true });
    await writeFile(file, `${JSON.stringify(capture, null, 2)}\n`);
} finally {
    if (!traceOutput && dirname(scratch) === tempRoot) await rm(scratch, { recursive: true, force: true });
}
