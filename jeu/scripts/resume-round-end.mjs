// Explicit local administration only. Never imported by the game server.
import { createRequire } from "node:module";
import { createInterface } from "node:readline/promises";
import { runRoundEndAdminCli } from "../apps/server/src/round-end-admin-cli.ts";

const requireServer = createRequire(new URL("../apps/server/package.json", import.meta.url));
void runRoundEndAdminCli(process.argv.slice(2), process.env, {
  async connect(config) {
    const { Client } = requireServer("pg");
    const client = new Client(config);
    try { await client.connect(); return client; }
    catch { await client.end().catch(() => {}); throw new Error("CONNECTION_FAILED"); }
  },
  async confirm(phrase) {
    if (!process.stdin.isTTY || !process.stdout.isTTY) return "";
    const prompt = createInterface({ input: process.stdin, output: process.stdout });
    try { return await prompt.question(`Confirmation obligatoire : tapez exactement « ${phrase} » : `); }
    finally { prompt.close(); }
  },
  output(value) { process.stdout.write(JSON.stringify(value) + "\n"); }
}).then(code => { process.exitCode = code; }).catch(() => {
  process.stderr.write("ADMIN_OPERATION_FAILED\n"); process.exitCode = 1;
});
