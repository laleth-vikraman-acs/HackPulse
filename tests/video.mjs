import { chromium } from "playwright";
import assert from "node:assert/strict";
import { scenes } from "../src/lib/video-guide.ts";
const baseURL = "http://127.0.0.1:3180",
  browser = await chromium.launch({ channel: "chrome" });
try {
  const c = await browser.newContext({ baseURL }),
    o = await browser.newContext({ baseURL }),
    p = await c.newPage(),
    q = await o.newPage();
  const errors = [];
  for (const page of [p, q])
    page.on("pageerror", (e) => errors.push(e.message));
  await p.goto("/demo");
  await p.locator(".vidaccess summary").click();
  const password = await p.locator("#demo-password").inputValue();
  for (const width of [360, 1366]) {
    await p.setViewportSize({ width, height: 900 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "overflow " + width,
    );
  }
  await p.locator(".vidlist button").nth(3).click();
  const aid = (await p.locator(".vidfocus a").getAttribute("href"))
    .split("/")
    .pop();
  await p.locator('[aria-label="Play"]').click();
  await p.waitForFunction(() =>
    document.querySelector(".vidcontrols time").textContent.startsWith("00:38"),
  );
  await p.locator('[aria-label="Reset"]').click();
  await p.emulateMedia({ media: "print" });
  assert(!(await p.locator("#demo-password").isVisible()));
  assert.equal(await p.locator(".vidprint article:visible").count(), 12);
  await p.emulateMedia({ media: "screen" });
  const auth = async (ctx, data) =>
    (
      await ctx.request.post("/api/auth", {
        headers: { Origin: baseURL },
        data,
      })
    ).json();
  const { pending } = await auth(c, { action: "login", mobile: "9000000001" });
  assert(pending);
  assert(
    (
      await auth(c, {
        action: "verify",
        purpose: "login",
        id: pending.id,
        code: pending.inbox,
      })
    ).ok,
  );
  assert(
    (await auth(o, { action: "department", login: "TEST-OFFICE", password }))
      .ok,
  );
  const url = "/api/land?aid=" + aid;
  const v = await (await c.request.get(url)).json();
  assert(v.geometry && v.reports.length && v.people.length === 7);
  const pdf = await c.request.get(url + "&report=" + v.reports[0].id);
  assert.equal((await pdf.body()).subarray(0, 4).toString(), "%PDF");
  console.log("Access, clock, layout, print, case and report passed");
  const cp = await c.newPage();
  for (const [i, s] of scenes.entries()) {
    if (i === 1) continue;
    await p.locator(".vidlist button").nth(i).click();
    const path = await p.locator(".vidfocus a").getAttribute("href");
    const page = s.role === "Department" ? q : cp;
    const r = await page.goto(path, { timeout: 90000 });
    console.log(i, r.status(), page.url().split("?")[0].split("/")[3]);
    assert(r.ok() && !page.url().includes("/login"));
    await page.waitForTimeout(550);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
