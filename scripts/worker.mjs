import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline";
import { resolve, delimiter } from "node:path";
import { existsSync } from "node:fs";
import { one, run, transaction } from "../src/lib/db.ts";
import { pack, source } from "../src/lib/jobs.ts";
import { unseal } from "../src/lib/seal.ts";
const once = process.argv.includes("--once");
const python =
  process.env.AI_PYTHON || resolve("ai-service/.venv/Scripts/python.exe");
const token = randomUUID();
const env = {
  PIPE_TOKEN: token,
  PYTHONUTF8: "1",
  PYTHONPATH: resolve(".data/pydeps") + delimiter + resolve("ai-service"),
  OMP_THREAD_LIMIT: "2",
  TORCH_FORCE_WEIGHTS_ONLY_LOAD: "1",
};
for (const k of [
  "SystemRoot",
  "PATH",
  "TEMP",
  "TMP",
  "USERPROFILE",
  "TESSDATA_DIR",
  "AI_DEVICE",
  "DOCRES_ROOT",
  "DOCRES_MODEL",
  "DOCRES_MODEL_SHA256",
  "DOCRES_MBD",
  "DOCRES_MBD_SHA256",
  "DOCRES_MAX",
  "PDF_PAGES",
  "IMAGE_PIXELS",
])
  if (process.env[k]) env[k] = process.env[k];
if (
  process.env.TEST_BUILD !== "1" &&
  existsSync(".data/models/docres.pkl") &&
  !env.DOCRES_MODEL
) {
  Object.assign(env, {
    DOCRES_ROOT: resolve(".data/research/DocRes"),
    DOCRES_MODEL: resolve(".data/models/docres.pkl"),
    DOCRES_MODEL_SHA256:
      "1d6a89d754fe1e58ffd1865eab0ef3f03344798d39197b2d9a77ce4fbc8c02fd",
    DOCRES_MBD: resolve(".data/models/mbd.pkl"),
    DOCRES_MBD_SHA256:
      "7c2dc15a6b0e613adf7c3a794891f44caef544b92c5898ac610ae689e9cd9085",
  });
}
env.DOCRES_MAX ||= "640";
if (!existsSync(python)) throw Error("Configure AI_PYTHON");
const child = spawn(python, ["-u", "ai-service/worker.py"], {
  stdio: ["pipe", "pipe", "ignore"],
  env,
  windowsHide: true,
});
const send = (x) => child.stdin.write(JSON.stringify({ ...x, token }) + "\n");
let current = null,
  started = 0,
  idle = Date.now(),
  ready = false;
function status(job, state) {
  run(
    "UPDATE processing SET state=?,updated=? WHERE id=? AND lease=?",
    state,
    Date.now(),
    job.id,
    token,
  );
  run(
    "INSERT INTO processing_log VALUES(?,?,?,?)",
    job.id,
    job.cursor,
    state,
    Date.now(),
  );
}
function finish(result) {
  const j = current;
  if (!j) return;
  const match = one(
    "SELECT id FROM processing WHERE id=? AND lease=?",
    j.id,
    token,
  );
  if (!match) return;
  if (result) {
    const { enhanced, ...meta } = result;
    meta.job = j.id;
    meta.document = j.doc;
    meta.version = j.hash;
    meta.settings = JSON.parse(j.settings);
    meta.processed = Date.now();
    run(
      "INSERT OR REPLACE INTO analysis_pages VALUES(?,?,?,?,?)",
      j.id,
      j.cursor,
      pack(j.uid, meta),
      enhanced ? pack(j.uid, enhanced) : null,
      Date.now(),
    );
  }
  let n = j.cursor + 1;
  while (
    n <= j.total &&
    one("SELECT 1 FROM analysis_pages WHERE job=? AND page=?", j.id, n)
  )
    n++;
  const count = one(
    "SELECT count(*) n FROM analysis_pages WHERE job=?",
    j.id,
  ).n;
  const state =
    n <= j.total
      ? "QUEUED"
      : count === 0
        ? "FAILED"
        : count < j.total ||
            one(
              "SELECT 1 FROM processing_log WHERE job=? AND state='UNREADABLE' AND at>coalesce((SELECT max(at) FROM processing_log WHERE job=? AND state='QUEUED'),0)",
              j.id,
              j.id,
            )
          ? "PARTIALLY_COMPLETED"
          : "COMPLETED";
  status(j, state);
  run(
    "UPDATE processing SET cursor=?,lease=NULL,attempt=0 WHERE id=?",
    Math.min(j.total, n),
    j.id,
  );
}
function end(result) {
  transaction(() => {
    if (
      result?.quality.grade === "PARTIALLY_UNREADABLE" &&
      one("SELECT 1 FROM processing WHERE id=? AND lease=?", current.id, token)
    )
      status(current, "UNREADABLE");
    finish(result);
  });
  current = null;
}
createInterface({ input: child.stdout }).on("line", (line) => {
  try {
    const m = JSON.parse(line);
    if (m.health) {
      ready = true;
      run(
        "INSERT OR REPLACE INTO worker_health VALUES(1,?,?)",
        JSON.stringify(m.health),
        Date.now(),
      );
      return;
    }
    if (!current) return;
    if (m.state) {
      if (
        one(
          "SELECT 1 FROM processing WHERE id=? AND lease=?",
          current.id,
          token,
        )
      )
        status(current, m.state);
      return;
    }
    if (m.error) console.warn("Page failed", m.error);
    end(m.result);
  } catch {
    console.warn("Worker result could not be saved");
    if (current) end(null);
  }
});
child.on("exit", (code) => process.exit(code || 0));
process.on("exit", () => child.kill());
const loop = setInterval(() => {
  if (!ready) return;
  const now = Date.now();
  if (current) {
    if (now - started > 120000) {
      end(null);
      child.kill();
      process.exit(2);
    }
    if (now - started > 2000)
      run(
        "UPDATE processing SET updated=? WHERE id=? AND lease=?",
        now,
        current.id,
        token,
      );
    return;
  }
  if (now - idle > 15000) {
    idle = now;
    send({ ping: true });
  }
  if (
    !once &&
    !one(
      "SELECT 1 FROM processing WHERE state='QUEUED' UNION ALL SELECT 1 FROM processing WHERE lease IS NOT NULL AND updated<? LIMIT 1",
      now - 20000,
    )
  )
    return;
  current = transaction(() => {
    run(
      "UPDATE processing SET lease=NULL,state=CASE WHEN attempt>=3 THEN 'FAILED' ELSE 'QUEUED' END WHERE lease IS NOT NULL AND updated<?",
      now - 20000,
    );
    if (one("SELECT 1 FROM processing WHERE lease IS NOT NULL")) return null;
    const j = one(
      "SELECT * FROM processing WHERE state='QUEUED' ORDER BY updated LIMIT 1",
    );
    if (j)
      run(
        "UPDATE processing SET lease=?,attempt=attempt+1,updated=?,state='INSPECTING' WHERE id=?",
        token,
        now,
        j.id,
      );
    return j;
  });
  if (!current) {
    if (once) {
      clearInterval(loop);
      child.stdin.end();
    }
    return;
  }
  started = now;
  try {
    const j = current,
      r = source(j.uid, j.doc, true);
    if (!r || r.hash !== j.hash) throw Error();
    send({
      ...JSON.parse(j.settings),
      mime: r.mime,
      page: j.cursor,
      data: unseal(r, j.uid).toString("base64"),
    });
  } catch {
    end(null);
  }
}, 400);
