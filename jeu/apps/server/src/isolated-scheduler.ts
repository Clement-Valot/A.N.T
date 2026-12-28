import type { GameState } from "../../../packages/game-core/src/index";
import { AuthoritativeGameService, InMemoryGameRepository } from "./index";
import { checkedDeadlineState, decisionPending } from "./deadlines";
import { isolatedConfig, isolatedGameId } from "./isolated-config";
import { systemClock, type Clock } from "./timeouts";

export type IsolatedSchedulerOptions = {
  launcher: "dedicated" | "memory-test" | "network-test";
  clock?: Clock;
};
type Owner = { games: Set<string>; scheduler?: PersistedMemoryScheduler };
// Main-thread global, also shared by repeated module imports. No distributed lock.
const ownerKey = Symbol.for("ant.isolated.scheduler.owner.v1");
const globalOwner = globalThis as unknown as { [ownerKey]: Owner | undefined };

/** Real environment checks, not caller assertions that a DB is absent. */
export async function verifySchedulerIsolation(env: Readonly<Record<string, string | undefined>>, repository: unknown, options?: IsolatedSchedulerOptions) {
  const enabled = env.ANT_ISOLATED_SCHEDULER;
  if (enabled === undefined || enabled === "0") return false;
  if (enabled !== "1") throw new Error("INVALID_ISOLATED_SCHEDULER_FLAG");
  if (options && Object.keys(options).some(key => key !== "launcher" && key !== "clock"))
    throw new Error("SCHEDULER_UNSUPPORTED_DEPENDENCY");
  isolatedConfig(env);
  if (env.ANT_ISOLATED_STORAGE !== "memory") throw new Error("SCHEDULER_EXPLICIT_MEMORY_REQUIRED");
  if (!(repository instanceof InMemoryGameRepository)) throw new Error("SCHEDULER_MEMORY_REPOSITORY_REQUIRED");
  const process = (globalThis as unknown as { process: { argv: string[]; env: Record<string, string | undefined> } }).process;
  const workers = await import("node:" + "worker_threads") as { isMainThread: boolean };
  if (!workers.isMainThread) throw new Error("SCHEDULER_MAIN_THREAD_REQUIRED");
  if (options?.launcher === "dedicated") {
    const paths = await import("node:" + "path") as { resolve(path: string): string };
    const urls = await import("node:" + "url") as { fileURLToPath(url: URL): string };
    const expected = urls.fileURLToPath(new URL("../../../scripts/isolated-server.mjs", import.meta.url));
    if (!process.argv[1] || paths.resolve(process.argv[1]).toLowerCase() !== paths.resolve(expected).toLowerCase())
      throw new Error("SCHEDULER_LAUNCHER_FORBIDDEN");
  } else if ((options?.launcher !== "memory-test" && options?.launcher !== "network-test") || process.env.VITEST !== "true"
    || !(globalThis as unknown as { __vitest_worker__?: unknown }).__vitest_worker__
    || !/[\\/](vitest|tinypool)[\\/]/.test(process.argv[1] ?? "")) {
    throw new Error("SCHEDULER_LAUNCHER_FORBIDDEN");
  }
  if (options.launcher !== "memory-test" && isolatedConfig(env).serverPort !== 3102) throw new Error("SCHEDULER_PORT_3102_REQUIRED");
  if (options.launcher === "memory-test" && !options.clock) throw new Error("SCHEDULER_TEST_CLOCK_REQUIRED");
  if (options.clock && (![options.clock.now, options.clock.setTimeout, options.clock.clearTimeout].every(fn => typeof fn === "function")
    || !Number.isSafeInteger(options.clock.now()) || options.clock.now() < 0)) throw new Error("SCHEDULER_INVALID_CLOCK");
  const modules = await import("node:" + "module") as { createRequire(url: string): { cache: Record<string, unknown> } };
  const loaded = Object.keys(modules.createRequire(import.meta.url).cache);
  if (loaded.some(path => /[\\/]node_modules[\\/](pg|pg-pool|pg-native|postgres)([\\/]|$)/i.test(path)))
    throw new Error("SCHEDULER_POSTGRES_DEPENDENCY_FORBIDDEN");
  return true;
}

/** Capability factory: creates its OWN repository and service; no DB/repository
 * injection, fallback, or access to shared snapshots is exposed. */
export interface OwnedSchedulerContext {
  repository: InMemoryGameRepository & { committed: ((id: string) => void) | undefined };
  clock: Clock | undefined;
  owner: Owner | undefined;
  attach: ((service: AuthoritativeGameService) => PersistedMemoryScheduler) | undefined;
}
export async function createOwnedSchedulerContext(env: Readonly<Record<string, string | undefined>>, options?: IsolatedSchedulerOptions): Promise<OwnedSchedulerContext> {
  class OwnedRepository extends InMemoryGameRepository {
    committed: ((id: string) => void) | undefined;
    override async compareAndSwap(game: GameState, version: number) {
      const won = await super.compareAndSwap(game, version);
      if (won) this.committed?.(game.id);
      return won;
    }
  }
  const repository = new OwnedRepository();
  const enabled = await verifySchedulerIsolation(env, repository, options);
  if (!enabled) return { repository, clock: undefined, owner: undefined, attach: undefined };
  if (globalOwner[ownerKey]) throw new Error("ISOLATED_SCHEDULER_ALREADY_OWNED");
  const owner: Owner = { games: new Set() }; globalOwner[ownerKey] = owner;
  const clock = options?.clock ?? systemClock;
  return {
    repository, clock, owner,
    attach(service: AuthoritativeGameService) {
      if (globalOwner[ownerKey] !== owner || owner.scheduler) throw new Error("ISOLATED_SCHEDULER_ALREADY_OWNED");
      if (!(service instanceof AuthoritativeGameService) || (service as unknown as { repo: unknown }).repo !== repository)
        throw new Error("SCHEDULER_SERVICE_REPOSITORY_MISMATCH");
      const scheduler = new PersistedMemoryScheduler(repository, service, clock, owner);
      owner.scheduler = scheduler; repository.committed = id => scheduler.reconcile(id);
      return scheduler;
    },
  };
}

