const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const { DatabaseSync } = require("node:sqlite");
const { readTrainingFlows } = require("./training-flows.cjs");
const endpoint = new URL(process.argv[2] ?? "http://127.0.0.1:8623/");
assert.equal(endpoint.protocol, "http:");
assert.equal(endpoint.hostname, "127.0.0.1");
assert.equal(endpoint.href, `${endpoint.origin}/`);
const base = endpoint.origin;
async function get(endpoint) {
  const result = await fetch(base + "/" + endpoint, {
    signal: AbortSignal.timeout(30000),
  });
  assert.ok(result.ok);
  return result.json();
}
async function query(command, params) {
  const res = await fetch(base + "/api/query", {
    method: "POST",
    headers: { Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify({ module: "timeline", command, params }),
    signal: AbortSignal.timeout(30000),
  });
  const payload = await res.json();
  if (!res.ok || payload.error)
    throw Error(command + " " + payload.error?.message);
  return payload;
}
async function readEvents() {
  const response = await fetch(base + "/api/events", {
    signal: AbortSignal.timeout(20000),
  });
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  const events = [];
  let pending = "";
  try {
    while (
      events.filter((e) => e.event === "parse/success").length < 4 ||
      !events.some((e) => e.event === "allPagesSuccess")
    ) {
      const { value, done } = await reader.read();
      if (done) throw Error("stream closed");
      const chunks = (pending + value).split("\n\n");
      pending = chunks.pop();
      for (const chunk of chunks) {
        const payload = chunk
          .split("\n")
          .find((line) => line.startsWith("data: "));
        if (!payload) continue;
        const event = JSON.parse(payload.slice(6));
        if (["parse/success", "allPagesSuccess"].includes(event.event))
          events.push(event);
      }
    }
  } finally {
    await reader.cancel();
  }
  return events;
}
function walk(tree, isRoot = false) {
  return tree.children.flatMap((node) => [{ node, isRoot }, ...walk(node)]);
}
async function pool(items, work, limit = 6) {
  let position = 0;
  const results = [];
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      for (let i = position++; i < items.length; i = position++)
        results[i] = await work(items[i]);
    }),
  );
  return results;
}
function buildRows(event) {
  const jobs = [];
  const keys = new Set();
  for (const { node, isRoot } of walk(event.body.unit, true)) {
    const { metadata, type } = node;
    if (!metadata) continue;
    if (type === "thread" || type === "counter") {
      const key = [
        type,
        metadata.processId,
        metadata.threadId,
        metadata.metaType,
        metadata.dbPath,
      ].join("|");
      if (keys.has(key)) continue;
      keys.add(key);
      jobs.push({ type, metadata });
    }
    if (
      (type === "process" || type === "label") &&
      (isRoot || metadata.metaType === "CANN_API") &&
      node.children.some((child) => child.type !== "counter")
    ) {
      const key = [
        type,
        metadata.processId,
        metadata.metaType,
        metadata.dbPath,
      ].join("|");
      if (keys.has(key)) continue;
      keys.add(key);
      jobs.push({ type: "summary", unitType: type, metadata });
    }
  }
  return jobs;
}

const laneKey = (pid, tid, metaType) => `${pid}|${tid}|${metaType}`;

async function readSliceIndex(rankId, dbPath) {
  const params = {
    rankId,
    dbPath,
    pageSize: 1000,
    searchContent: "",
    metadataList: [],
    isMatchCase: true,
    isMatchExact: false,
    orderBy: "timestamp",
    order: "ascend",
  };
  const first = await query("search/all/slices", { ...params, current: 1 });
  const pages = Math.ceil(first.count / params.pageSize);
  const remaining = await pool(
    Array.from({ length: Math.max(0, pages - 1) }, (_, i) => i + 2),
    (current) => query("search/all/slices", { ...params, current }),
    1, // Concurrent full-text pages can disconnect the 26.0.0 Profiler service.
  );
  const rows = [first, ...remaining].flatMap(
    (page) => page.searchAllSlicesDetails,
  );
  assert.equal(rows.length, first.count, "Incomplete native slice index");

  const lanes = new Map();
  for (const slice of rows) {
    const key = laneKey(slice.pid, slice.tid, slice.metaType);
    if (!lanes.has(key)) lanes.set(key, new Map());
    const lane = lanes.get(key);
    assert.ok(!lane.has(slice.id), "Duplicate slice ID in the native index");
    lane.set(slice.id, slice);
  }
  return lanes;
}

