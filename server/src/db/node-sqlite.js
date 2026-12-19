// node:sqlite adapter exposing the same async interface as the D1 adapter.
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { SCHEMA } from './schema.js';

export function createNodeDb(file = ':memory:') {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  const norm = (p) => p.map((v) => (v === undefined ? null : typeof v === 'boolean' ? Number(v) : v));
  const api = {
    kind: 'sqlite',
    async all(sql, params = []) { return db.prepare(sql).all(...norm(params)).map((r) => ({ ...r })); },
    async get(sql, params = []) { const r = db.prepare(sql).get(...norm(params)); return r ? { ...r } : null; },
    async run(sql, params = []) { const r = db.prepare(sql).run(...norm(params)); return { changes: Number(r.changes), lastId: Number(r.lastInsertRowid) }; },
    async migrate() { for (const s of SCHEMA) db.exec(s); },
    close() { db.close(); },
  };
  return api;
}
