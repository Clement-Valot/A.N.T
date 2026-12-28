# M3 — Multiplayer Server Development

Current status: M3.1 FOUNDATION IMPLEMENTED + TYPECHECKED; M3.2 COMMAND REGISTRY IMPLEMENTED + TYPECHECKED.

## Architecture now in code
`CommandEnvelope -> AuthoritativeGameService -> Game Core -> GameRepository -> per-player GameView broadcast`.

### Guarantees
1. Server authoritative mutation only.
2. `expectedGameVersion` rejects stale writes.
3. Accepted `commandId` is retained in authoritative state; retries are idempotent.
4. Reconnect ignores client state and sends a newly projected server state.
5. Broadcast is never a shared authoritative state object: every recipient receives `projectGameView`.
6. Domain validation remains in Game Core rather than being duplicated by the transport.
7. The current player-facing Game Core command surface is wired through one exhaustive discriminated dispatcher.

## Remaining M3 increments
- M3.3 Fastify + WebSocket transport and Zod parsing/authenticated session binding.
- M3.4 concurrent repository compare-and-swap plus PostgreSQL/Drizzle snapshot + event-log persistence.
- M3.5 disconnect/reconnect presence lifecycle, timeout scheduler and recovery.
- M3.6 multiplayer security/integration tests: forged player id, stale version, duplicate request, secret projection,
  simultaneous commands, reconnect, invalid phase, post-game mutation.
- M3.7 server milestone validation and lock.

The server package declares Fastify, @fastify/websocket and Zod dependencies, but this artifact does not claim a
running HTTP/WS server until those dependencies are installed and the transport adapter is implemented/tested.
