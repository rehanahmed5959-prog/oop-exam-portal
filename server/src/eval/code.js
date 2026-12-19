// Static analysis helpers for C++ source used by rubric checks.

/**
 * Remove comments and (optionally) the contents of string/char literals,
 * preserving line structure. Literals become "" / '' so structure stays valid.
 */
export function sanitizeSource(src, { keepStrings = false } = {}) {
  let out = '';
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') {
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') out += '\n'; i++; }
      i += 2; out += ' '; continue;
    }
    // raw string literal R"delim( ... )delim"
    if (c === 'R' && d === '"' && !/\w/.test(src[i - 1] || '')) {
      const open = src.indexOf('(', i + 2);
      const delim = src.slice(i + 2, open);
      const close = src.indexOf(')' + delim + '"', open);
      const end = close < 0 ? n : close + delim.length + 2;
      out += keepStrings ? src.slice(i, end) : '""';
      i = end; continue;
    }
    if (c === '"' || c === "'") {
      const q = c; let j = i + 1;
      while (j < n && src[j] !== q && src[j] !== '\n') { if (src[j] === '\\') j++; j++; }
      out += keepStrings ? src.slice(i, j + 1) : q + q;
      i = j + 1; continue;
    }
    out += c; i++;
  }
  return out;
}

export function sourceViews(code) {
  return {
    raw: code,
    nocomments: sanitizeSource(code, { keepStrings: true }),
    nostrings: sanitizeSource(code, { keepStrings: false }),
  };
}

/** Normalise program output for comparison. */
export function normalizeOutput(s) {
  return String(s ?? '').replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/[ \t]+$/, '')).join('\n').replace(/\n+$/, '');
}
const collapse = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

/** Compare actual with expected output; returns pass flag and the first differing line. */
export function compareOutput(actual, expected) {
  const a = normalizeOutput(actual), e = normalizeOutput(expected);
  if (a === e) return { pass: true, mode: 'exact' };
  if (collapse(a) === collapse(e)) return { pass: true, mode: 'whitespace' };
  const al = a.split('\n'), el = e.split('\n');
  for (let i = 0; i < Math.max(al.length, el.length); i++) {
    if ((al[i] ?? '').trim() !== (el[i] ?? '').trim()) {
      return { pass: false, firstDiff: { line: i + 1, expected: el[i] ?? '(no more output expected)', actual: al[i] ?? '(output ended)' } };
    }
  }
  return { pass: false, firstDiff: null };
}

/** Rough static memory heuristic used only when sanitizers are unavailable. */
export function memoryHeuristic(code) {
  const s = sanitizeSource(code);
  const newArr = (s.match(/\bnew\s+[\w:<>]+\s*\[/g) || []).length;
  const newOne = (s.match(/\bnew\b/g) || []).length - newArr;
  const delArr = (s.match(/\bdelete\s*\[\s*\]/g) || []).length;
  const delOne = (s.match(/\bdelete\b/g) || []).length - delArr;
  const ok = (newArr === 0 || delArr > 0) && (newOne === 0 || delOne > 0);
  return { ok, detail: `new[]: ${newArr}, delete[]: ${delArr}, new: ${newOne}, delete: ${delOne}` };
}

/**
 * Evaluate a declarative rubric check against source views and run context.
 * ctx: { views, testResults: {name: bool}, memory: {ok, checked, detail} }
 */
export function evalCheck(check, ctx) {
  switch (check.type) {
    case 'regex': {
      const text = ctx.views[check.target || 'nostrings'];
      return new RegExp(check.pattern, check.flags ?? 'm').test(text);
    }
    case 'count': {
      const text = ctx.views[check.target || 'nostrings'];
      const n = (text.match(new RegExp(check.pattern, (check.flags ?? 'm') + 'g')) || []).length;
      return n >= (check.min ?? 1) && n <= (check.max ?? Infinity);
    }
    case 'all': return check.checks.every((c) => evalCheck(c, ctx));
    case 'any': return check.checks.some((c) => evalCheck(c, ctx));
    case 'not': return !evalCheck(check.check, ctx);
    case 'tests': return (check.names || Object.keys(ctx.testResults)).every((nm) => ctx.testResults[nm] === true);
    case 'memory': return !!ctx.memory?.ok;
    default: throw new Error(`Unknown check type: ${check.type}`);
  }
}

/** Does this check depend on running the program (vs. reading it)? */
export function isDynamicCheck(check) {
  if (check.type === 'tests' || check.type === 'memory') return true;
  if (check.checks) return check.checks.some(isDynamicCheck);
  if (check.check) return isDynamicCheck(check.check);
  return false;
}
