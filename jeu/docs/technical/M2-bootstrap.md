# A.N.T. — M2 Bootstrap

Status: IMPLEMENTED (bootstrap skeleton)

- Monorepo boundaries created: client, server, game-core, game-data, protocol.
- Authoritative GameState exists only in game-core.
- Protocol exports only client-safe views/types.
- Ruleset is versioned as ANT_MVP_1.
- Locked Brouilleur, General and Instant de Vérité rules encoded in game-data.
- First information-boundary test verifies opponent role/army are absent from serialized viewer payload.

Next: M2.1 Game + Player + RoundEngine.
