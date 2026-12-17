import { chromium } from "playwright";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import assert from "node:assert/strict";
import { blank } from "../src/lib/property.ts";
import { flows, tr, checklist } from "../src/lib/requests.ts";
import { readFileSync } from "node:fs";
export async function suite(baseURL, password) {
  const db = new DatabaseSync(process.env.DB_FILE),
    browser = await chromium.launch({ channel: "chrome" });
  const ctx = await browser.newContext({ baseURL, reducedMotion: "reduce" }),
    page = await ctx.newPage();
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e.message);
    errors.push(e.message);
  });
  const api = "/api/applications",
    base = "/citizen/applications",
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
      page.getByRole("button", { name, exact: true }).first().click(),
    go = async (url) => {
      await page.goto(url);
      await page.waitForLoadState("networkidle");
    };
  async function shot(name, mobile = false) {
    for (const w of mobile ? [320, 390, 768, 1440] : [1440]) {
      await page.setViewportSize({ width: w, height: 960 });
      await page.evaluate(() => document.fonts.ready);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name + " overflow " + w,
      );
      if (w === 390 || w === 1440)
        await page.screenshot({
          path: "screenshots/" + name + (w === 390 ? "-mobile" : "") + ".png",
          style: name.startsWith("dialog")
            ? ""
            : ".cases .bar4,.cases .steps4{position:static!important}",
          fullPage: !name.startsWith("dialog"),
          caret: "initial",
        });
    }
    console.log("Captured", name);
  }
  try {
    await sign(ctx, "9000000001");
    const uid = db.prepare("SELECT uid FROM citizen_profiles").get().uid,
      pid = randomUUID();
    db.prepare(
      "INSERT INTO properties(id,uid,state,step,version,details,demo,updated) VALUES(?,?,'saved',4,1,?,'[]',?)",
    ).run(
      pid,
      uid,
      JSON.stringify({
        ...blank(),
        district: "Coimbatore",
        taluk: "Annur",
        village: "Vadavalli",
        number: "125",
        sub: "2A",
        holderName: "R. Muthu",
        role: "child",
        area: "2.50",
        unit: "acres",
        verdict: "correct",
      }),
      Date.now(),
    );
    const pdf = await PDFDocument.create();
    for (const i of [1, 2]) {
      const p = pdf.addPage([600, 410]);
      p.drawText("SAMPLE  /  LAND RECORD     0" + i, {
        x: 50,
        y: 325,
        size: 22,
      });
      p.drawText("Survey number: 125/2A     Extent: 2.50 acres", {
        x: 50,
        y: 265,
        size: 16,
      });
    }
    const buffer = Buffer.from(await pdf.save()),
      file = { name: "sample.pdf", mimeType: "application/pdf", buffer };
    const result = await ctx.request.post("/api/properties", {
      headers,
      multipart: { file, id: pid, kind: "EC", version: "1" },
    });
    assert.equal(result.status(), 200);
    const ec = (await result.json()).property.docs[0].id;
    const cases = {};
    for (const [service, f] of Object.entries(flows)) {
      const id = randomUUID();
      const create = {
        action: "start",
        service,
        id,
        pid: f.property ? pid : null,
      };
      assert.equal((await post(create)).id, id);
      assert.equal((await post(create)).id, id);
      const row = db
          .prepare("SELECT form FROM applications WHERE id=?")
          .get(id),
        form = JSON.parse(row.form);
      if (service === "inheritance-name-update")
        assert.equal(form.answers.holder, "R. Muthu");
      for (const x of f.fields) {
        if (x.type === "area") {
          form.answers[x.key] = x.key === "estimate" ? "2.75" : "2.50";
          continue;
        }
        if (x.type === "date") continue;
        form.answers[x.key] = x.options.length
          ? tr(x.options[0], false)
          : x.type === "number"
            ? "3"
            : {
                notes:
                  "Please compare the recorded details with the available documents.",
                name0: "R. Muthu",
                name1: "R. Muthhu",
                name2: "R. Muthu",
                refs: "Patta and sale deed",
                relation: "Daughter",
                purpose: "Discuss shared access",
                numbers: "124/1",
                problem: "Unable to locate the previous survey",
                since: "2023",
                folder: "Family land records",
              }[x.key] ||
              form.answers[x.key] ||
              "Sample";
      }
      if (f.module === "prepare") form.answers.missing = "Chitta";
      if (f.people.length)
        form.people = [
          {
            name: "R. Meena",
            relation: "Sister",
            participation: "Undecided",
            ...(f.module === "plan" ? { proposed: "2.75" } : {}),
          },
        ];
      if (f.module === "family") {
        assert(
          checklist(service, form, null, []).some((r) => r.kind === "will"),
        );
        assert(
          !checklist(
            service,
            { ...form, answers: { ...form.answers, will: "No" } },
            null,
            [],
          ).some((r) => r.kind === "will"),
        );
      }
      const update = { id, action: "save", form, version: 1 };
      assert.equal((await post(update)).version, 2);
      assert.equal((await post(update)).error, "stale");
      cases[f.module] = { id, form, service };
    }
    const { id } = cases.gis;
    await go(base + "/" + id);
    await $("[name=near][value=No]").check();
    assert.equal(await $("[name=numbers]").count(), 0);
    await $("[name=near][value=Yes]").check();
    await $("[name=notes]").fill("Please compare the boundary measurements.");
    await page.getByText("All changes saved").waitFor();
    await page.reload();
    await $("[name=notes]").waitFor();
    assert.equal(
      await $("[name=notes]").inputValue(),
      "Please compare the boundary measurements.",
    );
    await $(".switch select").selectOption("ta");
    await $("html[lang=ta]").waitFor();
    await shot("question-ta", true);
    await $(".switch select").selectOption("en");
    await click("Save and continue");
    await $(".drop4").waitFor();
    await shot("upload", true);
    await click("I don't have this document");
    await $(".modal4 select").selectOption({ index: 1 });
    await $(".modal4 textarea").fill("The original was lost during a move.");
    await shot("dialog-missing", true);
    await click("Save reason");
    await $(".categories4 button").filter({ hasText: "Encumbrance" }).click();
    await $(".upload4 .btn").filter({ hasText: "existing records" }).click();
    await click("Use existing document");
    await click("Preview");
    await $(".paper4 img").evaluate((i) => i.decode());
    await click("Next ›");
    await $('.paper4 img[src$="page=2"]').evaluate((i) => i.decode());
    await shot("dialog-preview", true);
    await click("Close");
    const image = async (format) => ({
      name: "photo." + format,
      mimeType: "image/" + format,
      buffer: await sharp({
        create: { width: 800, height: 800, channels: 3, background: "#f4f4f4" },
      })
        .toFormat(format)
        .toBuffer(),
    });
    const jpg = await image("jpeg"),
      png = await image("png"),
      webp = await image("webp");
    const send = async (file, aid = id) =>
      ctx.request.post(api, {
        headers,
        multipart: { file, id: aid, kind: "photo" },
      });
    for (const invalid of [
      { ...jpg, name: "fake.png" },
      { ...file, buffer: Buffer.from("%PDF-bad%%EOF") },
      { ...file, buffer: Buffer.alloc(0) },
      { ...file, buffer: Buffer.alloc(10485760 + 17000) },
      { ...jpg, mimeType: "text/plain" },
    ])
      assert((await send(invalid)).status() >= 400);
    await $(".categories4 button").filter({ hasText: "Photographs" }).click();
    await $(".drop4 input").first().setInputFiles([png, webp]);
    await $(".info4").nth(1).waitFor();
    await $(".drop4 input[capture]").setInputFiles(jpg);
    await $(".info4").nth(2).waitFor();
    await $(".drop4 input")
      .first()
      .setInputFiles({ ...jpg, name: "another.jpg" });
    await page.getByText(/already available in your records/).waitFor();
    await click("Cancel");
    await click("Save and continue");
    await $("input[name=consent]").waitFor();
    await click("Edit");
    await click("Cancel");
    await click("Grievance details");
    await $("[name=notes]").fill("Compare the recorded and measured extent.");
    await click("Save and continue");
    await click("Save and continue");
    await page.getByText("All changes saved").waitFor();
    await shot("review-application", true);
    const review = db.prepare("select * from applications where id=?").get(id);
    assert.equal(JSON.parse(review.form).links.length, 4);
    await $("[name=consent]").check();
    await click("Submit for review");
    await page.waitForURL((url) => url.searchParams.has("sent"));
    await page.getByText(/submitted successfully/).waitFor();
    await shot("submitted", true);
    const repeat = await post({
      id,
      action: "submit",
      version: review.version,
      form: JSON.parse(review.form),
      consent: true,
    });
    assert.match(repeat.ref, /^ENT-\d{4}-\d{6}$/);
    assert.equal(db.prepare("select count(*) n from review_queue").get().n, 1);
    await $(".switch select").selectOption("ta");
    const download = page.waitForEvent("download");
    await $(".cases .outlineBtn").first().click();
    const receipt = readFileSync(await (await download).path());
    assert((await PDFDocument.load(receipt)).getPageCount() > 0);
    const render = await import("node:child_process");
    const out = render.execFileSync(
      process.execPath,
      ["scripts/read-pdf.mjs", "preview"],
      { input: receipt },
    );
    await sharp(Buffer.from(JSON.parse(out)[0], "base64"))
      .png()
      .toFile("screenshots/receipt-ta.png");
    await $(".switch select").selectOption("en");
    await go(base);
    await shot("tracking", true);
    const secondPdf = await PDFDocument.create();
    secondPdf.addPage().drawText("Private sample");
    const secondBytes = Buffer.from(await secondPdf.save());
    const privatePdf = await (
      await send({ ...file, buffer: secondBytes }, cases.organize.id)
    ).json();
    assert.equal(privatePdf.doc.quality.pages, 1);
    const duplicate = await (
      await send(
        { ...file, name: "renamed.pdf", buffer: secondBytes },
        cases.explain.id,
      )
    ).json();
    assert.equal(duplicate.duplicate, true);
    assert.equal(duplicate.doc.id, privatePdf.doc.id);
    const pixels = await (
      await send(
        {
          ...png,
          name: "metadata.png",
          buffer: await sharp(png.buffer)
            .png({ compressionLevel: 9 })
            .toBuffer(),
        },
        cases.organize.id,
      )
    ).json();
    assert.equal(pixels.pixelMatch, true);
    const hidden = (
      await (
        await send(
          {
            ...jpg,
            name: "private.png",
            mimeType: "image/png",
            buffer: await sharp(png.buffer).resize(110).png().toBuffer(),
          },
          cases.organize.id,
        )
      ).json()
    ).doc;
    assert(hidden);
    const outsider = await browser.newContext({ baseURL });
    await sign(outsider, "9000000002");
    const url = api + "?id=" + id + "&doc=";
    assert.equal((await outsider.request.get(url + ec)).status(), 404);
    assert.equal((await outsider.request.get(url + hidden.id)).status(), 404);
    const department = await browser.newContext({ baseURL });
    assert(
      (
        await auth(department, {
          action: "department",
          login: "TEST-OFFICE",
          password,
        })
      ).ok,
    );
    const officer = await department.newPage();
    assert.equal((await department.request.get(url + hidden.id)).status(), 404);
    assert.equal(
      (await department.request.get(url + privatePdf.doc.id)).status(),
      404,
    );
    assert.equal(
      (
        await department.request.get(
          api + "?id=" + cases.organize.id + "&doc=" + hidden.id,
        )
      ).status(),
      404,
    );
    db.prepare("UPDATE property_documents SET active=0 WHERE id=?").run(ec);
    assert.deepEqual(
      await (await department.request.get(url + ec)).body(),
      buffer,
    );
    await officer.goto("/department/applications");
    await officer.waitForLoadState("networkidle");
    for (const width of [1440, 390]) {
      await officer.setViewportSize({ width, height: 920 });
      await officer.screenshot({
        path:
          "screenshots/department-queue" +
          (width === 390 ? "-mobile" : "") +
          ".png",
        fullPage: true,
      });
      assert(
        await officer.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    await officer.locator(".queue a").first().click();
    await officer.getByText("Start review", { exact: true }).click();
    await officer.getByText("Under review", { exact: true }).first().waitFor();
    await go(base + "/" + id);
    await page.getByText("Under review", { exact: true }).first().waitFor();
    await go("/citizen/services/document-assistant?assisted=1");
    await click("Start a new request");
    await $(".steps4").waitFor();
    for (const [module, { service, id, form }] of Object.entries(cases)) {
      await go(base + "/" + id);
      if (module === "gis") {
        await go("/citizen/services/" + service + "?property=" + pid);
        await click("Start request");
        await $(".steps4").waitFor();
      }
      await shot("question-" + service, true);
      if (module === "gis" || module === "organize") continue;
      if (module === "explain") {
        form.links = [
          {
            id: privatePdf.doc.id,
            kind: "any",
            label: "EC",
            year: "",
            date: "",
            survey: "",
            description: "",
          },
        ];

        form.readable = true;
      }
      form.step = 4;
      const submitted = await post({
        action: "submit",
        form,
        consent: true,
        id,
        version: 2,
      });
      assert(submitted.ref, JSON.stringify(submitted));
    }
    assert.equal(
      db.prepare("select count(distinct ref) n from applications").get().n,
      7,
    );
    await go(base + "/" + cases.organize.id);
    db.prepare("UPDATE sessions SET expires=1 WHERE uid=?").run(uid);
    await $("[name=folder]").fill("Restored draft");
    await page.getByText(/Session ended/).waitFor();
    db.exec(
      "UPDATE limits SET until=0;UPDATE verification_challenges SET created=0",
    );
    await sign(ctx, "9000000001");
    await click("Unable to save — Retry");
    await page.getByText("All changes saved").waitFor();
    await page.reload();
    assert.equal(await $("[name=folder]").inputValue(), "Restored draft");
    assert.deepEqual(errors, []);
    console.log(
      "All eight services, attachments, receipts, queue, recovery and isolation passed",
    );
  } catch (e) {
    console.error(
      "Page",
      page.url(),
      (await page.locator("body").innerText()).slice(-550),
    );
    throw e;
  } finally {
    await browser.close();
    db.close();
  }
}
