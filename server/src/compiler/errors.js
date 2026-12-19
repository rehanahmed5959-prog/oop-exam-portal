// Infrastructure errors: failures of the compiler SERVICE, never of the student's code.
// Student errors (compile errors, runtime errors, wrong output, time limits) are normal
// results returned by runners; they are never thrown and never retried.

export const INFRA_CODES = {
  unavailable: { retryable: true, message: 'The compiler service is temporarily unavailable.' },
  maintenance: { retryable: true, message: 'The compiler service is under maintenance.' },
  network: { retryable: true, message: 'The server could not reach the compiler service (network problem).' },
  rate_limit: { retryable: true, message: 'The compiler service is busy (rate limit reached).' },
  timeout: { retryable: true, message: 'The compiler service did not answer in time.' },
  polling_failed: { retryable: true, message: 'The compiler service accepted the code but its result could not be retrieved.' },
  submission_failed: { retryable: true, message: 'The code could not be submitted to the compiler service.' },
  unknown_status: { retryable: false, message: 'The connection to the compiler service broke while the code was being submitted, so it is not known whether it was received. It was not sent again automatically.' },
  auth: { retryable: false, message: 'The compiler service rejected the server\'s credentials (configuration problem).' },
  config: { retryable: false, message: 'The compiler service is not configured correctly.' },
};

export class InfraError extends Error {
  constructor(code, detail = '', { provider = null, retryAfterSec = null, cause } = {}) {
    const meta = INFRA_CODES[code] || INFRA_CODES.unavailable;
    super(meta.message);
    this.name = 'InfraError';
    this.code = INFRA_CODES[code] ? code : 'unavailable';
    this.detail = String(detail || '').slice(0, 300); // for logs and instructors; never contains credentials
    this.retryable = meta.retryable;
    this.provider = provider;
    this.retryAfterSec = retryAfterSec;
    this.status = 503;
    this.infrastructure = true;
    if (cause) this.cause = cause;
  }
  toJSON() {
    return { code: this.code, retryable: this.retryable, provider: this.provider, retryAfterSec: this.retryAfterSec };
  }
}

export const isInfraError = (e) => !!(e && e.infrastructure === true);

/** Message shown to students. It always says their work is safe and that marks are not affected. */
export function studentMessage(e, context = 'run') {
  const base = isInfraError(e) ? e.message : 'The compiler service failed unexpectedly.';
  const keep = context === 'exam'
    ? 'Your answer is saved; this question will be re-marked when the service recovers, and you lose no marks because of it.'
    : 'Your code and input are kept in the editor. Nothing was marked and no attempt was recorded – try again in a moment.';
  const wait = e?.retryAfterSec ? ` You can retry in about ${e.retryAfterSec} s.` : '';
  return `${base} ${keep}${wait}`;
}
