import assert from "node:assert/strict";
export async function ui(ctx) {
  const page = await ctx.newPage(),
    errors = [];
  page.on("pageerror", (e) => {
    console.log("LAND ERR", e.message.slice(0, 175));
    errors.push(e.message);
  });
  page.setDefaultTimeout(45000);
  let tiles = 0;
  page.on("response", (r) => {
    if (r.url().startsWith("https://tile.openstreetmap.org/") && r.ok())
      tiles++;
  });
  await page.goto("/citizen/family");
  await page.locator(".react-flow__node").first().waitFor();
  const check = async () => {
    for (const width of [360, 390, 768, 1024, 1366, 1440, 1920]) {
      await page.setViewportSize({ width, height: 860 });
      await page.waitForTimeout(80);
      const excess = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      assert(excess < 3, "page overflow " + excess + " at " + width);
    }
  };
  await check();
  await page.locator(".react-flow__node").first().click();
  await page.locator(".kin9 aside").waitFor();
  await page.locator(".kin9 aside button").first().click();
  const click = async (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await click("Survey");
  await page.locator(".leaflet-container").waitFor();
  await check();
  await page.evaluate(() =>
    Object.defineProperty(navigator, "geolocation", {
      value: { getCurrentPosition: (ok, no) => no() },
    }),
  );
  await click("Use GPS");
  await page.getByText(/GPS declined/).waitFor();
  await click("Clear draft");
  await click("Draw");
  const map = page.locator(".leaflet-container");
  await map.scrollIntoViewIfNeeded();
  for (const [x, y] of [
    [115, 105],
    [295, 105],
    [295, 250],
    [115, 250],
    [115, 105],
  ])
    await map.click({ position: { x, y } });
  await page
    .getByText(/perimeter/)
    .first()
    .waitFor();
  await click("Edit / finish");
  await page.locator(".marker-icon").first().waitFor({ timeout: 5000 });
  await click("Edit / finish");
  await page
    .locator(".desk9 input[type=file]")
    .first()
    .setInputFiles({
      name: "test.geojson",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          type: "Polygon",
          coordinates: [
            [
              [78, 11],
              [78.001, 11],
              [78.001, 11.001],
              [78, 11],
            ],
          ],
        }),
      ),
    });
  await page
    .getByText(/IMPORTED_GEOMETRY/)
    .first()
    .waitFor();
  await click("Partition");
  await page.locator(".leaflet-container").waitFor();
  await check();
  console.log("UI passed · tile responses", tiles, errors);
  assert.deepEqual(errors, []);
  await page.close();
}
