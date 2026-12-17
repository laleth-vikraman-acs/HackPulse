import { blank } from "../src/lib/property.ts";
import { chromium } from "playwright";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
export async function suite(baseURL, password) {
  const db = new DatabaseSync(process.env.DB_FILE),
    browser = await chromium.launch({ channel: "chrome" });
  const ctx = await browser.newContext({ baseURL, reducedMotion: "reduce" }),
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
        name: "Kavitha Devi",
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
    await sign(ctx, "9000000001");
    const stranger = await browser.newContext({ baseURL });
    await sign(stranger, "9000000002");
    const dept = await browser.newContext({ baseURL });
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
        holderName: "Kavitha",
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
      notes: "Fictional test. My father died twelve years ago.",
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
    processDocs();
    await dept.request.post(api, {
      headers,
      data: { action: "review", id: aid },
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
    await command("start", { model: true }, 409);
    await command("start");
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
    await shot("workspace", off);
    await see("graph", 2);
    run = await drain();
    assert.equal(run.state, "WAITING_FOR_APPROVAL");
    const f = run.memory.findings.find((f) => f.request === "heir");
    assert(f);
    const area = run.memory.findings.find((f) => f.title.includes("25 cents"));
    assert(area, JSON.stringify(run.memory.findings).slice(0, 500));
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
    for (const subject of ["details", "documents"])
      await command("check", { subject });
    assert.equal((await state()).ready, true);
    await command("finish");
    assert.equal((await state()).current.state, "COMPLETED");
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
