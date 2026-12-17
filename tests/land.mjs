import sharp from "sharp";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { randomUUID } from "node:crypto";
import { blank } from "../src/lib/property.ts";
export async function landSuite({ page, db, baseURL, layout, go, service }) {
  const $ = (s) => page.locator(s),
    field = (k) => $("[name=" + k + "]"),
    button = (name) => page.getByRole("button", { name, exact: true }),
    click = (name) => button(name).click();
  const root = "/citizen/properties",
    suffix = "?service=" + service;
  const req = page.context().request;
  const post = async (data) => {
    const r = await req.post("/api/properties", {
      headers: { Origin: baseURL },
      data,
    });
    return r.json();
  };
  await $(".land").waitFor();
  assert.equal(await $(".land .caution").count(), 0);
  await field("district").fill("Coimbatore");
  await field("taluk").fill("Annur");
  await field("village").fill("Annur");
  await field("district").fill("Chennai");
  assert.equal(await field("village").inputValue(), "");
  assert.equal(await field("taluk").inputValue(), "");
  await field("district").fill("Coimbatore");
  await field("taluk").fill("Annur");
  await field("village").fill("Vadavalli");
  await field("number").fill("00125/2A");
  await field("sub").fill("2A");
  await field("nickname").fill("Sample field");
  await layout("find-property");
  await click("Save draft");
  await button("Archive").waitFor();
  await page.getByText("Resume draft", { exact: true }).click();
  await field("number").waitFor();
  assert.equal(await field("number").inputValue(), "00125");
  await click("Search Property");
  await page.waitForURL("**/records?service=" + service);
  await page.reload();
  await $(".drop input").waitFor();
  assert(
    await $(".land")
      .getByText(/Live government lookup unavailable/)
      .count(),
  );
  const pdf = await PDFDocument.create();
  for (const [i, year] of ["2008", "2017"].entries()) {
    const sheet = pdf.addPage();
    [
      "Document number: DEMO-" + i,
      "Registration year: " + year,
      "Transaction type: " + (i ? "Release" : "Mortgage"),
      "Survey number: 00125/2A",
      "Extent: 2.75 acres",
    ].forEach((line, j) =>
      sheet.drawText(line, { x: 30, y: 700 - j * 24, size: 14 }),
    );
  }
  const file = {
    name: "test.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdf.save()),
  };
  const upload = async (f) => $(".drop input").setInputFiles(f);
  await upload({ ...file, buffer: Buffer.from("%PDF-broken%%EOF") });
  await page.getByText(/Cannot read this file/).waitFor();
  await upload(file);
  await $(".timeline details").nth(1).waitFor();
  await upload(file);
  await page.getByText(/already been added/).waitFor();
  await click("Remove");
  await $(".timeline details").first().waitFor({ state: "detached" });
  await upload(file);
  await $(".timeline details").nth(1).waitFor();
  for (const format of ["png", "jpeg"]) {
    const buffer = await sharp({
      create: { width: 20, height: 20, channels: 3, background: "#ffffff" },
    })
      .toFormat(format)
      .toBuffer();
    await upload({
      name: "photo." + format,
      mimeType: "image/" + format,
      buffer,
    });
    await button("Remove").nth(1).waitFor();
    await button("Remove").nth(1).click();
    await button("Remove").nth(1).waitFor({ state: "detached" });
  }
  const doc = db
    .prepare("select id,pid from property_documents where active=1")
    .get();
  assert.equal((await req.get("/api/properties/" + doc.id)).status(), 200);
  await $(".row button").filter({ hasText: "Preview" }).click();
  await $(".preview img").evaluate((i) => i.decode());
  await click("Close");
  await field("area").fill("2.50");
  await $('.sheet select[aria-label="Original unit"]')
    .first()
    .selectOption("acres");
  await layout("records");
  await click("Continue");
  await page.waitForURL("**/relationship?service=" + service);
  await click("Son or daughter");
  await $(".relations ~ label select").selectOption("yes");
  await layout("relationship");
  await click("Continue");
  await page.waitForURL("**/confirm?service=" + service);
  await page.getByText("Some details are incorrect", { exact: true }).click();
  await $(".check input[type=checkbox]").first().check();
  await $("textarea").fill("Please compare the source records.");
  await layout("confirmation");
  await click("Save and continue");
  await page.waitForURL("**/services/" + service + "?property=*");
  await layout("service");
  assert.equal(
    db.prepare("select count(*) n from property_disputes").get().n,
    1,
  );
  assert.equal(
    db.prepare("select count(*) n from properties where state='saved'").get().n,
    1,
  );
  const saved = JSON.parse(
    db.prepare("select details from properties").get().details,
  );
  assert.equal(saved.answers.deceased, "yes");
  const create = (data) =>
    post({
      action: "advance",
      step: 2,
      service,
      id: randomUUID(),
      version: 0,
      data,
    });
  assert.equal((await create(saved)).error, "duplicate");
  const second = await create({
    ...blank(),
    unknown: true,
    nickname: "No papers",
  });
  assert(second.property);
  const third = await create({
    ...blank(),
    noSub: true,
    number: "007",
    district: "Coimbatore",
    taluk: "Annur",
    village: "Annur",
  });
  assert(third.property);
  const revision = {
    id: third.property.id,
    version: 1,
    service,
    action: "advance",
    data: { ...third.property.data, nickname: "Revised" },
    step: 2,
  };
  const edited = await post(revision);
  assert.equal(edited.property.data.nickname, "Revised");
  assert.equal((await post(revision)).error, "stale");
  assert.equal(
    (await post({ ...revision, version: 2, action: "archive" })).property.state,
    "archived",
  );
  const other = await page.context().browser().newContext({ baseURL });
  try {
    assert.equal(
      (await other.request.get("/api/properties/" + doc.id)).status(),
      403,
    );
    const auth = async (data) =>
      (
        await other.request.post("/api/auth", {
          data,
          headers: { Origin: baseURL },
        })
      ).json();
    const pending = (
      await auth({
        action: "register",
        mobile: "9000000002",
        profile: {
          name: "Sample Two",
          email: "",
          language: "en",
          district: "",
          consent: true,
        },
      })
    ).pending;
    assert(
      (
        await auth({
          action: "verify",
          purpose: "register",
          id: pending.id,
          code: pending.inbox,
        })
      ).ok,
    );
    assert.equal(
      (await other.request.get("/api/properties/" + doc.id)).status(),
      404,
    );
    const attempt = await other.request.post("/api/properties", {
      headers: { Origin: baseURL },
      data: { action: "archive", service, id: doc.pid, version: 1 },
    });
    assert.equal(attempt.status(), 404);
    const outsider = await other.newPage();
    await outsider.goto(root + "/" + doc.pid);
    assert(
      !(await outsider.locator("body").innerText()).includes("Sample field"),
    );
    await outsider.close();
  } finally {
    await other.close();
  }
  await go(root + suffix);
  await layout("my-properties");
  await click("Use for a grievance");
  await click("Continue with selected property");
  await page.waitForURL("**/services/" + service + "?property=*");
  for (const id of ["document-assistant", "resolution-checklist"]) {
    await go("/citizen/services/" + id);
    await $('a[href*="assisted=1"]').click();
    await $(".handoff").waitFor();
  }
  console.log("Property workflows and cross-user access passed");
}