function readOverlapTracks(dbPath, globalStart) {
  const database = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const statement = database.prepare(
      "SELECT id, type, startNs, endNs FROM OVERLAP_ANALYSIS ORDER BY startNs, id",
    );
    statement.setReadBigInts(true);
    const tracks = new Map();
    const names = [
      "Computing",
      "Communication",
      "Communication(Not Overlapped)",
      "Free",
    ];
    for (const { id, type, startNs, endNs } of statement.iterate()) {
      const threadId = String(type);
      const startTime = Number(startNs - globalStart);
      const endTime = Number(endNs - globalStart);
      if (!tracks.has(threadId)) tracks.set(threadId, []);
      tracks
        .get(threadId)
        .push({
          id: String(id),
          name: names[Number(type)],
          threadId,
          startTime,
          endTime,
          duration: endTime - startTime,
          depth: 0,
          cname: "",
        });
    }
    return tracks;
  } finally {
    database.close();
  }
}

function expandTrack(slices, indexed, overlap) {
  let rows = overlap;
  if (indexed) {
    const colors = new Map(
      slices.data.flat().map((slice) => [slice.id, slice.cname]),
    );
    rows = [...indexed.values()].map(
      ({ id, name, tid, timestamp, duration, depth }) => ({
        id,
        name,
        threadId: tid,
        startTime: timestamp,
        endTime: timestamp + duration,
        duration,
        depth,
        cname: colors.get(id) ?? "",
      }),
    );
  }
  if (!rows) return slices;

  const data = [];
  for (const slice of rows) (data[slice.depth] ??= []).push(slice);
  return {
    ...slices,
    maxDepth: Math.max(slices.maxDepth, data.length),
    currentMaxDepth: data.length,
    data: Array.from(data, (depth) => depth ?? []),
  };
}

