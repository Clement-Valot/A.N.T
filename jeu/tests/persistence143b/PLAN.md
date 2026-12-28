# 143.B-R7 — prepared PostgreSQL process harness

> Historique R7 conservé. Pour la préparation actualisée 143B-R8, lire
> [PLAN-R8.md](PLAN-R8.md) et utiliser uniquement, après autorisation distincte,
> `run-r8.mjs`. Les mentions « to complete » ci-dessous décrivent R7, pas R8.

NOT EXECUTED. No PostgreSQL permission is conferred by these files. All S01–S14
from section 15.9 of FONDATIONS-PERSISTANCE-143B.md remain mandatory. The smoke
runner is only a first executable subset; it reports PARTIAL even when successful.
Two forked Node OS processes use distinct dedicated pg.Client connections.
No migration, role creation, HBA modification or PostgreSQL start is performed.

## Future prerequisites, requiring separate explicit authorization

- PostgreSQL 18 on 127.0.0.1:5543, database ant_143b_dev, positive operator proof
  of data_directory C:\ANT.local\postgres-143b, no historical target.
- Review and separately approve 000-roles.PREPARED.sql and
  001-ownership.PREPARED.sql; apply only to the fresh dedicated database.
- Authorize protected SCRAM provisioning and exact HBA entries for runtime and
  migrator (R1 HBA does not allow the new users). Never use trust.
- Runtime login ant_143b_runtime with no ownership, DML, DDL or role inheritance.
- Private JSON credential file outside the repository. The worker rejects other
  host/port/database/user, never prints raw PG errors or credentials. Runtime has
  no data_directory privilege: the independent target proof is an operator gate.
- Explicit environment ANT_143B_PG_TEST_AUTHORIZATION=SEPARATELY_APPROVED plus
  --authorized-pg-test. These are accidental-execution guards, NOT substitutes
  for user/Codex approval. Do not set them or invoke the runner in R7.
- Future command, only AFTER approval: node tests/persistence143b/run.mjs
  --authorized-pg-test (with the authorized private credential file environment).
- No app server, scheduler, MAIN/TEST or browser. No new dependencies; child uses
  existing tsx and server-local pg. SQL is authoritative DDL preparation; no
  automatic Drizzle push/runner is installed.

## Proof contract and retained S01–S14

All states are fictitious, new UUID game IDs. Retain sanitized parent/child and
backend PIDs, synchronization barriers, expected/actual status, authoritative
versions, command counts, ownership generations and audit transaction identities.
Independent privileged inspector is a separate future test role, never a runtime
connection. Full snapshots/credentials/tokens/private identities do not enter logs.
Partial tests never close a whole Sxx. A test that lacks its observer is BLOCKED.

|ID|Preconditions/processes, operation|Required observable PASS / FAIL|Preparation state|
|---|---|---|---|
|S01|A/B released together to acquire same new game ID|One ACTIVE, one conflict, distinct OS/backend PIDs, one generation acquired; two owners FAIL|Smoke runnable, journal observer still required|
|S02|A session closed then B acquires, A attempts old handle and raw old token via a new session|No old write/release, B unchanged, generation strictly higher; any old commit FAIL|Smoke old handle prepared; raw-token + independent generation inspection to complete|
|S03|Runtime tries DML snapshot/audit/ownership, CTE, COPY, view and sequence mutations|42501, independent before/after identical, normal API still works; one bypass FAIL|Smoke UPDATE/DELETE/TRUNCATE prepared; COPY/CTE/view/sequence variants to complete|
|S04|A function returns after update, fault before COMMIT; separate backend/OS kill variant; after-COMMIT-before-ACK variant|Snapshot+accepted ID+audit all before or all after, never partial; no false committed receipt|Client rollback injection prepared; transaction barriers/crash observer to complete|
|S05|A clean close then restart B; separate real crash; live frozen backend variant|Fresh generation, same stock/rules/ledger/deadlines, frozen session denies takeover; reset FAIL|Smoke session-close prepared; OS kill and full fixture inspection to complete|
|S06|Two same command IDs plus ACK loss and replay on resumed owner|One debit/effect/ledger entry/audit mutation, duplicate before stale version; double effect FAIL|Smoke same ID and replay prepared; actual economic/ACK fixture to complete|
|S07|Actual game service, same window/decision, two explicit resolutions and manual race|One score/charge/transition; stale/not-pending loser; P5 unchanged; no scheduler|Scenario specified only; requires approved service metadata bridge, do not substitute version-only smoke mutation|
|S08|Runtime attempts DDL, replacement, GRANT, SET ROLE and trigger disable|Every attempt denied, approved migrator separate; escalation FAIL|Smoke CREATE TABLE and SET ROLE prepared; full ACL matrix to complete|
|S09|Hostile search_path/temporary names, overloads, casts, NULL/forged UUID/wrong backend/helper calls|No write/escalation, helper private, no secret error; permissive NULL FAIL|Scenario specified; calls/independent observer to complete|
|S10|Recursive acquire, acquire+rollback, manual unlock, old token commit, takeover B|No authority from rolled-back record or bare lock; next valid owner protected|Scenario specified; raw SQL client variants to complete|
|S11|Same command ID across games, fault between snapshot and audit, discordant metadata|Per-game command uniqueness, atomic audit, no silent discarded row; disagreement FAIL|DDL prepared, runtime inspection/test observer to complete|
|S12|Presence, creation versus restore, administrative write, historical snapshots, bigint/invalid JSON|Every persisted writer gated; historical rules/ledger/dates retained; incoherent JSON rejected|Local command-only adapter prepared; dedicated system mutation bridge intentionally absent, not certified|
|S13|Private sentinel states, errors/logs and recipient views|No private payload or fencing in public ACK/view, no extra public gameVersion; leak STOP|Local sanitized errors tested; network/recipient verification not prepared or run in this no-server lot|
|S14|Approved migrator creates test function in transaction, default ACL/public checks and rollback|No PUBLIC execute window; correct NOLOGIN owner; runtime cannot DDL|DDL/default ACL prepared; privileged observer and fault case to complete|

## Current limits / STOP gates

- The prepared API commits player commands and lifecycle operations only. It is
  NOT connected to AuthoritativeGameService or its presence/admin/timeout writes.
  Those existing launchers never import it. No claim of persistence activation.
- No arbitrary SQL, system override or unchecked append is granted to runtime to
  make an unimplemented test pass. Additional internal system mutation metadata
  needs its own reviewed bridge; no scheduler alteration.
- recorded_at is insertion time, NOT exact physical commit time. transaction_id
  correlates the atomic committed row; a rolled-back row is absent. Exact commit
  timestamps (if required) need a separately approved mechanism/configuration,
  never a fabricated committed_at or track_commit_timestamp change here.
- No PostgreSQL parser/runtime/ACL/multiprocess result obtained. Runnable smoke
  and planned cases are not equivalent to a complete executable certification
  suite. The R7 report must retain PARTIAL for the remaining cases.
- On failure preserve sanitized proof, stop children created by this runner only.
  No destructive cleanup/truncate/drop in the harness; fixture records remain
  dedicated. Never terminate a process discovered on a historical port.
