import { chromium } from "playwright";
import assert from "node:assert/strict";
const baseURL = "http://localhost:3176";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ baseURL });
  const $ = (s) => page.locator(s);
  const existing = process.argv.includes("--existing");
  await page.goto(existing ? "/citizen/login" : "/citizen/register");
  await page.waitForLoadState("networkidle");
  assert(await $(".dev").count());
  if (!existing) await $("[name=name]").fill("Demo Citizen");
  await $("[name=mobile]").fill("9000000002");
  if (!existing) await $("[name=consent]").check();
  await $("form .primary").click();
  await $(".inbox b").waitFor();
  await $(".digits input").fill(await $(".inbox b").innerText());
  await $("form:visible .primary").click();
  await page.waitForURL(/citizen\/(dashboard|ready)/);
  await page.goto("/citizen/properties/new?service=boundary-verification");
  await page.waitForLoadState("networkidle");
  const select = $("select[aria-label=Demo]");
  await select.selectOption("145");
  await page.getByText("145/1B", { exact: true }).click();
  assert.equal(await $("[name=sub]").inputValue(), "1B");
  const send = async (data) => {
    let r = await page
      .context()
      .request.post("/api/properties", { headers: { Origin: baseURL }, data });
    return await r.json();
  };
  const payloads = [];
  for (const v of [
    "125/2A",
    "126/2A",
    "127/2A",
    "128/2A",
    "145",
    "129/2A",
    "130/2A",
    "?",
  ]) {
    await select.selectOption(v);
    const request = page.waitForRequest(
      (r) => r.url() === baseURL + "/api/properties",
    );
    await page.route(
      "**/api/properties",
      (r) => r.fulfill({ status: 400, json: { error: "invalid" } }),
      { times: 1 },
    );
    await page.getByRole("button", { name: "Search Property" }).click();
    payloads.push((await request).postDataJSON());
    await $("p[role=alert]").waitFor();
  }
  const { randomUUID } = await import("node:crypto");
  for (const payload of payloads) {
    const data = payload.data;
    const result = await send({ ...payload, id: randomUUID() });
    if (data.number === "145") {
      assert.equal(result.error, "multiple");
      continue;
    }
    if (result.error === "duplicate") {
      if (data.number !== "128") continue;
      await page.goto("/citizen/properties");
      await page.waitForLoadState("networkidle");
      const href = await page
        .locator("article")
        .filter({ hasText: "128/2A" })
        .getByText("Resume draft", { exact: true })
        .getAttribute("href");
      result.property = { id: href.split("/")[3], demo: [true] };
    }
    assert(result.property);
    assert.equal(result.property.demo.length > 0, !!data.number);
    if (data.number === "128") {
      await page.goto(
        "/citizen/properties/" +
          result.property.id +
          "/records?service=boundary-verification",
      );
      await page.waitForLoadState("networkidle");
      await page.getByText(/25 Cents/).waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        caret: "initial",
        fullPage: true,
        path: "screenshots/demo-area.png",
      });
      await $(".switch select").selectOption("ta");
      await page.setViewportSize({ width: 390, height: 840 });
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        caret: "initial",
        fullPage: true,
        path: "screenshots/demo-area-ta-mobile.png",
      });
    }
  }
  console.log("Fictional cases, multiple matches and discrepancy passed");
} finally {
  await browser.close();
}
