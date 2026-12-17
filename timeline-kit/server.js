import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { cp, lstat, mkdir, mkdtemp, readFile, realpath, rename, rm, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createConnection, createServer as createTcpServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { Worker } from 'node:worker_threads';
import { connectProfiler } from './src/profiler.js';

const kitRoot = dirname(fileURLToPath(import.meta.url));
const host = '127.0.0.1';
const launchFile = join(kitRoot, 'timeline.local.json');
const workloadFiles = new Map(['training', 'inference'].map(name => [name, join(kitRoot, `timeline.${name}.local.json`)]));
const mimeTypes = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json',
    '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
};

function isInside(root, path) {
    const entry = relative(root, path);
    return entry !== '' && entry !== '..' && !entry.startsWith(`..${sep}`) && !isAbsolute(entry);
}

async function removeTemporaryDirectory(parent, path) {
    if (!isInside(resolve(parent), resolve(path))) throw new Error('临时目录路径无效');
    await rm(path, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
}

function findInsightRoot(override) {
    const candidates = override ? [override] : [
        process.env.MSINSIGHT_HOME,
        process.env.ProgramFiles && join(process.env.ProgramFiles, 'MindStudio Insight'),
        'D:\\MindStudio Insight',
    ];
    const installation = candidates.find(candidate => candidate && existsSync(join(candidate, 'resources', 'profiler', 'server', 'profiler_server.exe')));
    if (!installation) throw new Error('找不到 MindStudio Insight 安装目录，请用 --insight-root 指定');
    return resolve(installation, 'resources', 'profiler');
}

async function prepareTimeline(profilerRoot) {
    const original = join(profilerRoot, 'frontend', 'plugins', 'Timeline');
    const [index, manifest] = await Promise.all([
        readFile(join(original, 'index.html')),
        readFile(join(original, 'asset-manifest.json')),
    ]);
    const version = createHash('sha256').update(index).update(manifest).digest('hex').slice(0, 16);
    const vendor = join(kitRoot, 'vendor');
    const copied = join(vendor, version);
    if (existsSync(copied)) return copied;
    await mkdir(vendor, { recursive: true });
    const incoming = await mkdtemp(join(vendor, 'copy-'));
    try {
        await cp(original, incoming, { recursive: true });
        try {
            await rename(incoming, copied);
        } catch (error) {
            if (!existsSync(copied)) throw error;
        }
    } finally {
        await removeTemporaryDirectory(vendor, incoming);
    }
    return copied;
}

async function copyProfile(input, scratch) {
    const source = await realpath(input);
    if (!basename(source) || isInside(source, scratch)) throw new Error('请选择采集目录或 Trace 文件');
    const path = join(scratch, 'input', basename(source));
    await cp(source, path, {
        recursive: true,
        filter: async (file) => {
            const info = await lstat(file);
            if (info.isSymbolicLink()) throw new Error(`采集目录含符号链接，无法安全复制：${file}`);
            return !file.endsWith('.db-shm');
        },
    });
    return path;
}

async function listen(server, port = 0) {
    return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, host, () => resolve(server.address().port));
    });
}

async function availablePort() {
    // The native Profiler only accepts ports in the 9000–9100 range.
    for (let port = 9050; port <= 9100; port++) {
        const probe = createTcpServer();
        try {
            await listen(probe, port);
        } catch (error) {
            if (error.code !== 'EADDRINUSE' && error.code !== 'EACCES') throw error;
            continue;
        }
        await new Promise((resolve, reject) => probe.close(error => error ? reject(error) : resolve()));
        return port;
    }
    throw new Error('9050–9100 端口均不可用');
}

function canConnect(port) {
    return new Promise(resolve => {
        const connection = createConnection({ host, port });
        const finish = (value) => {
            connection.destroy();
            resolve(value);
        };
        connection.once('connect', () => finish(true));
        connection.once('error', () => finish(false));
        connection.setTimeout(300, () => finish(false));
    });
}

async function waitForBackend(backend, port) {
    for (let attempt = 0; attempt < 100; attempt++) {
        if (backend.exitCode !== null) throw new Error(`Profiler 启动失败（退出码 ${backend.exitCode}）`);
        if (await canConnect(port)) return;
        await delay(100);
    }
    throw new Error('等待本地 Profiler 启动超时');
}

function json(response, status, body) {
    response.writeHead(status, { 'Content-Type': mimeTypes['.json'], 'Cache-Control': 'no-store' });
    response.end(JSON.stringify(body));
}

