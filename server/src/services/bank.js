// Question bank service: seeding, versioning, validation status, and safe (secret-free) views.
import { CURATED } from '../bank/index.js';
import { contentHash } from '../bank/hash.js';
import { validateQuestion } from '../bank/validator.js';
import { topicById, FURPS_CATEGORIES, KIND_TRACK } from '../syllabus.js';
import manifest from '../bank/validation-manifest.json' with { type: 'json' };

const now = () => new Date().toISOString();
const parse = (row) => (row ? { ...row, topics: JSON.parse(row.topics), data: JSON.parse(row.data), validation: row.validation ? JSON.parse(row.validation) : null } : null);

export function createBankService(db, { runner, log = () => {} } = {}) {
  const cache = new Map(); // id@version -> question data

  async function upsert(q, { status, validation, origin }) {
    const hash = await contentHash(q);
    const existing = await db.get('SELECT id, version, content_hash, status FROM questions WHERE id = ?', [q.id]);
    const t = now();
    if (!existing) {
      const data = { ...q, version: q.version || 1 };
      await db.run(`INSERT INTO questions (id, version, kind, category, difficulty, topics, title, marks, status, origin, data, validation, content_hash, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [q.id, data.version, q.kind, q.category, q.difficulty, JSON.stringify(q.topics), q.title, q.marks, status, origin, JSON.stringify(data), JSON.stringify(validation), hash, t, t]);
      await db.run('INSERT OR IGNORE INTO question_versions (id, version, data, created_at) VALUES (?, ?, ?, ?)', [q.id, data.version, JSON.stringify(data), t]);
      return 'inserted';
    }
    if (existing.content_hash === hash) {
      if (existing.status !== status && existing.status !== 'retired') await db.run('UPDATE questions SET status = ?, validation = ?, updated_at = ? WHERE id = ?', [status, JSON.stringify(validation), t, q.id]);
      return 'unchanged';
    }
    // Content changed: new version (old versions are kept so past attempts stay reviewable).
    const version = existing.version + 1;
    const data = { ...q, version };
    await db.run(`UPDATE questions SET version = ?, kind = ?, category = ?, difficulty = ?, topics = ?, title = ?, marks = ?, status = ?, data = ?, validation = ?, content_hash = ?, updated_at = ? WHERE id = ?`,
      [version, q.kind, q.category, q.difficulty, JSON.stringify(q.topics), q.title, q.marks, existing.status === 'retired' ? 'retired' : status, JSON.stringify(data), JSON.stringify(validation), hash, t, q.id]);
    await db.run('INSERT OR IGNORE INTO question_versions (id, version, data, created_at) VALUES (?, ?, ?, ?)', [q.id, version, JSON.stringify(data), t]);
    return 'updated';
  }

  const service = {
    /** Insert/refresh curated questions. Trusted only when the content hash matches a passing manifest entry. */
    async seed() {
      const counts = { inserted: 0, updated: 0, unchanged: 0, pending: 0 };
      for (const q of CURATED) {
        const hash = await contentHash(q);
        const m = manifest.questions?.[q.id];
        const trusted = m && m.hash === hash;
        const validation = trusted ? { ok: true, source: 'build manifest', validatedAt: m.validatedAt, warnings: m.warnings, checks: m.checks } : { ok: false, source: 'pending', errors: [] };
        const r = await upsert(q, { status: trusted ? 'validated' : 'pending', validation, origin: 'curated' });
        counts[r]++;
        if (!trusted) counts.pending++;
      }
      cache.clear();
      return counts;
    },
    /** Seed only when the curated bank or manifest changed since the last seed (cheap on every start-up). */
    async seedIfNeeded() {
      const fingerprint = await contentHash({ q: CURATED, m: manifest.questions || {} });
      const row = await db.get("SELECT value FROM meta WHERE key = 'bank_fingerprint'");
      if (row?.value === fingerprint) return { skipped: true };
      const counts = await service.seed();
      await db.run("INSERT INTO meta (key, value) VALUES ('bank_fingerprint', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", [fingerprint]);
      return counts;
    },
    /** Fully validate pending questions with the real runner (background job at start-up). */
    async validatePending() {
      if (!runner) return { validated: 0, rejected: 0, skipped: 'no runner' };
      const rows = await db.all("SELECT * FROM questions WHERE status = 'pending'");
      const existing = (await db.all("SELECT id, data FROM questions WHERE status != 'rejected'")).map((r) => ({ id: r.id, data: JSON.parse(r.data) }));
      let validated = 0, rejected = 0;
      for (const row of rows) {
        const q = JSON.parse(row.data);
        const v = await validateQuestion(q, { runner, existing });
        await db.run('UPDATE questions SET status = ?, validation = ?, updated_at = ? WHERE id = ?', [v.ok ? 'validated' : 'rejected', JSON.stringify({ ...v, source: 'server' }), now(), q.id]);
        v.ok ? validated++ : rejected++;
        if (!v.ok) log(`Question ${q.id} rejected: ${v.errors.join('; ')}`);
      }
      cache.clear();
      return { validated, rejected };
    },
    upsert,
    async get(id, version) {
      const key = `${id}@${version ?? 'live'}`;
      if (cache.has(key)) return cache.get(key);
      let q = null;
      if (version != null) {
        const v = await db.get('SELECT data FROM question_versions WHERE id = ? AND version = ?', [id, version]);
        if (v) q = JSON.parse(v.data);
      }
      if (!q) {
        const row = parse(await db.get('SELECT * FROM questions WHERE id = ?', [id]));
        if (!row) return null;
        q = { ...row.data, _status: row.status, _origin: row.origin };
      }
      if (cache.size > 500) cache.clear();
      cache.set(key, q);
      return q;
    },
    async row(id) { return parse(await db.get('SELECT * FROM questions WHERE id = ?', [id])); },
    /** Validated questions matching filters (metadata only). */
    async list({ track, topic, kind, kinds, difficulty, category, status = 'validated', origin } = {}) {
      const where = [], params = [];
      if (status !== 'any') { where.push('status = ?'); params.push(status); }
      if (track) { const tk = Object.keys(KIND_TRACK).filter((k) => KIND_TRACK[k] === track); where.push(`kind IN (${tk.map(() => '?').join(',')})`); params.push(...tk); }
      if (kind) { where.push('kind = ?'); params.push(kind); }
      if (kinds?.length) { where.push(`kind IN (${kinds.map(() => '?').join(',')})`); params.push(...kinds); }
      if (difficulty) { where.push('difficulty = ?'); params.push(difficulty); }
      if (category) { where.push('category = ?'); params.push(category); }
      if (origin) { where.push('origin = ?'); params.push(origin); }
      const rows = await db.all(`SELECT id, version, kind, category, difficulty, topics, title, marks, status, origin, created_at, updated_at, validation
        FROM questions ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id`, params);
      return rows.map((r) => ({ ...r, track: KIND_TRACK[r.kind], topics: JSON.parse(r.topics), validation: undefined, validationOk: r.validation ? JSON.parse(r.validation).ok : null }))
        .filter((r) => !topic || r.topics.includes(topic));
    },
    async counts() {
      return db.all('SELECT kind, status, origin, COUNT(*) AS n FROM questions GROUP BY kind, status, origin');
    },
    async setStatus(id, status) {
      const r = await db.run('UPDATE questions SET status = ?, updated_at = ? WHERE id = ?', [status, now(), id]);
      cache.clear();
      return r.changes > 0;
    },
  };
  return service;
}

/** What a student may see BEFORE answering: no tests' expected values (except visible samples), rubric, solutions or keys. */
export function publicView(q) {
  const base = {
    id: q.id, version: q.version, kind: q.kind, category: q.category, difficulty: q.difficulty, marks: q.marks, title: q.title,
    track: KIND_TRACK[q.kind], topics: q.topics, topicNames: q.topics.map((t) => topicById[t]?.name || t), origin: q.origin || 'curated',
  };
  switch (q.kind) {
    case 'programming': {
      const tests = q.tests || [];
      return {
        ...base, scenario: q.scenario, requirements: q.requirements, constraints: q.constraints || [], inputFormat: q.inputFormat, outputFormat: q.outputFormat,
        sampleIO: q.sampleIO || [], starterCode: q.starterCode || '',
        tests: { total: tests.length, visible: tests.filter((t) => !t.hidden).map((t) => ({ name: t.name, label: t.label, input: t.input, expected: t.expected })), hidden: tests.filter((t) => t.hidden).length },
        assessment: { testMarks: tests.reduce((s, t) => s + t.marks, 0), rubricMarks: (q.rubric || []).reduce((s, r) => s + r.marks, 0), rubricItems: (q.rubric || []).length },
      };
    }
    case 'mcq': return { ...base, prompt: q.prompt, code: q.code || null, options: q.options, multiple: Array.isArray(q.answer) && q.answer.length > 1 };
    case 'output': return { ...base, prompt: q.prompt, code: q.code, stdin: q.stdin || '' };
    case 'short': return { ...base, prompt: q.prompt, scenario: q.scenario || null, keyPointCount: q.keyPoints.length };
    case 'furps': return { ...base, scenario: q.scenario, prompt: q.prompt, items: q.items.map((i) => i.text), categories: FURPS_CATEGORIES };
    case 'diagram': return { ...base, diagramType: q.diagramType, scenario: q.scenario, prompt: q.prompt || '' };
    default: return base;
  }
}

/** The worked solution, returned only on an explicit reveal request (or to instructors). */
export function solutionView(q) {
  switch (q.kind) {
    case 'programming': return { referenceSolution: q.referenceSolution, rubric: (q.rubric || []).map((r) => ({ criterion: r.criterion, marks: r.marks, concept: r.concept })), tests: (q.tests || []).map((t) => ({ label: t.label, input: t.input, expected: t.expected, marks: t.marks })) };
    case 'mcq': return { answer: q.answer, correct: [].concat(q.answer).map((i) => q.options[i]), explanation: q.explanation };
    case 'output': return { expectedOutput: q.expectedOutput, explanation: q.explanation };
    case 'short': return { modelAnswer: q.modelAnswer, keyPoints: q.keyPoints.map((k) => ({ point: k.point, marks: k.marks })) };
    case 'furps': return { items: q.items.map((i) => ({ text: i.text, answer: i.answer, why: i.why || '' })) };
    case 'diagram': return { modelDiagram: q.modelDiagram, explanation: q.explanation || '' };
    default: return {};
  }
}

/**
 * Remove answer-revealing details from an evaluation result unless the solution was explicitly revealed.
 * Feedback still says what is right/wrong and which concept to revise.
 */
export function redactResult(q, result, revealed) {
  if (revealed) return { ...result, solution: solutionView(q) };
  const r = { ...result, items: (result.items || []).map((i) => ({ ...i })) };
  const topicName = (c) => topicById[c]?.name || c;
  switch (q.kind) {
    case 'mcq':
      r.items = r.items.map((i) => (i.ok ? i : { ...i, detail: `Not correct. Revise ${topicName(i.concept)} and try again.` }));
      if (!r.items.every((i) => i.ok)) delete r.explanation;
      break;
    case 'output':
      delete r.expectedOutput;
      if (!r.items.every((i) => i.ok)) delete r.explanation;
      break;
    case 'short':
      delete r.modelAnswer;
      r.items = r.items.map((i, n) => (i.ok ? i : { ...i, label: `Key point ${n + 1}`, detail: `Missing or not clearly stated (${i.max} mark${i.max === 1 ? '' : 's'}). Revise ${topicName(i.concept)}.` }));
      break;
    case 'furps':
      r.items = r.items.map((i) => (i.ok ? i : { ...i, detail: i.detail.replace(/; correct: .*$/, ' — not the right category.') }));
      break;
    case 'diagram':
      delete r.modelDiagram;
      delete r.explanation;
      break;
    default: break;
  }
  return r;
}
