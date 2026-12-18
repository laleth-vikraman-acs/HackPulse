import { blank } from "../src/lib/property.ts";
import { chromium } from "playwright";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
export async function suite(baseURL, password, probe, recording=false) {
  const db = new DatabaseSync(process.env.DB_FILE),
    browser = await chromium.launch({ channel: "chrome" });
  const extraHTTPHeaders=recording?{"x-rehearsal":password}:undefined;const ctx = await browser.newContext({ baseURL,extraHTTPHeaders, reducedMotion: "reduce" }),
    page = await ctx.newPage();
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const api = "/api/applications",
    ai = "/api/intelligence",
    headers = { Origin: baseURL };
  const auth = async (c, data) =>
    (await c.request.post("/api/auth", { headers, data })).json();
  async function sign(c, mobile) {
    const { pending } = await auth(c, {
      action: "register",
      mobile,
      profile: {
        name: recording&&mobile==="9000000002"?"Arun Kumar":"Kavitha Devi",
        language: "en",
        district: "",
        email: "",
        consent: true,
      },
    });
    assert(pending);
    assert(
      (
        await auth(c, {
          action: "verify",
          id: pending.id,
          purpose: "register",
          code: pending.inbox,
        })
      ).ok,
    );
  }
  const post = async (data) =>
    (await ctx.request.post(api, { headers, data })).json();
  const $ = (s) => page.locator(s),
    click = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
  async function shot(name, p = page) {
    for (const width of [
      320, 360, 375, 390, 430, 768, 820, 1024, 1280, 1366, 1440, 1920,
    ]) {
      await p.setViewportSize({ width, height: 960 });
      await p.evaluate(() => document.fonts.ready);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name + " overflow " + width,
      );
      assert(
        await p.evaluate(() =>
          [...document.querySelectorAll(".blue6")].every(
            (el) => getComputedStyle(el).color === "rgb(255, 255, 255)",
          ),
        ),
        name + " primary contrast",
      );
      if (width === 390 && p === page)
        assert(await p.locator(".bottom6").isVisible());
      if ([390, 1440].includes(width))
        await p.screenshot({
          caret: "initial",
          path:
            "screenshots/office-" +
            name +
            (width === 390 ? "-mobile" : "") +
            ".png",
          fullPage: true,
          animations: "disabled",
          style:
            ".bottom6{position:absolute!important;top:auto!important;bottom:0!important}.cit6{position:relative}.cit6 .side6{position:absolute!important;max-height:100vh}.top6,.head7{position:static!important}.tracking6{scroll-margin:0}",
        });
    }
    console.log("Captured", name);
  }
  try {
    const hub = "/api/citizen",
      call = (c, data) => c.request.post(hub, { headers, data }),
      ok = async (c, data) => {
        const r = await call(c, data);
        assert.equal(r.status(), 200, JSON.stringify(data));
        return r.json();
      };
    const get = async (c, url = "?section=dashboard") =>
      (await c.request.get(hub + url)).json();
    const route = "/citizen/",
      go = async (s) => {
        await page.goto(route + s);
        await page.waitForSelector(".top6");
        await page.evaluate(() => document.fonts.ready);
      };
    if (probe) await auth(ctx, { action: "logout" });
    const ot = performance.now();
    await sign(ctx, "9000000001");
    const otp = performance.now() - ot;
    const stranger = await browser.newContext({ baseURL,extraHTTPHeaders });
    await sign(stranger, "9000000002");
    const dept = await browser.newContext({ baseURL,extraHTTPHeaders });
    assert(
      (
        await auth(dept, {
          action: "department",
          login: "TEST-OFFICE",
          password,
        })
      ).ok,
    );
    const empty = await get(ctx);
    assert.deepEqual(
      [
        empty.docs.length,
        empty.properties.length,
        empty.tasks,
        empty.apps.length,
      ],
      [0, 0, 0, 0],
    );
    const uid = db
        .prepare("SELECT uid FROM citizen_profiles ORDER BY uid")
        .get().uid,
      pid = randomUUID();
    db.prepare(
      "INSERT INTO properties(id,uid,state,step,version,details,demo,updated) VALUES(?,?,'saved',5,1,?,'[]',?)",
    ).run(
      pid,
      uid,
      JSON.stringify({
        ...blank(),
        district: "Coimbatore",
        taluk: "Annur",
        village: "Vadavalli",
        nickname: "Orchard",
        number: "125",
        sub: "2A",
        holderName: recording?"R. Muthu":"Kavitha",
        role: "child",
        area: "2.50",
        unit: "acres",
      }),
      Date.now(),
    );
    const aid = randomUUID(),
      service = "inheritance-name-update";
    await post({ action: "start", id: aid, service, pid });
    const { PDFDocument } = await import("pdf-lib");
    async function upload(kind, heading, lines, id = aid) {
      const pdf = await PDFDocument.create(),
        p = pdf.addPage();
      [heading, "FICTIONAL DEMO ONLY", ...lines].forEach((s, i) =>
        p.drawText(s, { x: 45, y: 780 - 36 * i, size: 16 }),
      );
      const r = await ctx.request.post(api, {
        headers,
        multipart: {
          id,
          kind,
          file: {
            name: heading + ".pdf",
            mimeType: "application/pdf",
            buffer: Buffer.from(await pdf.save()),
          },
        },
      });
      assert.equal(r.status(), 200);
      return (await r.json()).doc;
    }
    const base = [
      "Village: Vadavalli",
      "District: Coimbatore",
      "Taluk: Annur",
      "Date: 2013-01-01",
      "Interest: Full",
      "Survey number: 125/2A",
    ];
    const docs = [
      await upload("Patta", "Patta", [
        ...base,
        "Holder: R. Muthu",
        "Area: 2.50 acres",
      ]),
      await upload("sale", "Sale Deed", [
        ...base,
        "Seller: P. Kumar",
        "Buyer: R. Muthu",
        "Area: 2.75 acres",
        "Document number: 112/2013",
      ]),
      await upload("death", "Death Certificate", [
        "Deceased: R. Muthu",
        "Date of death: 2014-03-15",
      ]),
    ];
    const form = JSON.parse(
      db.prepare("SELECT form FROM applications WHERE id=?").get(aid).form,
    );
    form.answers = {
      holder: "R. Muthu",
      relation: "Daughter",
      death: "Yes",
      heir: "No",
      will: "No",
      settlement: "No",
      family: "No",
      away: "No",
      dispute: "No",
      prior: "No",
      notes: recording?"My father passed away in 2014. Please check the 25-cent difference between our records before a name update.":"Fictional test. My father died twelve years ago.",
    };
    form.missing = {
      heir: { reason: "Never received it|கிடைக்கவில்லை", note: "" },
    };
    form.links = docs.map((d) => ({
      id: d.id,
      kind: d.kind,
      label: d.name,
      year: "",
      date: "",
      survey: "",
      description: "",
    }));
    form.step = 4;
    const sub = await post({
      action: "submit",
      id: aid,
      form,
      version: 1,
      consent: true,
    });
    assert(sub.ref, JSON.stringify(sub));
    const processDocs = () =>
      execFileSync(process.execPath, ["scripts/worker.mjs", "--once"], {
        timeout: 180000,
        stdio: "inherit",
      });
    const oc = performance.now();
    processDocs();
    const ocr = performance.now() - oc;
    await dept.request.post(api, {
      headers,
      data: { action: "review", id: aid },
    });
    if (probe)
      return await probe({
        stranger,
        db,
        aid,
        uid,
        ctx,
        dept,
        baseURL,
        doc: docs[0].id,
        otp,
        ocr,
      });
    const off = await dept.newPage(),
      url = "/api/investigations",
      route7 = "/department/applications/" + aid;
    off.on("pageerror", (e) => errors.push(e.message));
    off.setDefaultTimeout(14000);
    const state = async () =>
      (await dept.request.get(url + "?aid=" + aid)).json();
    const command = async (action, extra = {}, expected = 200) => {
      const rid = (await state()).current?.id || "";
      const r = await dept.request.post(url, {
        headers,
        data: { aid, rid, action, ...extra },
      });
      assert.equal(r.status(), expected, action);
    };
    assert.equal((await ctx.request.get(url + "?aid=" + aid)).status(), 403);
    assert.equal(
      (await dept.request.get(url + "?aid=" + randomUUID())).status(),
      404,
    );
    const snapshot = await state();
    const cursor = url + "?aid=" + aid + "&since=" + snapshot.stamp;
    assert.equal((await dept.request.get(cursor)).status(), 204);
    assert.equal((await ctx.request.get(cursor)).status(), 403);
    const queueRevision = (await (await dept.request.get(url)).json()).revision;
    const revisionHeaders = { "x-queue-revision": queueRevision };
    assert.equal(
      (await dept.request.get(url, { headers: revisionHeaders })).status(),
      204,
    );
    const other = randomUUID();
    db.prepare(
      "INSERT INTO applications SELECT ?,uid,pid,service,status,version,form,place,updated,submitted,'SCOPE-TEST',snapshot FROM applications WHERE id=?",
    ).run(other, aid);
    db.prepare("INSERT INTO review_queue(aid) VALUES(?)").run(other);
    await command("start", { model: true }, 409);
    await command("start");
    assert.equal((await dept.request.get(cursor)).status(), 200);
    assert.equal(
      (await dept.request.get(url, { headers: revisionHeaders })).status(),
      200,
    );
    await command("start", {}, 409);
    const { tick, claimNext } =
      await import("../src/lib/investigation/engine.ts");
    await tick();
    assert.equal((await state()).current.state, "PLANNING");
    await command("pause");
    assert.equal(await tick(), false);
    await command("resume");
    const abandoned = claimNext();
    assert(abandoned);
    db.prepare("UPDATE investigations SET expires=1 WHERE id=?").run(
      abandoned.id,
    );
    await tick();
    let run = (await state()).current;
    assert.equal(run.retries, 1);
    assert.equal(run.mode, "RULE_BASED");
    const metrics = [];
    async function drain() {
      const start = performance.now();
      for (let i = 0; i < 18 && (await tick()); i++) {}
      const result = (await state()).current;
      metrics.push([
        result.version,
        result.state,
        Math.round(performance.now() - start),
        result.steps,
        result.memory.files.length,
        result.memory.findings.length,
        result.memory.tasks
          .filter((t) => t.state === "REUSED")
          .map((t) => t.agent),
      ]);
      console.log("Run", JSON.stringify(metrics.at(-1)), result.logs.at(-1));
      return result;
    }
    const see = async (name, tab) => {
      await off.locator(".tabs7 button").nth(tab).click();
      if (name === "documents") {
        const scan = off.frameLocator("iframe").locator(".paper5 img").first();
        await scan.waitFor();
        await scan.evaluate((img) => img.decode());
      }
      await shot(name, off);
    };
    await off.goto("/department/dashboard");
    await off.locator(".stats7").waitFor();
    await shot("overview", off);
    await off.goto("/department/applications");
    await off.locator(".caseRow7 a").first().waitFor();
    const search = off.getByPlaceholder("Search cases");
    await search.fill("unmatched-1234");
    assert.equal(await off.locator(".caseRow7 a").count(), 0);
    await search.fill("125");
    await off.locator(".caseRow7 a").first().waitFor();
    await search.fill("");
    await shot("applications", off);
    await off.locator(".caseRow7 a").first().click();
    await off.locator(".tabs7").waitFor();
    assert.equal(new URL(off.url()).pathname, route7);
    await shot("workspace", off);
    await see("graph", 2);
    run = await drain();
    assert.equal(run.state, "WAITING_FOR_APPROVAL");
    console.log("risk", run.memory.risk?.score, run.memory.risk?.coverage);
    assert.equal(run.memory.risk.score, 5);
    assert.equal(run.memory.tasks.length, 11);
    assert(run.logs.some((l) => l.tool === "assess_conflicts"));
    assert.equal((await state()).related.length, 1);
    db.prepare(
      "UPDATE review_queue SET reviewer='OTHER-OFFICER' WHERE aid=?",
    ).run(other);
    assert.equal((await state()).related.length, 0);
    assert.equal((await dept.request.get(url + "?aid=" + other)).status(), 404);
    assert(!JSON.stringify(await get(ctx)).includes("risk_assessments"));
    const f = run.memory.findings.find((f) => f.request === "heir");
    assert(f);
    const area = run.memory.findings.find((f) => f.title.includes("25 cents"));
    assert(area, JSON.stringify(run.memory.findings).slice(0, 500));
    const askTool = async (tool, version = 1, lang = "en") => {
      const res = await dept.request.get(
        url +
          "?aid=" +
          aid +
          "&version=" +
          version +
          "&tool=" +
          tool +
          "&lang=" +
          lang,
      );
      assert.equal(res.status(), 200, tool);
      const answer = await res.json();
      assert.equal(answer.tool, tool);
      assert(answer.answer.length);
      return answer;
    };
    assert.equal(
      (
        await ctx.request.get(url + "?aid=" + aid + "&tool=get_case_summary")
      ).status(),
      403,
    );
    assert.equal(
      (
        await dept.request.get(
          url + "?aid=" + randomUUID() + "&tool=get_case_summary",
        )
      ).status(),
      404,
    );
    assert.equal(
      (await dept.request.get(url + "?aid=" + aid + "&tool=publish")).status(),
      404,
    );
    assert.match(
      (await askTool("prepare_clarification_draft")).answer,
      /heir/i,
    );
    assert.match(
      (await askTool("get_missing_evidence", 1, "ta")).answer,
      /வாரிசு/,
    );
    assert.match(
      (await askTool("prepare_report_draft")).answer,
      /Human review required/,
    );
    for (const tool of [
      "get_case_summary",
      "get_submitted_documents",
      "get_extracted_evidence",
      "get_transaction_timeline",
      "get_pending_review_decisions",
      "get_investigation_findings",
    ])
      await askTool(tool);
    assert.equal((await get(ctx)).requests.length, 0);
    await off.reload();
    await off.locator(".tabs7").waitFor();
    await see("documents", 1);
    await see("family", 5);
    await see("survey", 6);
    await see("execution", 9);
    await see("timeline", 4);
    await see("comparison", 3);
    await off
      .locator(".find7 aside button")
      .filter({ hasText: "25 cents" })
      .click();
    await shot("comparison", off);
    const citation = await off
      .locator(".find7 a.cite7")
      .first()
      .getAttribute("href");
    assert.match(citation, /page=1&job=[a-f0-9-]+&reading=\d+/);
    const sourcePage = await dept.newPage();
    await sourcePage.goto(citation);
    await sourcePage
      .locator(".studio blockquote")
      .first()
      .waitFor({ timeout: 14000 });
    assert.match(
      await sourcePage.locator(".studio blockquote").first().innerText(),
      /2\.(50|75)/,
    );
    await sourcePage.close();
    await command("decision", { subject: area.id, value: "DISMISSED" }, 409);
    await command("decision", {
      subject: area.id,
      value: "NEEDS_RECHECK",
      reason: "Confirm the recorded extent.",
    });
    await off
      .locator(".find7 aside button")
      .filter({ hasText: "Legal heir certificate" })
      .click();
    await shot("request", off);
    await off.getByText("Approve and send", { exact: true }).click();
    await off.waitForTimeout(650);
    assert.equal((await state()).current.state, "WAITING_FOR_EVIDENCE");
    const question = (await get(ctx)).requests[0];
    assert.equal(question.category, "heir");
    assert(
      !JSON.stringify(await get(ctx)).includes("Confirm the recorded extent."),
    );
    await go("applications/" + aid + "#responses");
    await page.locator(".request6").first().waitFor();
    await shot("response");
    const added = await upload(
      "heir",
      "Legal Heir Certificate",
      ["Heirs: Kavitha Devi", "Deceased: R. Muthu"],
      "vault",
    );
    await ok(ctx, {
      action: "respond",
      aid,
      id: question.id,
      mode: "document",
      doc: added.id,
    });
    processDocs();
    run = await drain();
    assert.equal(
      run.memory.findings.filter((f) => f.title.includes("Deceased name"))
        .length,
      1,
    );
    assert.equal(run.version, 2);
    assert.match(
      (await askTool("compare_investigation_versions", 2)).answer,
      /heir/i,
    );
    assert(!/heir/i.test((await askTool("get_missing_evidence", 2)).answer));
    assert.equal(run.state, "REVIEW_REQUIRED");
    assert(!run.memory.findings.some((v) => v.request === "heir"));
    assert(
      run.memory.tasks.some(
        (v) => v.agent === "survey" && v.state === "REUSED",
      ),
    );
    assert.equal((await state()).versions.length, 2);
    assert.equal(db.prepare("SELECT count(*) n FROM processing").get().n, 4);
    assert(
      db
        .prepare(
          "SELECT 1 FROM notifications WHERE event='INVESTIGATION_UPDATED' AND dedup=?",
        )
        .get(run.id),
    );
    await off.goto(route7);
    assert.equal(run.memory.risk.score, 5);
    assert(run.memory.risk.reused > 0);
    for (const tool of [
      "get_risk_assessment",
      "get_risk_factor_breakdown",
      "get_conflict_evidence",
      "get_document_similarity",
      "get_transaction_conflicts",
      "get_risk_coverage",
      "compare_risk_versions",
      "get_missing_risk_evidence",
      "prepare_risk_clarification",
    ])
      await askTool(tool, 2);
    await off.goto("/department/risk");
    await off.locator(".case8").first().waitFor();
    await shot("risk-centre", off);
    await off.locator(".case8").first().click();
    await off.locator(".factor8").first().waitFor();
    await shot("risk-assessment", off);
    await off.locator(".factor8").nth(4).click();
    await shot("risk-breakdown", off);
    const riskTab = async (i) => off.locator(".sub8 button").nth(i).click();
    await riskTab(1);
    const selected = run.memory.risk.pairs.findIndex((p) =>
      p.differences.some((v) => v.key === "area" && v.state === "DIFFERENT"),
    );
    await off.getByLabel("Comparison pair").selectOption(String(selected));
    await shot("risk-compare", off);
    await off.locator(".compare8 button").nth(1).click();
    await off.locator(".scan8 img").first().waitFor();
    await off
      .locator(".scan8 img")
      .evaluateAll((imgs) => Promise.all(imgs.map((i) => i.decode())));
    await shot("risk-scans", off);
    for (const [i, name] of [
      [2, "graph"],
      [3, "coverage"],
      [4, "history"],
      [5, "review"],
    ]) {
      await riskTab(i);
      await shot("risk-" + name, off);
    }
    await off.locator(".switch select").first().selectOption("ta");
    await riskTab(0);
    await shot("risk-tamil", off);
    await off.locator(".switch select").first().selectOption("en");
    await see("reinvestigation", 2);
    await see("decisions", 7);
    await see("draft", 8);
    await off.getByText("Ask Nizha AI", { exact: true }).click();
    await off.getByText("What are the discrepancies?", { exact: true }).click();
    await off.locator(".pilot7 .cite7").first().waitFor();
    await shot("copilot", off);
    await off.keyboard.press("Escape");
    await off.locator(".switch select").first().selectOption("ta");
    await see("tamil", 2);
    await command("draft", { value: "Internal only test", subject: "draft" });
    assert(
      !JSON.stringify(await get(ctx, "?communication&id=" + aid)).includes(
        "Internal only test",
      ),
    );
    await command("finish", {}, 409);
    await ok(dept, { action: "accept", id: question.id, aid });
    for (const f of run.memory.findings)
      await command("decision", {
        subject: f.id,
        value: "CONFIRMED",
        reason: "Compared to test evidence",
      });
    const subject = run.memory.risk.claims.find((c) => c.points).id;
    await command("riskReview", { subject, value: "DISMISSED" }, 409);
    await command("riskReview", {
      subject,
      value: "CONFIRMED",
      reason: "Checked source pages",
    });
    for (const subject of ["details", "documents"])
      await command("check", { subject });
    assert.equal((await state()).ready, true);
    await command("finish");
    assert.equal((await state()).current.state, "COMPLETED");
    const summary = await (await dept.request.get(url)).json();
    assert.equal(summary.week.length, 7);
    assert.equal(
      summary.week.reduce((n, d) => n + d.submitted, 0),
      1,
    );
    assert.equal(
      summary.week.reduce((n, d) => n + d.closed, 0),
      1,
    );
    await command("start");
    db.exec("UPDATE investigations SET deadline=1 WHERE version=3");
    await tick();
    assert.equal((await state()).current.state, "FAILED");
    await command("retry");
    await command("cancel");
    assert.equal((await state()).current.state, "CANCELLED");
    await command("start");
    db.exec("UPDATE investigations SET steps=99 WHERE version=4");
    await tick();
    assert.equal((await state()).current.state, "FAILED");
    // Isolated provider stub. Never send the fixture outside the test process.
    const originalFetch = globalThis.fetch;
    const calls = [];
    let invalid = false;
    globalThis.fetch = async (url, opts) => {
      if (String(url) !== "https://api.openai.com/v1/chat/completions")
        return originalFetch(url, opts);
      const input = JSON.parse(JSON.parse(opts.body).messages[1].content);
      calls.push(input);
      const answer = input.issues
        ? { highlights: [{ index: invalid ? 999 : 0, focus: "verify" }] }
        : { checks: [invalid ? "publish" : "survey"], focus: "parcel" };
      return Response.json({
        choices: [{ message: { content: JSON.stringify(answer) } }],
      });
    };
    process.env.INV_MODEL = "enabled";
    process.env.OPENAI_API_KEY = "mock-test-only";
    try {
      await ok(ctx, { action: "prefs", prefs: { external: true } });
      assert.equal((await state()).model, false);
      await command("start", { model: true }, 409);
      await ok(ctx, { action: "prefs", prefs: { investigationAI: true } });
      await ok(ctx, { action: "prefs", prefs: { external: false } });
      assert.equal((await state()).model, true);
      await command("start", { model: true });
      const hybrid = await drain();
      assert.equal(hybrid.mode, "HYBRID");
      assert.match(hybrid.memory.draft, /Model-selected review priorities/);
      assert.equal(calls.length, 2);
      assert.doesNotMatch(
        JSON.stringify(calls),
        /Kavitha|125|Muthu|\.pdf|Fictional|Vadavalli|private|9000000001/i,
      );
      invalid = true;
      await command("start", { model: true });
      const fallback = await drain();
      assert.equal(fallback.mode, "RULE_BASED");
      assert(!fallback.memory.draft.includes("Model-selected"));
      assert.equal(calls.length, 4);
      assert.equal(
        fallback.logs.filter(
          (l) => l.tool.startsWith("model_") && l.outcome === "FAILED",
        ).length,
        2,
      );
      await command("start", { model: true });
      await tick();
      await ok(ctx, { action: "prefs", prefs: { investigationAI: false } });
      const revoked = await drain();
      assert.equal(revoked.mode, "RULE_BASED");
      assert.equal(calls.length, 4);
    } finally {
      globalThis.fetch = originalFetch;
      process.env.OPENAI_API_KEY = "";
      process.env.INV_MODEL = "disabled";
    }
    for (const [year, buyer, category] of [
      ["2020", "Arun Kumar", "sale"],
      ["2022", "Ravi Kumar", "EC"],
    ]) {
      await command("riskRequest", {
        value: category,
        reason: "Private risk concern",
      });
      const question = (await get(ctx)).requests.find(
        (q) => q.category === category,
      );
      assert(question);
      assert(!JSON.stringify(question).includes("Private risk concern"));
      const record = await upload(
        "sale",
        "Sale Deed " + year,
        [
          ...base.filter((l) => !l.startsWith("Date")),
          "Date: " + year + "-02-01",
          "Seller: R. Muthu",
          "Buyer: " + buyer,
          "Area: 2.50 acres",
          "Document number: 54/" + year,
          "SRO: Annur",
        ],
        "vault",
      );
      await ok(ctx, {
        action: "respond",
        aid,
        id: question.id,
        mode: "document",
        doc: record.id,
      });
    }
    processDocs();
    const competing = await drain();
    const competition = competing.memory.risk.claims.find(
      (c) => c.factor === "TRANSACTION_CONFLICT" && c.points === 15,
    );
    assert(
      competition,
      JSON.stringify(competing.memory.risk.claims).slice(-450),
    );
    assert.equal(competing.version, 8);
    assert(competing.memory.risk.priority.includes(competition.id));
    await off.goto(route7 + "?tab=10");
    await off.locator(".switch select").first().selectOption("en");
    await riskTab(2);
    await off.locator(".edge8[data-issue=true]").first().waitFor();
    await shot("risk-competing", off);
    await command("riskReview", {
      subject: competition.id,
      value: "DISMISSED",
      reason: "Fictional reviewer found separate schedules",
    });
    const corrected = await drain();
    assert.equal(corrected.version, 9);
    assert(corrected.memory.risk.score < competing.memory.risk.score);
    assert.equal(
      (await state()).assessments[1].score,
      competing.memory.risk.score,
    );
    assert((await askTool("compare_risk_versions", 9)).answer.includes("V8"));
    assert(!JSON.stringify(await get(ctx)).includes("separate schedules"));
    await off.goto(route7 + "?tab=10");
    await riskTab(4);
    await shot("risk-history", off);
    console.log(
      "Phase 8 scores",
      competing.memory.risk.score,
      corrected.memory.risk.score,
      corrected.memory.risk.reused,
    );
    const insert = db.prepare(
      "INSERT INTO notifications(uid,aid,event,at,dedup) VALUES(?,?,'RESPONDED',?,?)",
    );
    for (let i = 0; i < 30; i++) insert.run(uid, aid, Date.now(), randomUUID());
    const page1 = await get(ctx, "?inbox=0&kind=RESPONDED&only");
    const page2 = await get(ctx, "?inbox=1&kind=RESPONDED&only");
    assert.equal(page1.length, 25);
    assert(
      page2.length >= 5 && !page2.some((v) => page1.some((w) => w.id === v.id)),
    );
    assert(!(await get(stranger, "?inbox=0")).some((v) => v.aid === aid));
    assert.deepEqual(errors, []);
    console.log("Phase 7 metrics", JSON.stringify(metrics));
  } catch (e) {
    console.error(e);
    throw e;
  } finally {
    await browser.close();
    db.close();
  }
}
