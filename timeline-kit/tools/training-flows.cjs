const { DatabaseSync } = require("node:sqlite");

// Same connection keys as TraceDatabaseHelper::QueryConnectionId. Only export
// row references into the public replay, never paths or wall-clock times.
function readTrainingFlows(dbPath) {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  const connections = new Map();
  const planes = {};
  function collect(type, sql) {
    for (const { id, connectionId } of db.prepare(sql).iterate()) {
      if (connectionId == null || connectionId === -1 || connectionId === 4294967295) continue;
      if (!connections.has(connectionId)) connections.set(connectionId, {});
      const group = connections.get(connectionId);
      (group[type] ??= []).push(id);
    }
  }
  try {
    collect("torch", `SELECT api.ROWID AS id, ids.connectionId
      FROM PYTORCH_API api JOIN CONNECTION_IDS ids ON api.connectionId = ids.id
      ORDER BY CAST(api.startNs AS INTEGER), api.ROWID, ids.ROWID`);
    collect("cann", "SELECT ROWID AS id, connectionId FROM CANN_API ORDER BY startNs, ROWID");
    collect("tasks", "SELECT ROWID AS id, connectionId FROM TASK ORDER BY startNs, ROWID");
    collect("comm", "SELECT ROWID AS id, connectionId FROM COMMUNICATION_OP ORDER BY startNs, ROWID");
    // The native preview samples communication planes. Selection statistics
    // need every task, with its HCCL name rather than its hardware task type.
    const planeTasks = db.prepare(`SELECT t.ROWID AS id, c.groupName || '_' || c.planeId AS tid, s.value AS name
      FROM TASK t JOIN COMMUNICATION_TASK_INFO c ON c.globalTaskId = t.globalTaskId
      JOIN STRING_IDS s ON s.id = c.taskType ORDER BY t.startNs, t.ROWID`);
    for (const { id, tid, name } of planeTasks.iterate()) (planes[tid] ??= []).push([id, name]);
  } finally {
    db.close();
  }

  const dispatch = [], pairs = [];
  for (const [id, { torch = [], cann = [], tasks = [], comm = [] }] of connections) {
    if (tasks.length || comm.length) {
      if (!torch.length && !cann.length) continue;
      // The four training databases have at most one source per type and
      // one communication op. Preserve *all* tasks for reverse lookup.
      if (torch.length > 1 || cann.length > 1 || comm.length > 1)
        throw new Error(`Ambiguous dispatch connection ${id}`);
      const row = [id, torch[0] ?? null, cann[0] ?? null, tasks];
      if (comm.length) row.push(comm[0]);
      dispatch.push(row);
    } else if (torch.length >= 2) {
      if (torch.length !== 2) throw new Error(`Ambiguous PyTorch connection ${id}`);
      pairs.push([id, ...torch]);
    }
  }
  return { dispatch, pairs, planes };
}

module.exports = { readTrainingFlows };
