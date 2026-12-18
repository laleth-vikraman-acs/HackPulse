import { chromium } from "playwright";
import { DatabaseSync } from "node:sqlite";
import { writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { fork } from "node:child_process";
import { once } from "node:events";
process.env.PROBE ||= "local";
if (!/^[a-z0-9_-]+$/i.test(process.env.PROBE))
  throw Error("Invalid probe name");
const median = (a) => a.sort((a, b) => a - b)[Math.floor(a.length / 2)];
const start = () => performance.now();
const sql =
  "SELECT count(*) n FROM review_queue q JOIN applications a ON q.aid=a.id WHERE a.submitted IS NOT NULL AND (q.reviewer IS NULL OR q.reviewer=?) AND EXISTS(SELECT 1 FROM notifications n WHERE n.aid=q.aid AND n.uid=? AND n.seen=0)";
export async function seed({ db, aid, ctx, dept, baseURL, doc, otp, ocr }) {
  const rid = await dept.request.post("/api/investigations", {
    headers: { Origin: baseURL },
    data: { aid, action: "start" },
  });
  if (!rid.ok()) throw Error("start");
  const { tick } = await import("../src/lib/investigation/engine.ts");
  const t = start();
  for (let i = 0; i < 16 && (await tick()); i++) {}
  const worker = Math.round(start() - t);
  const officer = db.prepare("select uid from department_profiles").get().uid;
  db.exec("BEGIN");
  for (let i = 1; i <= 200; i++) {
    const id = randomUUID();
    db.prepare(
      "INSERT INTO applications SELECT ?,uid,pid,service,status,version,form,place,updated-?,submitted-?,?,snapshot FROM applications WHERE id=?",
    ).run(id, i, i, "PERF-" + i, aid);
    db.prepare(
      "INSERT INTO review_queue(aid,reviewer) VALUES(?,'TEST-OFFICE')",
    ).run(id);
    for (let k = 0; k < 5; k++)
      db.prepare(
        "insert into notifications(uid,aid,event,at,dedup) values(?,?,'RESPONDED',?,?)",
      ).run(officer, id, Date.now(), randomUUID());
  }
  db.exec("COMMIT");
  const tokens = await Promise.all(
    [ctx, dept].map(
      async (c) => (await c.cookies()).find((x) => x.name === "ent").value,
    ),
  );
  const args = { aid, doc, tokens, oid: officer, otp, ocr, worker };
  if (!process.env.ONLY_PROD) await profile(baseURL, args, "dev");
  const child = fork("tests/perf.mjs", ["production"], {
    env: {
      ...process.env,
      NODE_ENV: "production",
      APP_ORIGIN: "http://127.0.0.1:3181",
      TEST_BUILD: "0",
      RISK_TEST: "0",
      OTP_PROVIDER: "twilio",
    },
  });
  child.send(args);
  const [code] = await once(child, "exit");
  if (code !== 0) throw Error("production probe");
}
if (process.argv[2] === "production")
  process.once("message", async (args) => {
    try {
      const { default: next } = await import("next");
      const app = next({ dev: false, hostname: "127.0.0.1", port: 3181 });
      await app.prepare();
      const server = (await import("node:http")).createServer(
        app.getRequestHandler(),
      );
      server.listen(3181, "127.0.0.1");
      await once(server, "listening");
      await profile(process.env.APP_ORIGIN, args, "production");
      process.exit(0);
    } catch (e) {
      console.error(e);
      process.exit(1);
    }
  });
async function profile(
  baseURL,
  { aid, doc, tokens, oid, otp, ocr, worker },
  mode,
) {
  const db = new DatabaseSync(process.env.DB_FILE);
  const query = db.prepare(sql);
  const timings = [];
  for (let i = 0; i < 25; i++) {
    const t = start();
    query.get("TEST-OFFICE", oid);
    timings.push(start() - t);
  }
  const result = {
    mode,
    otp,
    ocr,
    worker,
    db: median(timings),
    plan: db
      .prepare("explain query plan " + sql)
      .all("TEST-OFFICE", oid)
      .map((x) => x.detail),
    routes: {},
    errors: [],
    api: {},
  };
  const chrome = await chromium.launch({ channel: "chrome" });
  try {
    for (const [role, routes] of [
      [-1, { home: "/", login: "/citizen/login" }],
      [
        0,
        {
          citizen: "/citizen/dashboard",
          property: "/citizen/properties",
          viewer: "/intelligence?scope=" + aid + "&doc=" + doc,
        },
      ],
      [
        1,
        {
          office: "/department/dashboard",
          case: "/department/applications/" + aid,
        },
      ],
    ]) {
      const context = await chrome.newContext({
        baseURL,
        reducedMotion: "reduce",
      });
      if (role >= 0)
        await context.addCookies([
          {
            domain: "127.0.0.1",
            path: "/",
            name: mode === "dev" ? "ent" : "__Host-ent",
            value: tokens[role],
            secure: mode !== "dev",
            httpOnly: true,
          },
        ]);
      const page = await context.newPage();
      page.on("pageerror", (e) => result.errors.push(e.message.slice(0, 100)));
      page.on("console", (m) => {
        if (m.type() === "error") result.errors.push(m.text().slice(0, 110));
      });
      await page.addInitScript(() => {
        window.metrics = { lcp: 0, cls: 0, event: 0 };
        for (const type of [
          "largest-contentful-paint",
          "layout-shift",
          "event",
        ])
          new PerformanceObserver((list) => {
            for (const e of list.getEntries()) {
              if (type === "largest-contentful-paint")
                metrics.lcp = e.startTime;
              else if (type === "layout-shift" && !e.hadRecentInput)
                metrics.cls += e.value;
              else if (type === "event" && e.interactionId)
                metrics.event = Math.max(metrics.event, e.duration);
            }
          }).observe({ type, buffered: true, durationThreshold: 16 });
      });
      for (const [name, url] of Object.entries(routes)) {
        const visits = [];
        for (let i = 0; i < 4; i++) {
          const r = await page.goto(url, { waitUntil: "load", timeout: 90000 });
          if (
            r.status() !== 200 ||
            new URL(page.url()).pathname !== url.split("?")[0]
          )
            throw Error(name + " " + r.status() + " " + page.url());
          if (name === "viewer")
            await page
              .locator(".paper5 img")
              .first()
              .waitFor({ timeout: 12000 })
              .catch(async (e) => {
                console.log(
                  result.errors.slice(-4),
                  (await page.locator("body").innerText()).slice(0, 170),
                );
                throw e;
              });
          await page.waitForTimeout(i === 3 ? 850 : 180);
          visits.push(
            await page.evaluate(() => {
              const nav = performance.getEntriesByType("navigation")[0],
                entries = performance.getEntriesByType("resource");
              return {
                ...metrics,
                load: Math.round(nav.loadEventEnd),
                ttfb: Math.round(nav.responseStart),
                js: entries
                  .filter((r) => r.name.split("?")[0].endsWith(".js"))
                  .reduce((s, r) => s + r.decodedBodySize, 0),
                req: entries.length,
                heap: performance.memory.usedJSHeapSize,
              };
            }),
          );
        }
        const cold = visits.shift();
        const last = visits.at(-1);
        last.js = await page.evaluate(async () => {
          const scripts = [
            ...new Set(
              performance
                .getEntriesByType("resource")
                .map((e) => e.name)
                .filter(
                  (u) =>
                    u.startsWith(location.origin + "/_next/") &&
                    u.split("?")[0].endsWith(".js"),
                ),
            ),
          ];
          return (
            await Promise.all(
              scripts.map(
                async (u) =>
                  (
                    await (
                      await fetch(u, { cache: "force-cache" })
                    ).arrayBuffer()
                  ).byteLength,
              ),
            )
          ).reduce((a, b) => a + b, 0);
        });
        if (name === "home" || name === "case") {
          if (name === "home") {
            await page
              .locator("#services input")
              .pressSequentially("survey", { delay: 60 });
          } else {
            await page
              .locator(".search7 input")
              .pressSequentially("125", { delay: 60 });
          }
          await page.waitForTimeout(160);
          last.event = await page.evaluate(() => metrics.event);
        }
        result.routes[name] = {
          cold: cold.load,
          ...last,
          median: median(visits.map((v) => v.load)),
        };
        if (name === "case") {
          let calls = 0;
          page.on("request", (r) => {
            if (r.url().includes("/api/investigations")) calls++;
          });
          await page.waitForTimeout(12500);
          result.idle = calls;
        }
      }
      if (role >= 0)
        for (const url of role
          ? ["/api/investigations", "/api/investigations?aid=" + aid]
          : ["/api/citizen?section=dashboard"]) {
          const a = [];
          let bytes = 0;
          for (let i = 0; i < 8; i++) {
            const t = start();
            const r = await context.request.get(url);
            if (!r.ok()) throw Error(String(r.status()));
            bytes = (await r.body()).length;
            if (i) a.push(start() - t);
          }
          result.api[
            url.split("?aid")[0] + (url.includes("?aid") ? "-detail" : "")
          ] = { ms: median(a), bytes };
        }
      await context.close();
    }
    result.rss = process.memoryUsage().rss;
    writeFileSync(
      ".data/" + process.env.PROBE + "-" + mode + ".json",
      JSON.stringify(result),
    );
    console.log("PROFILE", mode, result.rss, result.errors.length);
  } finally {
    await chrome.close();
    db.close();
  }
}
