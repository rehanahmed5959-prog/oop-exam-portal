// Stable content hash of a question (used for versioning and the validation manifest).
import { sha256Hex } from '../auth.js';

function stable(v) {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}
export const contentHash = (q) => sha256Hex(stable(q));
