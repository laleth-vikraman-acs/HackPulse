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
        name: "ரா. முத்து",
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
    for (const width of [320, 360, 390, 430, 768, 1024, 1366, 1440, 1920]) {
      await p.setViewportSize({ width, height: 960 });
      await p.evaluate(() => document.fonts.ready);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name + " overflow " + width,
      );
      if ([390, 1440].includes(width))
        await p.screenshot({
          path:
            "screenshots/ai-" +
            name +
            (width === 390 ? "-mobile" : "") +
            ".png",
          fullPage: true,
        });
    }
    console.log("Captured", name);
  }
  try {
    await sign(ctx, "9000000001");
    const scope = randomUUID();
    await post({ action: "start", id: scope, service: "document-assistant" });
    const docs = [];
    for (const key of [
      "faded.png",
      "tamil.png",
      "sale.pdf",
      "conflict.png",
      "blank.png",
    ]) {
      const file = {
        name: key,
        mimeType: key.endsWith(".pdf") ? "application/pdf" : "image/png",
        buffer: readFileSync(".data/fixtures/" + key),
      };
      const r = await ctx.request.post(api, {
        headers,
        multipart: { id: scope, file, kind: "any" },
      });
      assert.equal(r.status(), 200);
      docs.push((await r.json()).doc);
    }
    const form = JSON.parse(
      db.prepare("SELECT form FROM applications WHERE id=?").get(scope).form,
    );
    form.answers = {
      language: "Tamil",
      type: "Patta",
      condition: "Faded",
      goals: "Identify names mentioned",
    };
    form.links = docs.map((d) => ({
      id: d.id,
      kind: "any",
      label: d.name,
      year: "",
      date: "",
      survey: "",
      description: "",
    }));
    form.readable = true;
    form.step = 4;
    assert.equal(
      (await post({ action: "save", form, id: scope, version: 1 })).version,
      2,
    );
    const id = docs[0].id,
      ids = [id];
    const call = (c, body) =>
      c.request.post(ai, {
        headers,
        data: { action: "load", scope, ids, ...body },
      });
    assert.equal(
      (
        await call(ctx, { action: "chat", external: true, reason: "name" })
      ).status(),
      403,
    );
    await call(ctx, { action: "cancel" });
    assert.equal(
      db.prepare("SELECT state FROM processing WHERE doc=?").get(id).state,
      "CANCELLED",
    );
    await call(ctx, { action: "retry" });
    db.prepare(
      "UPDATE processing SET lease='lost',updated=1,state='INSPECTING' WHERE doc=?",
    ).run(id);
    execFileSync(process.execPath, ["scripts/worker.mjs", "--once"], {
      timeout: 180000,
      stdio: "inherit",
    });
    console.log(db.prepare("SELECT state,total FROM processing").all());
    const data = await (await call(ctx, {})).json();
    assert.equal(data.records[0].state, "COMPLETED");
    assert.equal(data.records[0].pages[0].kind, "Patta");
    assert(data.records[0].pages[0].output);
    assert.equal(
      db.prepare("SELECT count(*) n FROM analysis_pages").get().n,
      6,
    );
    const route = "/intelligence?scope=" + scope + "&doc=";
    const image = ai + "?scope=" + scope + "&doc=" + id + "&page=1";
    assert.deepEqual(
      await (await ctx.request.get(image + "&download=1")).body(),
      readFileSync(".data/fixtures/faded.png"),
    );
    const stranger = await browser.newContext({ baseURL });
    await sign(stranger, "9000000002");
    assert.equal(
      (await stranger.request.get(image + "&enhanced=1")).status(),
      404,
    );
    assert.equal((await call(stranger, {})).status(), 404);
    await page.goto(route + id);
    await $(".paper5 img")
      .first()
      .evaluate((i) => i.decode());
    await shot("workspace");
    await click("Compare");
    await $(".over5 img").evaluate((i) => i.decode());
    await $(".viewer5 input[type=range]").fill("17");
    await shot("comparison");
    await click("Details");
    await $(".body5 article").first().waitFor();
    await shot("fields");
    await $(".body5 .source5").first().click();
    await $("blockquote").waitFor();
    await click("OCR text");
    await shot("text");
    await click("Ask AI");
    await click("What is the survey number?");
    await $(".bubble5").first().waitFor();
    await shot("chat");
    await page.goto(route + docs[1].id);
    await $(".bubble5").waitFor();
    await $(".switch select").selectOption("ta");
    await $("html[lang=ta]").waitFor();
    await $(".mobile5 button")
      .nth(1)
      .evaluate((b) => b.click());
    await shot("tamil");
    await $(".switch select").selectOption("en");
    const { job, pages } = data.records[0];
    const field = String(pages[0].fields.findIndex((x) => x.key === "survey"));
    assert.equal(
      (
        await call(ctx, {
          action: "suggest",
          value: "125/2A",
          reason: "Check the last letter",
          job,
          page: 1,
          field,
        })
      ).status(),
      200,
    );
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
    assert.equal((await call(dept, {})).status(), 404);
    assert(
      (
        await post({
          action: "submit",
          id: scope,
          form,
          version: 2,
          consent: true,
        })
      ).ref,
    );
    assert.equal((await call(dept, { action: "retry" })).status(), 403);
    await dept.request.post(api, {
      headers,
      data: { id: scope, action: "review" },
    });
    const review = await (await call(dept, {})).json();
    assert.equal(review.messages.length, 0);
    assert.equal(review.records[0].notes.length, 1);
    assert.equal(
      (
        await call(dept, {
          action: "accept",
          value: review.records[0].notes[0].id,
          job,
          page: 1,
        })
      ).status(),
      200,
    );
    const reviewer = await dept.newPage();
    await reviewer.goto(route + id);
    await reviewer.locator(".bubble5").first().waitFor();
    await shot("department", reviewer);
    assert.deepEqual(errors, []);
    console.log(
      "Analysis isolation, correction, recovery, cancellation, OCR and viewer passed",
    );
  } catch (e) {
    console.error((await page.locator("body").innerText()).slice(-500));
    throw e;
  } finally {
    await browser.close();
    db.close();
  }
}
