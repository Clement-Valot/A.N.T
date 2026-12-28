import type { Clock } from "./timeouts";
export const schedulerEnv = { ANT_ISOLATED: "1", ANT_ISOLATED_STORAGE: "memory", ANT_ISOLATED_SCHEDULER: "1" };
export function schedulerEntropy() { let id = 0; return { token: () => `ephemeral-scheduler-${++id}-only-technical`, seed: () => 133, random: () => 0 }; }
export class ControlledClock implements Clock {
  time = 1000; private seq = 0;
  readonly tasks = new Map<number, { at: number; fn: () => void }>();
  readonly callbacks: Array<() => void> = [];
  now() { return this.time; }
  setTimeout(fn: () => void, ms: number) { const id = ++this.seq; this.tasks.set(id, { at: this.time + ms, fn }); this.callbacks.push(fn); return id; }
  clearTimeout(id: unknown) { this.tasks.delete(id as number); }
  async advance(ms: number, settle: () => Promise<void>) {
    const target = this.time + ms; let iterations = 0;
    while (true) {
      const next = [...this.tasks].sort((a, b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > target) break;
      if (++iterations > 1000) throw new Error("TEST_TIMER_LOOP");
      this.time = next[1].at; this.tasks.delete(next[0]); next[1].fn(); await settle();
    }
    this.time = target; await settle();
  }
}
