import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { transaction, run } from "../src/lib/db.ts";
if (process.env.NODE_ENV === "production") throw Error("Development only");
Object.assign(process.env, {
  NODE_ENV: "development",
  DB_FILE: ".data/demo/fictional.sqlite",
  APP_ORIGIN: "http://localhost:3176",
  OTP_PROVIDER: "development",
  AUTH_SECRET: randomBytes(48).toString("hex"),
  DEV_MOBILES: "9000000001,9000000002",
  PROPERTY_DEMO: "1",
});
transaction(() => {
  for (const [number, sub] of [
    ["125", "2A"],
    ["126", "2A"],
    ["127", "2A"],
    ["128", "2A"],
    ["129", "2A"],
    ["130", "2A"],
    ["145", "1A"],
    ["145", "1B"],
    ["145", "2A"],
    ["", ""],
  ])
    run("INSERT OR IGNORE INTO demo_catalog VALUES (?,?)", number, sub);
});
console.log("Fictional records only. Open http://localhost:3176");
spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", "3176"],
  { stdio: "inherit" },
).on("exit", (code) => (process.exitCode = code ?? 1));