(async () => {
  const [native, capture, events] = await Promise.all([
    get("config.json"),
    get("api/diagnosis"),
    readEvents(),
  ]);
  const { dataSource, importResult, language } = native;
  assert.deepEqual(importResult.result.map((c) => c.cardName).sort(), [
    "0",
    "1",
    "2",
    "3",
  ]);
  assert.deepEqual(
    capture.traces.map((c) => c.rank),
    ["0", "1", "2", "3"],
  );
  const sourceRoot = dataSource.dataPath[0];
  const hosts = new Set();
  const identifiers = importResult.result.flatMap((card) => {
    if (card.host) hosts.add(card.host);
    if (card.rankId.replace(/ \d+$/, "") !== card.rankId)
      hosts.add(card.rankId.replace(/ \d+$/, ""));
    return [[card.rankId, "sample/rank-" + card.cardName]];
  });
  const globalStart = BigInt(
    events.find((e) => e.event === "allPagesSuccess").body.minTime,
  );
  const config = {
    dataSource: {
      ...dataSource,
      remote: "sample",
      port: 0,
      projectName: "Training capture",
    },
    importResult,
    language,
  };
  const summaryCount = {};
  const threadCount = {};
  const counterCount = {};
  const cards = [];
  const details = {};
  for (const event of events.filter((e) => e.event === "parse/success")) {
    const b = event.body;
    const cardId = b.unit.metadata.cardId;
    const cardSpec = importResult.result.find((c) => c.rankId === cardId);
    const startTime = 0,
      endTime = b.maxTimeStamp,
      timePerPx = 1;
    const index = await readSliceIndex(cardId, b.dbPath);
    const overlaps = readOverlapTracks(b.dbPath, globalStart);
    details["sample/rank-" + cardSpec.cardName] = {
      ...readTrainingFlows(b.dbPath),
      overall: await query("systemView/overall", {
        rankId: cardId, dbPath: b.dbPath, pageSize: 10, current: 1,
        startTime: 0, endTime: 0, customClassificationRules: [],
      }),
    };
    const exportedKeys = new Set();
    const jobs = buildRows(event);
    const errors = [];
    const replies = await pool(jobs, async (job) => {
      const { metadata: m, type, unitType } = job;
      const dbPath = m.dbPath || b.dbPath;
      const { processId, threadId, threadName, metaType } = m;
      const params = {
        rankId: cardId,
        cardId,
        dbPath,
        processId,
        threadId,
        metaType,
        startTime,
        endTime,
        timePerPx,
      };
      try {
        if (type === "summary") {
          const summary = await query("unit/threadTracesSummary", {
            ...params,
            unitType,
          });
          return { type, processId, metaType, unitType, summary };
        }
        if (type === "counter") {
          const { data } = await query("unit/counter", {
            ...params,
            pid: processId,
            threadName,
          });
          return { type, processId, metaType, threadId, data };
        }
        const preview = await query("unit/threadTraces", {
          ...params,
          isFilterPythonFunction: false,
          isHideFlagEvents: false,
        });
        const key = laneKey(processId, threadId, metaType);
        const indexed = index.get(key);
        if (indexed) exportedKeys.add(key);
        const slices = expandTrack(
          preview,
          indexed,
          metaType === "OVERLAP_ANALYSIS" ? overlaps.get(threadId) : undefined,
        );
        return { type, processId, metaType, threadId, slices, details: {} };
      } catch (e) {
        errors.push({ type, metaType, error: e.message });
      }
    });
    const processes = new Map();
    const summaries = [],
      counters = [];
    assert.deepEqual(
      errors,
      [],
      `Rank ${cardSpec.cardName} has incomplete native data`,
    );
    assert.deepEqual(
      [...index.keys()].filter((key) => !exportedKeys.has(key)),
      [],
      `Rank ${cardSpec.cardName} has indexed events missing from exported lanes`,
    );
    for (const row of replies) {
      const { type, ...item } = row;
      if (type === "summary") summaries.push(item);
      else if (type === "counter") counters.push(item);
      else {
        const group = processes.get(item.processId) ?? {
          processId: item.processId,
          threads: [],
        };
        group.threads.push(item);
        processes.set(item.processId, group);
      }
    }
    b.startTime = String(BigInt(b.startTime) - globalStart);
    b.dataSource = config.dataSource;
    cards.push({
      cardId,
      dbPath: b.dbPath,
      processes: [...processes.values()],
      summaries,
      counters,
    });
    summaryCount[cardSpec.cardName] = summaries.length;
    threadCount[cardSpec.cardName] = replies
      .filter((row) => row?.type === "thread")
      .reduce((n, row) => n + row.slices.data.flat().length, 0);
    counterCount[cardSpec.cardName] = counters.length;
    console.log(
      "Rank",
      cardSpec.cardName,
      "jobs",
      jobs.length,
      "summaries",
      summaries.length,
      "events",
      threadCount[cardSpec.cardName],
      "counter lanes",
      counters.length,
      "errors",
      errors.length,
      errors.slice(0, 5),
    );
  }
  for (const e of events) {
    if (e.event === "allPagesSuccess") e.body.minTime = "0";
    e.body.dataSource = config.dataSource;
  }
  const usOrigin = Number(globalStart) / 1000;
  for (const trace of capture.traces)
    trace.originUs = trace.originUs - usOrigin;
  capture.name = "Ascend 四卡训练采集";
  const privateProjectName = dataSource.projectName;
  const scrub = (key, value) => {
    if (typeof value !== "string") return value;
    for (const [privateId, publicId] of identifiers)
      value = value.replaceAll(privateId, publicId);
    value = value
      .replaceAll(sourceRoot, "sample")
      .replaceAll(sourceRoot.replaceAll("\\", "/"), "sample");
    for (const host of hosts) value = value.replaceAll(host, "");
    if (["fileDir", "cluster", "clusterPath"].includes(key))
      value = value.replaceAll(privateProjectName, "training");
    if (
      /(?:[A-Za-z]:[\\/]|(?:^|\s)\/(?:home|mnt|root|data|tmp|workspace|usr|opt|etc|srv|var)\/|\bhttps?:\/\/|(?:\d{1,3}\.){3}\d{1,3}|\b[^\s@]+@[^\s@]+\.[a-z]{2,}\b)/i.test(
        value,
      )
    ) {
      return "[redacted]";
    }
    return value.replaceAll("\\", "/");
  };
  const fixture = { config, events, cards };
  for (const { processes } of cards) {
    for (const { threads } of processes) {
      for (const { threadId, slices } of threads) {
        slices.compact = true;
        slices.data = slices.data.map((row) => row.map((slice) => {
          const tuple = [slice.name, slice.startTime, slice.duration, slice.id];
          if (slice.cname || slice.threadId !== threadId) tuple.push(slice.cname ?? "");
          if (slice.threadId !== threadId) tuple.push(slice.threadId);
          return tuple;
        }));
      }
    }
  }
  const dir = await fs.mkdtemp(
    path.join(os.tmpdir(), "timeline-four-rank-private-"),
  );
  for (const [name, data] of [
    ["replay.json", fixture],
    ["details.json", details],
    ["capture.json", capture],
  ]) {
    const string = JSON.stringify(data, scrub);
    assert.doesNotMatch(
      string,
      /localhost|\\\\Users\\\\|\.localdomain|127\.0\.0\.1/i,
    );
    await fs.writeFile(path.join(dir, name), string);
    console.log(name, Buffer.byteLength(string));
  }
  console.log(
    "Preview stored outside the Git workspace:",
    dir,
    summaryCount,
    threadCount,
    counterCount,
  );
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
