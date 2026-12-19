// Authentication: PBKDF2-SHA256 password hashing and opaque session tokens.
// Uses only WebCrypto so it runs unchanged on Node 22 and Cloudflare Workers.
const enc = new TextEncoder();
const PBKDF2_ITERATIONS = 100000; // Workers caps PBKDF2 at 100k iterations
const SESSION_DAYS = 14;

const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const randomHex = (n) => toHex(crypto.getRandomValues(new Uint8Array(n)));
const now = () => new Date().toISOString();

export async function hashPassword(password, saltHex = randomHex(16)) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const salt = Uint8Array.from(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS }, key, 256);
  return { hash: toHex(bits), salt: saltHex };
}

function timingSafeEqualHex(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function sha256Hex(s) { return toHex(await crypto.subtle.digest('SHA-256', enc.encode(s))); }

export function validateCredentials({ username, password, displayName }, { registering = false } = {}) {
  const errors = [];
  if (typeof username !== 'string' || !/^[A-Za-z0-9_.-]{3,32}$/.test(username)) errors.push('Username must be 3–32 characters: letters, digits, _ . -');
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) errors.push('Password must be 8–128 characters');
  if (registering && displayName != null && (typeof displayName !== 'string' || displayName.length > 60)) errors.push('Display name must be at most 60 characters');
  return errors;
}

export function createAuth(db, { instructors = [] } = {}) {
  const instructorSet = new Set(instructors.map((u) => u.toLowerCase()));
  return {
    async register({ username, password, displayName }) {
      const existing = await db.get('SELECT id FROM users WHERE username = ?', [username]);
      if (existing) throw Object.assign(new Error('That username is already taken'), { status: 409 });
      const { hash, salt } = await hashPassword(password);
      const role = instructorSet.has(username.toLowerCase()) ? 'instructor' : 'student';
      const r = await db.run('INSERT INTO users (username, display_name, pass_hash, salt, role, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [username, (displayName || username).trim(), hash, salt, role, now()]);
      return this.createSession(r.lastId);
    },
    async login({ username, password }) {
      const u = await db.get('SELECT * FROM users WHERE username = ?', [username]);
      // Hash even for unknown users so response time does not reveal which usernames exist.
      const { hash } = await hashPassword(password, u?.salt || '00'.repeat(16));
      if (!u || !timingSafeEqualHex(hash, u.pass_hash)) throw Object.assign(new Error('Incorrect username or password'), { status: 401 });
      if (instructorSet.has(u.username.toLowerCase()) && u.role !== 'instructor') await db.run('UPDATE users SET role = ? WHERE id = ?', ['instructor', u.id]);
      return this.createSession(u.id);
    },
    async createSession(userId) {
      const token = randomHex(32);
      const expires = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
      await db.run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', [await sha256Hex(token), userId, expires]);
      await db.run('DELETE FROM sessions WHERE expires_at < ?', [now()]);
      return { token, expires };
    },
    async userForToken(token) {
      if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
      const row = await db.get(`SELECT u.id, u.username, u.display_name, u.role, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ?`, [await sha256Hex(token)]);
      if (!row || row.expires_at < now()) return null;
      return { id: row.id, username: row.username, displayName: row.display_name, role: row.role };
    },
    async logout(token) {
      if (token) await db.run('DELETE FROM sessions WHERE token_hash = ?', [await sha256Hex(token)]);
    },
  };
}

/** Fixed-window in-memory rate limiter (per process / per Worker isolate: best effort). */
export function createRateLimiter() {
  const buckets = new Map();
  return function limit(key, max, windowMs) {
    const t = Date.now();
    let b = buckets.get(key);
    if (!b || t - b.start > windowMs) { b = { start: t, count: 0 }; buckets.set(key, b); }
    b.count++;
    if (buckets.size > 10000) for (const [k, v] of buckets) if (t - v.start > windowMs) buckets.delete(k);
    return b.count <= max ? null : Math.ceil((b.start + windowMs - t) / 1000);
  };
}
