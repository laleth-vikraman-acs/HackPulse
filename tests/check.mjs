import { landSuite } from "./land.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("screenshots", { recursive: true });
import { DatabaseSync } from "node:sqlite";
export async function suite(baseURL, password) {
  const db = new DatabaseSync(process.env.DB_FILE);
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      baseURL,
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(18000);
    const errors = [];
    page.on("console", (m) => {
      if (
        m.type() === "error" &&
        !/^Failed to load resource: .*\b(400|401)\b/.test(m.text())
      )
        errors.push(m.text());
    });
    page.on("pageerror", (e) => errors.push(e.message));
    const loc = (s) => page.locator(s);
    const shot = async (name) => {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        fullPage: true,
        style:
          ".inbox b {color:transparent!important} .inbox b::before{content: '••••••';color:#835000;position:absolute}",
        path: "screenshots/" + name + ".png",
      });
    };
    await page.goto("/", { timeout: 120000 });
    await loc(".art").evaluate((i) => i.decode());
    await page.waitForLoadState("networkidle");
    assert.equal(await page.title(), "e-Nizha_Thozhan");
    assert.equal(await loc(".card").count(), 8);
    const widths = [320, 360, 390, 430, 768, 1024, 1366, 1440, 1920];
    async function responsive(lang) {
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(() => document.fonts.ready);
        const over = await page.evaluate(() =>
          [...document.querySelectorAll("body,.card,.btn,.wrap,.panel")]
            .filter((e) => e.scrollWidth > e.clientWidth + 1)
            .map((e) => e.className),
        );
        assert.deepEqual(over, [], lang + " " + width + " overflow " + over);
        if ([390, 768, 1440].includes(width)) await shot(lang + "-" + width);
      }
    }
    await responsive("en");
    await loc(".gold").click();
    await page.waitForFunction(() => scrollY > 0);
    for (const word of [
      "Patta",
      "Chitta",
      "Inheritance",
      "Death",
      "Partition",
      "Family",
      "Boundary",
      "Survey",
      "FMB",
      "Document",
      "Name mismatch",
      "Land division",
      "பட்டா",
      "நிலம்",
      "வாரிசு",
      "எல்லை",
    ]) {
      await loc(".search input").fill(word);
      await loc(".card").first().waitFor();
    }
    await loc(".search input").fill("xyzzzz");
    await page.getByText("Clear Search", { exact: true }).click();
    for (let i = 0; i < 8; i++) {
      const card = loc(".card").nth(i),
        title = await card.locator("strong").innerText();
      await card.focus();
      await page.keyboard.press("Enter");
      await loc("dialog").waitFor();
      assert.equal(await loc("dialog strong").innerText(), title);
      assert(
        await loc("dialog").evaluate((d) => d.contains(document.activeElement)),
      );
      await page.keyboard.press("Escape");
      await loc("dialog").waitFor({ state: "hidden" });
      assert(await card.evaluate((c) => document.activeElement === c));
    }
    for (const selector of [
      ".actions button",
      ".help button",
      "nav button:nth-child(1)",
      "nav button:nth-child(2)",
      "nav button:nth-child(3)",
      "nav button:nth-child(4)",
    ]) {
      await loc(selector).click();
      await loc(".close").click();
    }
    await loc(".card").nth(3).click();
    await loc("dialog .primary").click();
    const service = "boundary-verification",
      reg = "/citizen/register?service=" + service;
    const size = async (width) => page.setViewportSize({ width, height: 900 });
    async function layout(name) {
      for (const language of ["ta", "en"]) {
        await loc(".switch select").selectOption(language);
        await loc("html[lang=" + language + "]").waitFor();
        for (const width of widths) {
          await size(width);
          await page.evaluate(() => document.fonts.ready);
          assert(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
            name + " " + language + " " + width,
          );
          if ((width === 390 || width === 1440) && language === "en")
            await shot(name + (width === 390 ? "-mobile" : ""));
        }
      }
      console.log("Layout passed", name);
    }
    const field = (name) => loc("[name=" + name + "]"),
      submit = () => loc("form:visible .primary").click();
    const go = async (path) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
    };
    const request = page.context().request;
    const api = async (data) => {
      const r = await request.post("/api/auth", {
        headers: { Origin: baseURL },
        data,
      });
      return r.json();
    };
    const role = async (r) => (await request.get("/api/profile/" + r)).status();
    const wait = async (path) => page.waitForURL(baseURL + path);
    const resetClock = () =>
      db.exec(
        "UPDATE verification_challenges SET created=created-61000;UPDATE limits SET until=until-61000 WHERE until<" +
          (Date.now() + 61000),
      );
    const logout = async () => {
      await loc(".logout").click();
      await wait("/");
      await loc(".bar .primary").waitFor();
    };
    await wait(reg);
    await loc(".authbox").waitFor();
    await page.waitForLoadState("networkidle");
    await page.goBack();
    await loc(".card:visible").first().waitFor();
    await page.goForward();
    await wait(reg);
    await layout("register");
    await field("name").fill("ரா. முத்து");
    await field("mobile").fill("123");
    await field("consent").check();
    await submit();
    await loc("p[role=alert]").waitFor();
    await field("mobile").fill("+91 90000 00001");
    await field("district").fill("Chennai");
    await field("language").selectOption("ta");
    await loc(".switch select").selectOption("ta");
    assert.equal(await field("name").inputValue(), "ரா. முத்து");
    await size(320);
    await submit();
    await loc(".inbox b").waitFor();
    const id = db.prepare("select id from verification_challenges").get().id;
    const code = await loc(".inbox b").innerText();
    const payload = { action: "verify", id, purpose: "register", code };
    assert.equal((await api({ action: "resend", id })).error, "cooldown");
    assert((await api({ ...payload, purpose: "login" })).error);
    await page.reload();
    await loc(".inbox b").waitFor();
    assert.equal(page.url(), baseURL + reg);
    await layout("otp");
    await size(320);
    const digits = loc(".digits input");
    await digits.fill(code === "000000" ? "111111" : "000000");
    await submit();
    await loc("p[role=alert]:visible").waitFor();
    await digits.pressSequentially(code.slice(0, 2));
    await digits.press("Backspace");
    assert.equal(await digits.inputValue(), code[0]);
    await digits.fill(code);
    await submit();
    await wait("/citizen/ready?service=" + service);
    await layout("success");
    await loc(".success a").click();
    await wait("/citizen/services/" + service);
    await landSuite({ page, db, baseURL, layout, go, service, role });
    await loc(".intro > .back").click();
    await wait("/citizen/dashboard");
    await layout("dashboard");
    await loc(".avatar").click();
    await loc("dialog[open]").waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await role("citizen"), 200);
    assert.equal(await role("department"), 403);
    await go("/department/dashboard");
    await wait("/citizen/dashboard");
    await go("/");
    await loc(".card").nth(3).click();
    await wait("/citizen/services/" + service);
    await logout();
    assert.equal(await role("citizen"), 401);
    assert((await api(payload)).error);
    await go("/department/dashboard");
    await wait("/department/login");
    await go("/citizen/services/" + service);
    await wait("/citizen/login?service=" + service);
    await layout("citizen");
    await field("mobile").fill("9000000001");
    resetClock();
    await submit();
    await loc(".inbox b").waitFor();
    await digits.fill(await loc(".inbox b").innerText());
    await submit();
    await wait("/citizen/services/" + service);
    db.exec("UPDATE sessions SET expires=1");
    assert.equal(await role("citizen"), 401);
    await go("/citizen/dashboard");
    await wait("/citizen/login");
    await go(
      "/citizen/login?service=https%3A%2F%2Fexample.org&redirect=https://example.org",
    );
    assert.equal(await loc(".chosen").count(), 0);
    await go("/department/login");
    await layout("department");
    await field("login").fill("TEST-OFFICE");
    await field("password").fill("invalid");
    await submit();
    await loc("p[role=alert]").waitFor();
    await field("password").fill(password);
    await submit();
    await wait("/department/dashboard");
    await layout("department-dashboard");
    assert.equal(await role("department"), 200);
    assert.equal(await role("citizen"), 403);
    await go("/citizen/dashboard");
    await wait("/department/dashboard");
    await logout();
    assert.equal(
      (
        await request.post("/api/auth", { data: { action: "logout" } })
      ).status(),
      403,
    );
    resetClock();
    const registration = {
      action: "register",
      service: "https://example.org",
      mobile: "9000000001",
      profile: {
        name: "Test",
        district: "",
        email: "",
        language: "en",
        consent: true,
      },
    };
    const duplicate = (await api(registration)).pending;
    const data = { ...payload, id: duplicate.id, code: duplicate.inbox };
    const both = await Promise.all([api(data), api(data)]);
    assert.equal(both.filter((r) => r.ok).length, 1);
    assert.equal(both.find((r) => r.ok).service, null);
    assert.equal(
      db
        .prepare(
          "SELECT count(*) n FROM citizen_profiles c JOIN users u ON u.id=c.uid WHERE u.mobile='+919000000001'",
        )
        .get().n,
      1,
    );
    assert.equal(
      db.prepare("SELECT name FROM citizen_profiles ORDER BY uid").get().name,
      "ரா. முத்து",
    );
    await api({ action: "logout" });
    const first = (await api({ action: "login", mobile: "9000000002" }))
      .pending;
    resetClock();
    const next = (await api({ action: "resend", id: first.id })).pending;
    assert(
      (
        await api({
          action: "verify",
          purpose: "login",
          id: first.id,
          code: first.inbox,
        })
      ).error,
    );
    const attempt = {
      action: "verify",
      purpose: "login",
      id: next.id,
      code: next.inbox,
    };
    for (let i = 0; i < 5; i++)
      assert(
        (
          await api({
            ...attempt,
            code: next.inbox === "111111" ? "000000" : "111111",
          })
        ).error,
      );
    assert.equal((await api(attempt)).error, "locked");
    db.exec("UPDATE verification_challenges SET expires=1");
    assert.equal((await api(attempt)).error, "expired");
    await go("/");
    await loc(".switch select").selectOption("ta");
    await page.reload();
    await loc("html[lang=ta]").waitFor();
    await loc(".art").evaluate((i) => i.decode());
    await responsive("ta");
    await go("/citizen/register");
    await loc("form .primary").click();
    await loc("p[role=alert]").waitFor();
    await size(390);
    await shot("ta-register");
    assert.deepEqual(errors, []);
    console.log(
      "Passed Phase 1 regression, citizen and department flows, session, authorization, OTP abuse and replay checks",
    );
  } finally {
    db.close();
    await browser.close();
  }
}