async function publishLaunchUrl(url, file = launchFile) {
    const content = JSON.stringify({ url, pid: process.pid });
    const temporary = `${file}.${process.pid}.tmp`;
    try {
        await writeFile(temporary, content, 'utf8');
        await rename(temporary, file);
    } finally {
        await rm(temporary, { force: true });
    }
    return async () => {
        const current = await readFile(file, 'utf8').catch((error) => {
            if (error.code !== 'ENOENT') throw error;
        });
        if (current === content) await rm(file, { force: true });
    };
}

async function listCaptures(workload, origin) {
    if (!workload) return [];
    const captures = await Promise.all([...workloadFiles].map(async ([name, file]) => {
        if (name === workload) return { workload: name, url: `${origin}/` };
        try {
            const { url } = JSON.parse(await readFile(file, 'utf8'));
            const target = new URL(url);
            if (target.protocol !== 'http:' || target.hostname !== host || !target.port || url !== `${target.origin}/`) return;
            const response = await fetch(new URL('timeline.local.json', target), {
                signal: AbortSignal.timeout(400), redirect: 'error',
            });
            if (!response.ok) return;
            const identity = await response.json();
            if (identity.workload === name && identity.url === url) return { workload: name, url };
        } catch {
            // The other preview may have stopped or left an old registration behind.
        }
    }));
    return captures.filter(Boolean);
}

async function query(request, response, profiler, origin) {
    if (request.method !== 'POST' || request.headers.origin !== origin) {
        json(response, 403, { error: { code: -1, message: '无效请求来源' } });
        return;
    }
    try {
        const chunks = [];
        let size = 0;
        for await (const chunk of request) {
            size += chunk.length;
            if (size > 1024 * 1024) throw new Error('请求体过大');
            chunks.push(chunk);
        }
        const { module, command, params } = JSON.parse(Buffer.concat(chunks));
        const result = await profiler.request(module, command, params);
        const body = result.result && result.body !== undefined ? result.body : {
            error: result.error ?? { code: -1, message: result.message ?? 'Profiler 请求失败' },
        };
        json(response, 200, body);
    } catch (error) {
        json(response, 400, { error: { code: -1, message: error.message } });
    }
}

const kitEntries = new Set([
    '/', '/index.html', '/src/main.js', '/src/render.js',
    '/diagnosis.html', '/src/diagnosis.css', '/src/diagnosis.js',
    '/src/msds/tokens.css', '/src/msds/calculate.css', '/src/msds/chase.css', '/src/msds/buttons.css',
]);

function serve(vendor, config, profiler, capturePath, alignedClocks) {
    let diagnosis;
    return createServer(async (request, response) => {
        const authority = `${host}:${request.socket.localPort}`;
        if (request.headers.host !== authority) {
            response.writeHead(403).end();
            return;
        }
        try {
            const pathname = decodeURIComponent(new URL(request.url, `http://${host}`).pathname);
            if (pathname === '/timeline.local.json') {
                json(response, 200, { url: `http://${authority}/`, workload: config.workload });
                return;
            }
            if (pathname === '/config.json') {
                const captures = await listCaptures(config.workload, `http://${authority}`);
                json(response, 200, { ...config, captures });
                return;
            }
            if (pathname === '/api/query') {
                await query(request, response, profiler, `http://${authority}`);
                return;
            }
            if (pathname === '/api/diagnosis' && request.method === 'GET') {
                diagnosis ??= new Promise((resolve, reject) => {
                    const worker = new Worker(new URL('./src/diagnosis-analysis.js', import.meta.url), {
                        workerData: { path: capturePath, alignedClocks },
                    });
                    worker.once('message', resolve);
                    worker.once('error', reject);
                    worker.once('exit', code => reject(new Error(`诊断进程已退出（${code}）`)));
                }).catch(error => ({ error: error.message }));
                json(response, 200, await diagnosis);
                return;
            }
            if (pathname === '/api/events') {
                response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
                response.flushHeaders();
                const lastEvent = Number.parseInt(request.headers['last-event-id'] ?? '0', 10);
                const unsubscribe = profiler.subscribe((event, id) => {
                    response.write(`id: ${id}\ndata: ${JSON.stringify(event)}\n\n`);
                }, lastEvent > 0 ? lastEvent : 0);
                response.once('close', unsubscribe);
                return;
            }
            if (pathname === '/favicon.ico') {
                response.writeHead(204).end();
                return;
            }
            const vendorPrefix = '/vendor/Timeline/';
            const sharedAvatar = pathname === '/src/pic/icon/agentAvatar.png';
            const root = pathname.startsWith(vendorPrefix) ? vendor : sharedAvatar ? dirname(kitRoot) : kitRoot;
            const path = resolve(root, pathname.startsWith(vendorPrefix) ? pathname.slice(vendorPrefix.length) : `.${pathname === '/' ? '/index.html' : pathname}`);
            if (!isInside(root, path) || (root === kitRoot && !kitEntries.has(pathname)) || !(await stat(path)).isFile()) {
                response.writeHead(404).end();
                return;
            }
            response.writeHead(200, { 'Content-Type': mimeTypes[extname(path)] ?? 'application/octet-stream' });
            createReadStream(path).on('error', error => response.destroy(error)).pipe(response);
        } catch {
            response.writeHead(404).end();
        }
    });
}

