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
            "screenshots/citizen-" +
            name +
            (width === 390 ? "-mobile" : "") +
            ".png",
          fullPage: true,
          animations: "disabled",
          style:
            ".bottom6{position:absolute!important;top:auto!important;bottom:0!important}.cit6{position:relative}.cit6 .side6{position:absolute!important;max-height:100vh}.top6{position:static!important}.tracking6{scroll-margin:0}",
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
      draft = randomUUID();
    await post({
      action: "start",
      id: aid,
      service: "document-assistant",
      pid,
    });
    await post({
      action: "start",
      id: draft,
      service: "inheritance-name-update",
      pid,
    });
    const upload = async (name, id, previous = "") => {
      const res = await ctx.request.post(api, {
        headers,
        multipart: {
          id,
          previous,
          kind: "Patta",
          file: {
            name,
            mimeType: "image/png",
            buffer: readFileSync(".data/fixtures/" + name),
          },
        },
      });
      assert.equal(res.status(), 200);
      return (await res.json()).doc;
    };
    const d = await upload("faded.png", aid);
    const form = JSON.parse(
      db.prepare("SELECT form FROM applications WHERE id=?").get(aid).form,
    );
    form.answers = {
      language: "Tamil",
      type: "Patta",
      condition: "Faded",
      goals: "Identify names mentioned",
    };
    form.links = [
      {
        id: d.id,
        kind: "any",
        label: d.name,
        year: "",
        date: "",
        survey: "",
        description: "",
      },
    ];
    form.readable = true;
    form.step = 4;
    const sub = await post({
      action: "submit",
      id: aid,
      form,
      version: 1,
      consent: true,
    });
    assert(sub.ref, JSON.stringify(sub));
    execFileSync(process.execPath, ["scripts/worker.mjs", "--once"], {
      timeout: 180000,
      stdio: "inherit",
    });
    const snapshot = () =>
        db.prepare("SELECT snapshot FROM applications WHERE id=?").get(aid)
          .snapshot,
      original = snapshot();
    assert.equal(
      (
        await dept.request.post(api, {
          headers,
          data: { action: "review", id: aid },
        })
      ).status(),
      200,
    );
    const inspect = (c, extra = {}) =>
      c.request.post(ai, {
        headers,
        data: { action: "load", ids: [d.id], scope: aid, ...extra },
      });
    const record = (await (await inspect(dept)).json()).records[0];
    assert.equal(
      (
        await inspect(dept, {
          action: "note",
          job: record.job,
          page: 1,
          reason: "Privileged internal text",
        })
      ).status(),
      200,
    );
    assert(
      !(await (await inspect(ctx)).text()).includes("Privileged internal text"),
    );
    assert(
      (await (await inspect(dept)).text()).includes("Privileged internal text"),
    );
    const off = await dept.newPage();
    await off.goto("/department/applications/" + aid);
    await off
      .getByRole("button", { name: "Request Additional Information" })
      .click();
    await off.locator("[name=kind]").selectOption("clearer");
    await off.locator("[name=reason]").fill("The survey number is faded.");
    await off
      .locator("[name=instructions]")
      .fill("Please share a clearer Patta copy.");
    await off.locator("[name=priority]").selectOption("HIGH");
    await off.locator("#responses").scrollIntoViewIfNeeded();
    await shot("officer", off);
    await off.getByRole("button", { name: "Send request" }).click();
    await off
      .getByText("Additional information required", { exact: true })
      .first()
      .waitFor();
    const first = (await get(ctx)).requests[0];
    const request = {
      id: randomUUID(),
      action: "request",
      aid,
      kind: "survey",
      category: "Patta",
      reason: "Confirm subdivision",
      instructions: "Confirm the suffix in survey 125/2A.",
    };
    await ok(dept, request);
    assert.equal(
      (await call(dept, { ...request, id: randomUUID() })).status(),
      403,
    );
    assert.equal(
      (await call(ctx, { ...request, id: randomUUID() })).status(),
      403,
    );
    const data = await get(ctx);
    assert.deepEqual(
      [data.docs.length, data.properties.length, data.tasks, data.apps.length],
      [1, 1, 3, 2],
    );
    assert.equal(
      data.apps.find((a) => a.id === aid).status,
      "MORE_INFORMATION_REQUIRED",
    );
    assert.equal((await get(stranger)).docs.length, 0);
    assert.equal(
      (await stranger.request.get(hub + "?file&id=" + d.id)).status(),
      404,
    );
    assert.equal(
      (await stranger.request.get(hub + "?communication&id=" + aid)).status(),
      404,
    );
    assert.equal(
      (
        await call(stranger, { action: "read", id: String(data.notices[0].id) })
      ).status(),
      403,
    );
    assert.equal(
      (
        await call(stranger, {
          action: "chat",
          id: randomUUID(),
          question: "summary",
          docs: [d.id],
          pid: "",
          aid: "",
          ta: false,
        })
      ).status(),
      403,
    );
    assert.equal(
      (
        await call(dept, {
          action: "chat",
          id: randomUUID(),
          question: "status",
          docs: [],
          pid: "",
          aid: "",
          ta: false,
        })
      ).status(),
      403,
    );
    await go("dashboard");
    await page.getByText("Vanakkam, Kavitha!").waitFor();
    assert.deepEqual(await $(".stats6 strong").allTextContents(), [
      "1",
      "1",
      "1",
      "3",
    ]);
    await shot("dashboard");
    await $(".collapse6").click();
    await $(".mini6").waitFor();
    await page.waitForTimeout(350);
    await page.reload();
    await $(".mini6").waitFor();
    await $(".collapse6").click();
    await $(".cit6:not(.mini6)").waitFor();
    await $(".finder6 input").fill("orch");
    await $(".results6 a").first().waitFor();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Escape");
    await $(".results6").waitFor({ state: "hidden" });
    await $(".switch select").selectOption("ta");
    await $(".hello6 h1").filter({ hasText: "வணக்கம்" }).waitFor();
    await shot("tamil");
    await $(".switch select").selectOption("en");
    for (const name of [
      "properties",
      "applications",
      "documents",
      "notifications",
      "settings",
      "family",
      "reports",
      "actions",
      "help",
    ]) {
      await go(name);
      await shot(name);
      if (name === "reports") {
        for (const btn of await page
          .getByRole("button", { name: "Download PDF" })
          .all()) {
          const wait = page.waitForEvent("download", { timeout: 12000 });
          await btn.click();
          const download = await wait;
          assert.equal(await download.failure(), null);
        }
      }
      if (name === "applications") {
        await page.getByText("Drafts", { exact: true }).click();
        assert.equal(await $(".item6").count(), 1);
        await $(".item6 a").click();
        await $(".steps4").waitFor();
      }
    }
    const msg = await ok(ctx, {
      action: "chat",
      id: randomUUID(),
      question: "What is my application status?",
      aid,
      docs: [],
      pid: "",
      ta: false,
    });
    assert(msg.answer.includes(sub.ref));
    const citation = await ok(ctx, {
      action: "chat",
      id: msg.id,
      question: "summary",
      docs: [d.id],
      aid,
      pid,
      ta: false,
    });
    assert(citation.links.some((l) => l.text.includes("Page 1")));
    await go("assistant");
    await $("details button").first().click();
    await $(".chat6").first().waitFor();
    await shot("assistant");
    await go("applications/" + aid);
    await $(".timeline6").first().waitFor();
    await shot("tracking");
    await page.getByRole("button", { name: "Respond to request" }).click();
    await $(".request6").first().waitFor();
    await shot("response");
    const reply = {
      action: "respond",
      id: request.id,
      aid,
      answer: "Confirmed 125/2A",
    };
    assert.equal((await call(stranger, reply)).status(), 403);
    await ok(ctx, reply);
    assert.equal((await call(ctx, reply)).status(), 403);
    assert.equal(
      (await get(ctx)).apps.find((a) => a.id === aid).status,
      "MORE_INFORMATION_REQUIRED",
    );
    const form6 = page.locator(".request6 form").last();
    await form6
      .locator("[name=file]")
      .setInputFiles(".data/fixtures/tamil.png");
    await form6.locator("[name=version]").selectOption(d.id);
    const shared = page.waitForResponse(
      (r) => r.url() === baseURL + hub && r.request().method() === "POST",
    );
    await form6.locator("button").click();
    assert.equal((await shared).status(), 200);
    const replacement = (await get(ctx)).docs.find((v) => v.previous === d.id);
    assert(replacement);
    assert.equal(snapshot(), original);
    const after = await get(ctx);
    assert.equal(
      after.docs.find((v) => v.id === replacement.id).previous,
      d.id,
    );
    assert.equal(after.tasks, 1);
    assert.equal(after.apps.find((a) => a.id === aid).status, "UNDER_REVIEW");
    assert.equal(
      (
        await dept.request.get(api + "?id=" + aid + "&doc=" + replacement.id)
      ).status(),
      200,
    );
    assert.equal(
      (await call(ctx, { action: "remove", id: d.id })).status(),
      403,
    );
    assert.equal((await get(ctx, "?communication&id=" + aid)).report, null);
    assert.equal(
      (
        await call(dept, {
          action: "publish",
          aid,
          id: randomUUID(),
          answer: "Sample",
        })
      ).status(),
      403,
    );
    for (const id of [first.id, request.id])
      await ok(dept, { action: "accept", id, aid });
    await ok(dept, {
      action: "publish",
      aid,
      id: randomUUID(),
      answer: "Fictional review for testing.",
    });
    assert.equal((await get(ctx)).reports.length, 1);
    assert.equal((await get(stranger)).reports.length, 0);
    await ok(ctx, { action: "read", id: String(data.notices[0].id) });
    assert.equal((await get(ctx)).unread, after.unread + 2);
    await ok(ctx, { action: "read" });
    assert.equal((await get(ctx)).unread, 0);
    await ok(ctx, {
      action: "profile",
      name: "Kavitha Devi",
      district: "Coimbatore",
      email: "",
      language: "ta",
      mobile: "123",
    });
    assert.equal((await get(ctx)).profile.mobile, empty.profile.mobile);
    await ok(ctx, { action: "prefs", prefs: { external: true } });
    await ok(ctx, { action: "prefs", prefs: { external: false } });
    assert.equal((await get(ctx)).prefs.external, false);
    await ok(ctx, { action: "deleteDraft", id: draft });
    assert.equal((await get(ctx)).tasks, 0);
    await auth(ctx, { action: "logout" });
    assert.equal((await ctx.request.get(hub)).status(), 401);
    db.prepare("UPDATE sessions SET expires=0").run();
    assert.equal((await stranger.request.get(hub)).status(), 401);
    assert.deepEqual(errors, []);
    console.log("Citizen suite passed");
  } catch (e) {
    console.error((await page.locator("body").innerText()).slice(-500));
    throw e;
  } finally {
    await browser.close();
    db.close();
  }
}
