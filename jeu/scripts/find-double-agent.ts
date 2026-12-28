import pg from "pg";
import { PostgresGameRepository } from "../apps/server/src/persistence";

async function main() {
  const pool = new pg.Pool({
    host: "127.0.0.1",
    port: 5432,
    database: "ant_db",
    user: "postgres",
    password: process.env.PGPASSWORD
  });

  try {
    const repository = new PostgresGameRepository({
      async query<T = unknown>(sql: string, params: readonly unknown[]) {
        const result = await pool.query(sql, [...params]);
        return {
          rows: result.rows as T[],
          rowCount: result.rowCount ?? 0
        };
      }
    });

    const game = await repository.get("ant-dev-m4");

    if (!game) {
      throw new Error("Partie ant-dev-m4 introuvable");
    }

    console.log("Phase :", game.phase);

    for (const player of Object.values(game.players)) {
      if (player.private.identity?.roleId === "DOUBLE_AGENT") {
        console.log("Agent Double :", player.id);

const cover = player.private.intelRole;

console.log("Type de couverture :", cover.coverType ?? "AUCUN");
console.log("Fausse identité :", cover.coverValue ?? "AUCUNE");
console.log("Charges restantes :", cover.doubleAgentCoverCharges);
console.log("Activée cette manche :", cover.doubleAgentCoverUsedThisRound);
console.log("Couverture consommée :", cover.coverConsumed);
      }
    }
  } finally {
    await pool.end();
  }
}

main().catch(console.error);


