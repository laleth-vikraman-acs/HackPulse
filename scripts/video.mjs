import { randomBytes, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import { once } from "node:events";
import assert from "node:assert/strict";
if (process.env.NODE_ENV === "production") throw Error("Local rehearsal only");
const hostname = "127.0.0.1",
  port = 3180,
  baseURL = "http://" + hostname + ":" + port;
const password = "Video-" + randomBytes(8).toString("hex");
Object.assign(process.env, {
  NODE_ENV: "development",
  VIDEO_DEMO: "1",
  PROPERTY_DEMO: "1",
  TEST_BUILD: "0",
  APP_ORIGIN: baseURL,
  OTP_PROVIDER: "development",
  DEV_MOBILES: "9000000001,9000000002",
  VIDEO_PASSWORD: password,
  DB_FILE: join(
    mkdtempSync(join(tmpdir(), "nizha-video-")),
    "fictional.sqlite",
  ),
  AUTH_SECRET: randomBytes(48).toString("hex"),
  DOCUMENT_KEY: randomBytes(32).toString("base64"),
  OPENAI_API_KEY: "",
  INV_MODEL: "",
  AI_DEVICE: "cpu",
  LAND_GEOJSON_URL: "",
  LAND_GEO_TOKEN: "",
});
const server = createServer();
server.listen(port, hostname);
await once(server, "listening");
try {
  execFileSync(process.execPath, ["scripts/setup.mjs", "department"], {
    env: {
      ...process.env,
      DEPT_ID: "TEST-OFFICE",
      DEPT_PASSWORD: password,
      DEPT_NAME: "Meena Raj · Demo",
      DEPT_EMAIL: "reviewer@example.test",
    },
  });
  const { run } = await import("../src/lib/db.ts");
  for (const pair of [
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
    run("INSERT INTO demo_catalog VALUES(?,?)", ...pair);
  const { default: next } = await import("next");
  const app = next({ dev: true, hostname, port });
  await app.prepare();
  const handle = app.getRequestHandler();
  let ready = false;
  server.on("request", (req, res) => {
    if (req.headers.host !== hostname + ":" + port) {
      res.writeHead(403);
      res.end();
      return;
    }
    if (!ready && req.headers["x-rehearsal"] !== password) {
      res.writeHead(503, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(
        '<meta http-equiv="refresh" content="4"><h2>Preparing the fictional case…</h2><p>Processing documents and building the report. This page reloads automatically.</p>',
      );
      return;
    }
    return handle(req, res);
  });
  server.on("upgrade", app.getUpgradeHandler());
  const { suite } = await import("../tests/department.mjs");
  await suite(baseURL, password, prepare, true);
  ready = true;
  console.log("VIDEO READY " + baseURL + "/demo");
} catch (e) {
  console.error(e);
  process.exit(1);
}

async function prepare({ aid, ctx, stranger, dept, baseURL, doc }) {
  const headers = { Origin: baseURL },
    url = "/api/land",
    inv = "/api/investigations";
  const post = async (c, path, data) => {
    const r = await c.request.post(path, { headers, data });
    assert(r.ok(), data.action + " " + r.status());
    return r.json();
  };
  const get = async (c, path = url + "?aid=" + aid) => {
    const r = await c.request.get(path);
    assert(r.ok(), path + " " + r.status());
    return r.json();
  };
  const save = async (c, action, input) => {
    const revision =
      action === "respond" || action === "accept"
        ? undefined
        : (await get(c)).revision;
    const r = await c.request.post(url, {
      headers,
      multipart: {
        payload: JSON.stringify({ action, aid, revision, ...input }),
      },
    });
    assert(r.ok(), action + " " + r.status());
    return action === "previewReport" ? r.headers()["x-preview"] : r.json();
  };
  const property = (await get(ctx)).place;
  const ids = Array.from({ length: 7 }, () => randomUUID());
  const relatives = [
    ["R. Muthu", "Father", []],
    ["Lakshmi", "Mother", []],
    ["Kavitha Devi", "Applicant", [0, 1]],
    ["Arun Kumar", "Brother", [0, 1]],
    ["Revathi", "Sister", [0, 1]],
    ["Nila", "Daughter", [2]],
    ["Kavin", "Son", [2]],
  ];
  for (const [i, [name, relation, parents]] of relatives.entries())
    await post(ctx, "/api/citizen", {
      action: "family",
      member: {
        id: ids[i],
        name,
        relation,
        parents: parents.map((j) => ids[j]),
        partners: i === 1 ? [ids[0]] : [],
        living: i ? "Living" : "Deceased",
        residence: "",
        participation: i === 3 ? "Objects" : i ? "Reported" : "",
        notes: "Fictional demonstration",
        doc: i ? "" : doc,
        pid: property.id,
        evidence: i ? "Reported" : "Documented",
      },
    });
  const { project9 } = await import("../src/lib/geo9.ts");
  const square = (d) => [
    [78, 11],
    [78 + d, 11],
    [78 + d, 11 + d],
    [78, 11 + d],
    [78, 11],
  ];
  const target = 2.5 * 4046.8564224;
  let side = 0.001;
  for (let i = 0; i < 4; i++)
    side *= Math.sqrt(target / project9(square(side)).total);
  const { view } = await save(ctx, "boundary", {
    boundary: {
      shape: square(side),
      notes:
        "Illustrative square only. Not a survey or the real property location.",
      source: "DEMONSTRATION_GEOMETRY",
    },
  });
  const plan = {
    name: "A · Five equal portions",
    mode: "Equal",
    angle: 0,
    people: ids.slice(2).map((id) => ({ id, value: "" })),
    area: target,
    reserve: 0,
    road: 0,
    constraints:
      "Hypothetical participants only. Check road access before any subdivision.",
    geometry: view.geometry,
  };
  const a = await save(ctx, "plan", { plan });
  const { token } = await save(ctx, "invite", {
    person: ids[3],
    proposal: a.view.events[0].seq,
    doc,
  });
  const { id } = await save(stranger, "accept", { token });
  await save(stranger, "respond", {
    id,
    choice: "Object",
    comment: "Please leave space for a shared access path.",
  });
  await save(ctx, "plan", {
    plan: {
      ...plan,
      name: "B · Shared access",
      reserve: 5 * 40.468564224,
      angle: 90,
      road: 1,
    },
  });
  let visit = {
    inspector: "",
    date: "",
    purpose: "Check recorded extent and shared access",
    points: [],
    method: "",
    edges: "",
    neighbours: "",
    observation: "",
    discrepancy: "",
    shape: null,
  };
  for (const state of [
    "REQUESTED",
    "ASSIGNED",
    "SCHEDULED",
    "IN_PROGRESS",
    "EVIDENCE_SUBMITTED",
    "REVIEW_REQUIRED",
    "COMPLETED",
  ]) {
    visit = {
      ...visit,
      state,
      ...(state === "ASSIGNED" ? { inspector: "TEST-OFFICE" } : {}),
      ...(state === "SCHEDULED"
        ? { date: new Date().toISOString().slice(0, 10) }
        : {}),
      ...(state === "EVIDENCE_SUBMITTED"
        ? {
            measured: target,
            method: "Simulated manual measurement",
            edges: "Illustrative square",
            observation:
              "Shared access requested by family. Confirm with a qualified surveyor.",
            discrepancy: "Sale deed records 25 cents more than patta.",
          }
        : {}),
    };
    await save(dept, "visit", { visit });
  }
  const details = async () => get(dept, inv + "?aid=" + aid);
  const command = async (action, extra = {}) =>
    post(dept, inv, {
      action,
      aid,
      rid: (await details()).current?.id || "",
      ...extra,
    });
  await command("start");
  const { tick } = await import("../src/lib/investigation/engine.ts");
  for (let i = 0; i < 25 && (await tick()); i++) {}
  const r = (await details()).current;
  for (const f of r.memory.findings)
    await command("decision", {
      subject: f.id,
      value: "CONFIRMED",
      reason: "Demo reviewer noted the issue. No title decision.",
    });
  for (const c of r.memory.risk.claims.filter((c) => c.points && !c.suppressed))
    await command("riskReview", {
      subject: c.id,
      value: "CONFIRMED",
      reason: "Demo review of the document comparison.",
    });
  for (const subject of ["details", "documents", "inspection"])
    await command("check", { subject });
  await command("finish");
  const text =
    "FICTIONAL WALKTHROUGH · Survey 125/2A\n\nThe patta records 2.50 acres. The sale deed records 2.75 acres. The 25-cent difference needs verification.\n\nThe family requested a common access path. Neither scenario establishes legal shares.\n\nNext steps · Obtain the missing relationship evidence and request an authorized survey before a name update.\n\nஅடுத்த படி · பரப்பளவு வேறுபாட்டை உரிய அலுவலரிடம் சரிபார்க்கவும்.";
  const approval = await save(dept, "previewReport", { text });
  await save(dept, "publish", {
    text,
    approval,
    checked: true,
    approved: true,
  });
  for (const c of [ctx, stranger, dept])
    await post(c, "/api/auth", { action: "logout" });
}
