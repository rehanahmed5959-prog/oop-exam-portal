// Single source of truth for the schema (SQLite dialect: node:sqlite and Cloudflare D1).
export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    display_name TEXT,
    pass_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'student',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS questions (
    id TEXT PRIMARY KEY,
    version INTEGER NOT NULL,
    kind TEXT NOT NULL,              -- programming | mcq | short | output | furps | diagram
    category TEXT NOT NULL,          -- conceptual | code-writing | scenario | output | debugging | completion | application | mixed
    difficulty TEXT NOT NULL,        -- easy | intermediate | advanced | exam
    topics TEXT NOT NULL,            -- JSON array of topic ids
    title TEXT NOT NULL,
    marks REAL NOT NULL,
    status TEXT NOT NULL,            -- validated | rejected | retired | pending
    origin TEXT NOT NULL,            -- curated | ai | template
    data TEXT NOT NULL,              -- full question JSON (incl. secrets: tests, rubric, solution)
    validation TEXT,                 -- JSON validation report
    content_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS question_versions (
    id TEXT NOT NULL,
    version INTEGER NOT NULL,
    data TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (id, version)
  )`,
  `CREATE TABLE IF NOT EXISTS attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    question_id TEXT NOT NULL,
    question_version INTEGER NOT NULL,
    mode TEXT NOT NULL,              -- practice | exam
    exam_id TEXT,
    answer TEXT NOT NULL,            -- JSON
    score REAL NOT NULL,
    max_score REAL NOT NULL,
    result TEXT NOT NULL,            -- JSON evaluation report
    time_taken_sec INTEGER,
    solution_revealed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_attempts_user ON attempts(user_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_attempts_q ON attempts(user_id, question_id)`,
  `CREATE TABLE IF NOT EXISTS exams (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    config TEXT NOT NULL,
    questions TEXT NOT NULL,         -- JSON [{id, version, marks, section}]
    answers TEXT NOT NULL DEFAULT '{}',
    flags TEXT NOT NULL DEFAULT '{}',
    visited TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL,            -- in_progress | grading | submitted
    submit_reason TEXT,              -- manual | timeout
    started_at TEXT NOT NULL,
    ends_at TEXT NOT NULL,
    submitted_at TEXT,
    score REAL,
    max_score REAL NOT NULL,
    result TEXT,
    saved_at TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_exams_user ON exams(user_id, started_at)`,
  `CREATE TABLE IF NOT EXISTS saved_code (
    user_id INTEGER NOT NULL,
    slot TEXT NOT NULL,
    code TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, slot)
  )`,
  `CREATE TABLE IF NOT EXISTS generation_jobs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    topic TEXT NOT NULL,
    difficulty TEXT NOT NULL,
    kind TEXT NOT NULL,
    status TEXT NOT NULL,            -- accepted | rejected | error
    question_id TEXT,
    report TEXT,                     -- JSON pipeline log
    created_at TEXT NOT NULL
  )`,
  // Compiler-service failures, recorded separately from student results (never counted as mistakes).
  `CREATE TABLE IF NOT EXISTS infra_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    exam_id TEXT,
    question_id TEXT,
    context TEXT NOT NULL,           -- exam | practice | run | validation
    provider TEXT,
    code TEXT NOT NULL,              -- InfraError code
    detail TEXT,
    created_at TEXT NOT NULL,
    resolved_at TEXT,
    resolution TEXT                  -- remarked | superseded
  )`,
  `CREATE INDEX IF NOT EXISTS idx_infra_exam ON infra_events(exam_id, question_id)`,
  `CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
];
