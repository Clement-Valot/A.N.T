# Step 88 — recipe validation and Diplomat history

These corrections preserve the existing construction contracts and the locked
Diplomat scoring predicate (M2.3, M2.11, M2.13).

Grouped SAME_FAMILY_WEAPONS and EACH_ARMY_WEAPON requirements are evaluated before
the one-pile-per-ACTIVE_CARD cardinality check. Ownership, distinctness, active
tops, tiers, families and the existing Mechanic bypass restrictions are unchanged.

## Persistent evidence

`player.private.role.diplomatAttackedByAlly` records a per-game predicate:

- `false`: initialized for new players; no admissible allied attack recorded.
- `true`: an admissible allied attack was recorded; remains true across rounds.
- absent: legacy snapshot with unknown history; never treated as false.

Combat validation records positive evidence only for a revealed, non-cancelled
attack against a Diplomat by another player of the same true army. Existing
positive evidence in the current combat collection is retained before that
collection is replaced. Old combats are not replayed. The flag is not projected.

Final scoring awards 0 role PM when positive evidence exists, and 3 only when
the stored predicate is explicitly false and there is no contradictory current
combat evidence. If the history is absent and cannot be established from current
combat evidence, scoring throws `DIPLOMAT_HISTORY_UNKNOWN` without committing a
partial result.

## Existing snapshots

No migration or live snapshot update is performed by this change. Older games
remain loadable, but a Diplomat with unknown history cannot be silently certified
at final scoring. A newly observed admissible allied attack establishes positive
evidence even when the older history is missing.

Never backfill false merely because the current combat collection is empty.
Certifying a clean legacy history requires complete trusted historical evidence
and a separately approved recovery procedure. If that evidence has already been
lost, the snapshot alone cannot reconstruct it. Restarting does not repair it.
