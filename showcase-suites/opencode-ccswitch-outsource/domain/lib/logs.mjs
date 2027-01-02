import { existsSync } from 'node:fs';
import { defaultOpenCodeDbPath } from './discovery.mjs';

export async function inspectOpenCodeLogs({
  dbPath = defaultOpenCodeDbPath(),
  prefix = '[outsource',
  limit = 20,
  sinceHours = null
} = {}) {
  if (!existsSync(dbPath)) {
    return {
      ok: false,
      dbPath,
      reason: 'OPENCODE_DB_NOT_FOUND',
      sessions: [],
      summary: {
        sessionCount: 0,
        succeededCount: 0,
        failedCount: 0,
        tokensInput: 0,
        tokensOutput: 0,
        tokensReasoning: 0,
        tokensCacheRead: 0,
        tokensCacheWrite: 0,
        estimatedCost: 0
      }
    };
  }

  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const clauses = [];
    const params = [];
    if (prefix) {
      clauses.push('title LIKE ?');
      params.push(`${prefix}%`);
    }
    if (Number.isFinite(sinceHours) && sinceHours > 0) {
      const cutoffMs = Date.now() - sinceHours * 3600 * 1000;
      clauses.push('time_updated >= ?');
      params.push(cutoffMs);
    }
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const safeLimit = Math.max(1, Math.min(200, Number(limit) || 20));
    const sql = `
      SELECT id, title, directory, model, cost,
             tokens_input, tokens_output, tokens_reasoning,
             tokens_cache_read, tokens_cache_write,
             idle_outcome, time_created, time_updated, time_archived
      FROM session_v2
      ${whereSql}
      ORDER BY time_updated DESC
      LIMIT ?
    `;
    const rows = db.prepare(sql).all(...params, safeLimit);

    const summary = {
      sessionCount: rows.length,
      succeededCount: 0,
      failedCount: 0,
      runningOrUnknownCount: 0,
      archivedCount: 0,
      tokensInput: 0,
      tokensOutput: 0,
      tokensReasoning: 0,
      tokensCacheRead: 0,
      tokensCacheWrite: 0,
      estimatedCost: 0
    };

    const sessions = rows.map(row => {
      const outcome = row.idle_outcome || 'running';
      if (outcome === 'succeeded') summary.succeededCount += 1;
      else if (outcome === 'failed' || outcome === 'aborted' || outcome === 'error') summary.failedCount += 1;
      else summary.runningOrUnknownCount += 1;
      if (row.time_archived) summary.archivedCount += 1;

      summary.tokensInput += Number(row.tokens_input || 0);
      summary.tokensOutput += Number(row.tokens_output || 0);
      summary.tokensReasoning += Number(row.tokens_reasoning || 0);
      summary.tokensCacheRead += Number(row.tokens_cache_read || 0);
      summary.tokensCacheWrite += Number(row.tokens_cache_write || 0);
      summary.estimatedCost += Number(row.cost || 0);

      return {
        id: row.id,
        title: row.title || '',
        directory: row.directory || '',
        model: row.model || null,
        outcome,
        archived: Boolean(row.time_archived),
        tokensInput: Number(row.tokens_input || 0),
        tokensOutput: Number(row.tokens_output || 0),
        tokensReasoning: Number(row.tokens_reasoning || 0),
        tokensCacheRead: Number(row.tokens_cache_read || 0),
        tokensCacheWrite: Number(row.tokens_cache_write || 0),
        cost: Number(row.cost || 0),
        createdAt: row.time_created ? new Date(Number(row.time_created)).toISOString() : null,
        updatedAt: row.time_updated ? new Date(Number(row.time_updated)).toISOString() : null
      };
    });

    summary.estimatedCost = Number(summary.estimatedCost.toFixed(6));
    return {
      ok: true,
      dbPath,
      ccSwitchSyncHint: 'Sessions recorded in session_v2 (non-archived) are automatically ingested by CC Switch 用量统计 -> 会话日志.',
      summary,
      sessions
    };
  } finally {
    db.close();
  }
}
