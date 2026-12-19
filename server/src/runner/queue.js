// Tiny FIFO concurrency limiter shared by runners.
export function createQueue(concurrency = 2, maxPending = 200) {
  let active = 0;
  const pending = [];
  const next = () => {
    if (active >= concurrency || pending.length === 0) return;
    const { fn, resolve, reject } = pending.shift();
    active++;
    Promise.resolve().then(fn).then(resolve, reject).finally(() => { active--; next(); });
  };
  return {
    add(fn) {
      if (pending.length >= maxPending) return Promise.reject(Object.assign(new Error('Execution queue is full, try again shortly'), { status: 503 }));
      return new Promise((resolve, reject) => { pending.push({ fn, resolve, reject }); next(); });
    },
    stats: () => ({ active, pending: pending.length, concurrency }),
  };
}