class PersistedMemoryScheduler {
  private active = false;
  private stopping = false;
  private timers = new Map<string, { windowId: string; handle: unknown }>();
  private jobs = new Map<string, Promise<void>>();
  private blocked = new Set<string>();
  private errors: Array<{ gameId: string; code: string }> = [];
  constructor(private readonly repo: InMemoryGameRepository, private readonly service: AuthoritativeGameService,
    private readonly clock: Clock, private readonly owner: Owner) {}
  diagnostics() { return { active: this.active && !this.stopping, timers: this.timers.size, pendingJobs: this.jobs.size, errors: [...this.errors] }; }
  claim(gameId: string) {
    isolatedGameId(gameId);
    if (this.stopping || this.owner.games.has(gameId)) throw new Error("ISOLATED_GAME_OWNERSHIP_CONFLICT");
    this.owner.games.add(gameId);
  }
  release(gameId: string) { this.owner.games.delete(gameId); this.cancel(gameId); }
  async start() {
    if (this.stopping || this.active) throw new Error("ISOLATED_SCHEDULER_ALREADY_STARTED");
    this.active = true;
    for (const id of this.owner.games) this.reconcile(id);
    await this.idle();
  }
  reconcile(gameId: string) { if (this.active && !this.stopping && this.owner.games.has(gameId)) this.enqueue(gameId, () => this.armFresh(gameId)); }
  private cancel(gameId: string) { const timer = this.timers.get(gameId); if (timer) this.clock.clearTimeout(timer.handle); this.timers.delete(gameId); }
  private fail(gameId: string, code: string) {
    this.cancel(gameId); this.blocked.add(gameId);
    this.errors.push({ gameId, code }); if (this.errors.length > 100) this.errors.shift();
    // Stable codes and isolated IDs only, never an exception or snapshot.
    console.error("ISOLATED_SCHEDULER_ERROR", code, gameId);
  }
  private enqueue(gameId: string, action: () => Promise<void>) {
    if (this.stopping) return;
    const previous = this.jobs.get(gameId) ?? Promise.resolve();
    const job = previous.then(async () => { if (!this.stopping) await action(); }).catch(() => this.fail(gameId, "SCHEDULER_OPERATION_FAILED"));
    this.jobs.set(gameId, job);
    void job.finally(() => { if (this.jobs.get(gameId) === job) this.jobs.delete(gameId); });
  }
  private async armFresh(gameId: string) {
    if (this.stopping || this.blocked.has(gameId)) return;
    const game = await this.repo.get(gameId);
    if (this.stopping) return;
    const window = game ? checkedDeadlineState(game)?.window : null;
    if (!game || !window || !window.decisions.some(d => decisionPending(game, d))) { this.cancel(gameId); return; }
    if (this.timers.get(gameId)?.windowId === window.id) return; // keep original deadline/handle
    this.cancel(gameId);
    const token = { windowId: window.id, handle: undefined as unknown };
    const remaining = Math.max(0, window.expiresAt - this.clock.now());
    token.handle = this.clock.setTimeout(() => {
      if (this.stopping || this.timers.get(gameId) !== token) return;
      this.timers.delete(gameId);
      this.enqueue(gameId, () => this.expire(gameId, token.windowId));
    }, Math.min(remaining, 2147483647));
    this.timers.set(gameId, token);
  }
  private async expire(gameId: string, windowId: string) {
    const game = await this.repo.get(gameId);
    if (this.stopping || !game) return;
    const window = checkedDeadlineState(game)?.window;
    if (!window || window.id !== windowId || this.clock.now() < window.expiresAt) { await this.armFresh(gameId); return; }
    for (const d of window.decisions) {
      if (this.stopping) break;
      const result = await this.service.expireDeadline(gameId, windowId, d.id);
      if (result.status === "ERROR" || result.status === "CONFLICT") { this.fail(gameId, `EXPIRATION_${result.code??result.status}`); return; }
      if (result.status === "STALE" || result.status === "INELIGIBLE" || result.status === "NOT_FOUND") break;
    }
    await this.armFresh(gameId);
  }
  async idle() { while (this.jobs.size) await Promise.all([...this.jobs.values()]); }
  async stop() {
    this.stopping = true; this.active = false;
    for (const id of this.timers.keys()) this.cancel(id);
    await this.idle();
    this.owner.games.clear();
    if (globalOwner[ownerKey] === this.owner) globalOwner[ownerKey] = undefined;
  }
}
