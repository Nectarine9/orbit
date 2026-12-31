import { writeFileSync } from "node:fs";

const databaseId = process.env.ORBIT_D1_ID?.trim();
if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(databaseId ?? "")) {
  throw new Error("Set ORBIT_D1_ID to the existing curtis-orbit D1 database UUID.");
}

const config = {
  name: "curtis-orbit",
  main: "worker.mjs",
  compatibility_date: "2025-12-01",
  keep_vars: true,
  d1_databases: [
    { binding: "DB", database_name: "curtis-orbit", database_id: databaseId },
  ],
};
writeFileSync("wrangler.json", JSON.stringify(config, null, 2) + "\n");
