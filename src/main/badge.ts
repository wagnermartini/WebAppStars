// Keeps the dock counter consistent. Sends run one at a time, in order, so a slow send of an old value can never
// overwrite a newer one (several quick title changes happen while a web app starts and its user logs in).
export interface Badge {
  set(n: number): void; // a new count, reported through onChange
  refresh(): void; // announce the current count again (the dock may have missed it while the window was starting)
  readonly current: number;
}

export function createBadge(send: (n: number) => Promise<boolean>, onChange: (n: number, ok: boolean) => void): Badge {
  let current = 0;
  let chain: Promise<void> = Promise.resolve();
  const push = (report: boolean): void => {
    const n = current;
    chain = chain.then(async () => {
      let ok = false;
      try { ok = await send(n); } catch { ok = false; }
      if (report) onChange(n, ok);
    });
  };
  return {
    set(n) {
      if (n === current) return;
      current = n;
      push(true);
    },
    refresh() { push(false); },
    get current() { return current; }
  };
}