async function main() {
    const { values } = parseArgs({ options: {
        run: { type: 'string' }, 'insight-root': { type: 'string' },
        lang: { type: 'string', default: 'zhCN' }, dark: { type: 'boolean' },
        'keep-launch-url': { type: 'boolean' }, 'aligned-clocks': { type: 'boolean' },
        port: { type: 'string', default: '0' }, workload: { type: 'string' },
    } });
    if (!values.run) throw new Error('用法：node server.js --run "<采集目录或 trace_view.json>" [--insight-root "<Insight 安装目录>"]');
    if (!['zhCN', 'enUS'].includes(values.lang)) throw new Error('--lang 仅支持 zhCN 或 enUS');
    if (values.workload !== undefined && !workloadFiles.has(values.workload)) {
        throw new Error('--workload 仅支持 training 或 inference');
    }
    const httpPort = Number(values.port);
    if (!/^\d+$/.test(values.port) || httpPort > 65535) throw new Error('--port 须为 0–65535 的整数');
    const profilerRoot = findInsightRoot(values['insight-root']);
    const vendor = await prepareTimeline(profilerRoot);
    const tempParent = await realpath(tmpdir());
    const scratch = await mkdtemp(join(tempParent, 'msinsight-timeline-'));
    let backend;
    let backendClosed;
    let frontend;
    let profiler;
    const removeRegistrations = [];
    let shuttingDown = false;

    async function stop() {
        if (shuttingDown) return;
        shuttingDown = true;
        frontend?.close();
        frontend?.closeAllConnections();
        profiler?.close();
        if (backend) {
            backend.kill();
            await backendClosed;
        }
        await removeTemporaryDirectory(tempParent, scratch);
        await Promise.all(removeRegistrations.map(remove => remove()));
    }

    for (const signal of ['SIGINT', 'SIGTERM']) {
        process.once(signal, () => stop().catch(reportError));
    }

    try {
        const dataPath = await copyProfile(values.run, scratch);
        const logs = join(scratch, 'logs');
        await mkdir(logs);
        const port = await availablePort();
        const binaries = join(profilerRoot, 'server');
        backend = spawn(join(binaries, 'profiler_server.exe'), [
            `--wsPort=${port}`, `--wsHost=${host}`, `--logPath=${logs}`,
        ], { cwd: binaries, windowsHide: true, stdio: ['ignore', 'ignore', 'inherit'] });
        backendClosed = new Promise(resolve => backend.once('close', resolve));
        await Promise.race([
            waitForBackend(backend, port),
            new Promise((_, reject) => backend.once('error', reject)),
        ]);
        const projectName = basename(dataPath);
        const dataSource = { remote: host, port, projectName, dataPath: [dataPath], projectPath: [dataPath] };
        profiler = await connectProfiler(`ws://${host}:${port}`, dataSource);
        console.log(`正在识别采集文件：${values.run}`);
        const response = await profiler.request('timeline', 'import/action', {
            projectName, path: [dataPath], projectAction: 1, isConflict: false,
        }, 300000);
        const importResult = response.body;
        if (!importResult?.result?.some(card => card.result)) {
            throw new Error(response.error?.message ?? response.message ?? '未识别到可解析的 Timeline 数据');
        }
        frontend = serve(vendor, {
            dataSource: { ...dataSource, children: importResult.children ?? [] }, importResult,
            language: values.lang, dark: values.dark ?? true, workload: values.workload,
        }, profiler, dataPath, values['aligned-clocks'] ?? false);
        backend.once('exit', (code) => {
            if (shuttingDown) return;
            console.error(`Profiler 服务已退出（${code}），日志目录：${logs}`);
            process.exitCode = 1;
        });
        const url = `http://${host}:${await listen(frontend, httpPort)}/`;
        if (values.workload) removeRegistrations.push(await publishLaunchUrl(url, workloadFiles.get(values.workload)));
        if (!values['keep-launch-url']) removeRegistrations.push(await publishLaunchUrl(url));
        console.log(`Timeline: ${url}`);
        console.log(`诊断全景: ${url}#view=diagnosis`);
        console.log(`Profiler 日志：${logs}`);
    } catch (error) {
        await stop();
        throw error;
    }
}

function reportError(error) {
    console.error(error.message);
    process.exitCode = 1;
}

main().catch(reportError);
