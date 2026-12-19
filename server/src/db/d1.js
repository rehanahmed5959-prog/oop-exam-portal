// Cloudflare D1 adapter.
import { SCHEMA } from './schema.js';

export function createD1Db(d1) {
  const norm = (p) => p.map((v) => (v === undefined ? null : typeof v === 'boolean' ? Number(v) : v));
  return {
    kind: 'd1',
    async all(sql, params = []) { const r = await d1.prepare(sql).bind(...norm(params)).all(); return r.results || []; },
    async get(sql, params = []) { return (await d1.prepare(sql).bind(...norm(params)).first()) || null; },
    async run(sql, params = []) { const r = await d1.prepare(sql).bind(...norm(params)).run(); return { changes: r.meta?.changes ?? 0, lastId: r.meta?.last_row_id ?? null }; },
    async migrate() { await d1.batch(SCHEMA.map((s) => d1.prepare(s))); },
    close() {},
  };
}
