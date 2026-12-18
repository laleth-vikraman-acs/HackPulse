import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const land = process.argv.includes("--land");
const probe = process.argv.includes("--performance");
const riskSuite = land || probe || process.argv.includes("--department");
const port = riskSuite ? 3177 : 3175,
  hostname = "127.0.0.1",
  baseURL = "http://" + hostname + ":" + port;
Object.assign(process.env, {
  NODE_ENV: "development",
  OPENAI_API_KEY: "",
  AI_DEVICE: "cpu",
  TEST_BUILD: "1",
  RISK_TEST: riskSuite ? "1" : "0",
  DB_FILE: join(mkdtempSync(join(tmpdir(), "ent-")), "qa.sqlite"),
  OTP_PROVIDER: "development",
  DEV_MOBILES: "9000000001,9000000002",
  DOCUMENT_KEY: randomBytes(32).toString("base64"),
  AUTH_SECRET: randomBytes(48).toString("hex"),
  APP_ORIGIN: baseURL,
});
const password = randomBytes(24).toString("hex");
execFileSync(process.execPath, ["scripts/setup.mjs", "department"], {
  env: {
    ...process.env,
    DEPT_ID: "TEST-OFFICE",
    DEPT_PASSWORD: password,
    DEPT_EMAIL: "office@example.test",
    DEPT_NAME: "Demo Officer",
  },
});
const { default: next } = await import("next");
const app = next({ dev: true, hostname, port });
await app.prepare();
const handle = app.getRequestHandler();
const server = createServer((req, res) => handle(req, res));
server.on("upgrade", app.getUpgradeHandler());
await new Promise((resolve) => server.listen(port, hostname, resolve));
try {
  const { suite } = await import(
    riskSuite
      ? "./department.mjs"
      : process.argv.includes("--citizen")
        ? "./citizen.mjs"
        : process.argv.includes("--ai")
          ? "./intelligence.mjs"
          : process.argv.includes("--requests")
            ? "./requests.mjs"
            : "./check.mjs"
  );
  await suite(
    baseURL,
    password,
    land
      ? (await import("./phase9.mjs")).seed
      : probe
        ? (await import("./perf.mjs")).seed
        : null,
  );
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  server.close();
  await app.close();
  process.exit(process.exitCode || 0);
}
