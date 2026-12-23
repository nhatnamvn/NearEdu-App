// React can receive a second press before the disabled state has rendered.
export async function runOnce(lock: { current: boolean }, task: () => Promise<void>) {
  if (lock.current) return;
  lock.current = true;
  try { await task(); }
  finally { lock.current = false; }
}
