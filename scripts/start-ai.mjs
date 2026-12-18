import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { existsSync } from "node:fs";
import { once } from "node:events";
import { one } from "../src/lib/db.ts";

const production = process.argv.includes("--production");
const env = process.env;
if (production) {
  env.NODE_ENV = "production";
  if (!existsSync(".next/BUILD_ID")) throw Error("Run npm run build first");
  if (
    !env.APP_ORIGIN?.startsWith("https://") ||
    env.OTP_PROVIDER !== "twilio" ||
    !env.TWILIO_ACCOUNT_SID ||
    !env.TWILIO_AUTH_TOKEN ||
    !env.TWILIO_VERIFY_SERVICE_SID ||
    (env.AUTH_SECRET?.length || 0) < 32 ||
    Buffer.from(env.DOCUMENT_KEY || "", "base64").length !== 32 ||
    !env.DB_FILE ||
    env.TEST_BUILD === "1" ||
    env.PROPERTY_DEMO === "1"
  )
    throw Error(
      "Configure the dedicated production environment in .env.production.local",
    );
} else {
  env.NODE_ENV = "development";
  if (existsSync(".env.development.local"))
    process.loadEnvFile(".env.development.local");
}
const host = "127.0.0.1";
async function reserve(port) {
  const server = createServer((socket) => socket.destroy());
  server.listen(port, host);
  await once(server, "listening");
  return server;
}
const guard = await reserve(3182);
const check = await reserve(3174);
if (
  one(
    "SELECT 1 FROM worker_health WHERE at>? UNION ALL SELECT 1 FROM investigation_worker WHERE at>? LIMIT 1",
    Date.now() - 30000,
    Date.now() - 30000,
  )
)
  throw Error(
    "Workers already active. After stopping them wait 30 seconds before restarting.",
  );
check.close();
await once(check, "close");
const children = new Set();
let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  guard.close();
  for (const child of children) child.kill();
  process.exitCode = code;
}
function launch(args, retry = false) {
  if (stopping) return;
  const child = spawn(process.execPath, args, {
    stdio: "inherit",
    windowsHide: true,
  });
  children.add(child);
  child.once("error", () => stop(1));
  child.once("exit", (code) => {
    children.delete(child);
    if (!stopping && retry && code === 2)
      setTimeout(() => launch(args, true), 1000);
    else stop(code ?? 1);
  });
}
process.once("SIGINT", () => stop(0));
process.once("SIGTERM", () => stop(0));
launch([
  "node_modules/next/dist/bin/next",
  ...(production ? ["start"] : ["dev", "--webpack"]),
  "-H",
  host,
  "-p",
  "3174",
]);
launch(["scripts/investigate.mjs"]);
launch(["scripts/worker.mjs"], true);
