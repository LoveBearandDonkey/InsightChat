export async function connectProfiler(url, dataSource) {
    const socket = new WebSocket(url);
    const pending = new Map();
    const events = [];
    const subscribers = new Set();
    let requestId = 0;

    function publish(event, body) {
        const entry = { event, body };
        events.push(entry);
        for (const send of subscribers) send(entry);
    }

    socket.addEventListener('message', ({ data }) => {
        if (typeof data !== 'string' || data.startsWith('Content-Length')) return;
        const message = JSON.parse(data);
        if (message.type === 'response') {
            const reply = pending.get(message.requestId);
            if (!reply) return;
            clearTimeout(reply.timer);
            pending.delete(message.requestId);
            reply.resolve(message);
        } else if (message.event) {
            publish(message.event, { ...message.body, dataSource });
        }
    });

    let heartbeat;
    socket.addEventListener('close', () => {
        clearInterval(heartbeat);
        const error = new Error('Profiler 服务已断开');
        for (const { reject, timer } of pending.values()) {
            clearTimeout(timer);
            reject(error);
        }
        pending.clear();
        publish('kit/closed', { message: error.message });
    });

    await new Promise((resolve, reject) => {
        socket.addEventListener('open', resolve, { once: true });
        socket.addEventListener('close', () => reject(new Error('无法连接本地 Profiler 服务')), { once: true });
    });

    function request(moduleName, command, params = {}, timeoutMs = 60000) {
        if (socket.readyState !== WebSocket.OPEN) return Promise.reject(new Error('Profiler 服务未连接'));
        const id = requestId++;
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                pending.delete(id);
                reject(new Error(`${command} 请求超时`));
            }, timeoutMs);
            pending.set(id, { resolve, reject, timer });
            socket.send(JSON.stringify({
                id, type: 'request', moduleName, command, params,
                projectName: dataSource.projectName, fileId: params.dbPath ?? '',
            }));
        });
    }

    function heartCheck() {
        request('global', 'heartCheck', {}, 10000).catch(() => {});
    }
    heartCheck();
    heartbeat = setInterval(heartCheck, 30000);

    return {
        request,
        subscribe(send, startAt = 0) {
            events.slice(startAt).forEach((event, index) => send(event, startAt + index + 1));
            const listener = event => send(event, events.length);
            subscribers.add(listener);
            return () => subscribers.delete(listener);
        },
        close: () => socket.close(),
    };
}
