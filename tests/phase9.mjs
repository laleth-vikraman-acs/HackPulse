import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
export async function seed({ aid, uid, ctx, dept, baseURL, db, stranger }) {
  const headers = { Origin: baseURL },
    url = "/api/land",
    get = async (c) => {
      const r = await c.request.get(url + "?aid=" + aid);
      assert.equal(r.status(), 200);
      return r.json();
    };
  const send = async (c, data, status = 200, file) => {
    const r = await c.request.post(url, {
      headers,
      multipart: { payload: JSON.stringify(data), ...(file ? { file } : {}) },
    });
    assert.equal(
      r.status(),
      status,
      JSON.stringify([data.action, status, r.status()]),
    );
    return r;
  };
  const act = async (c, data, expected, file) =>
    send(
      c,
      { aid, revision: (await get(c)).revision, ...data },
      expected,
      file,
    );
  const v = await get(ctx);
  assert(v.place);
  assert.equal((await stranger.request.get(url + "?aid=" + aid)).status(), 404);
  const people = [];
  for (let i = 0; i < 5; i++) {
    const member = {
      name: "Participant " + i,
      id: randomUUID(),
      pid: v.place.id,
      parents:
        i === 3 ? [people[1].id, people[2].id] : i === 1 ? [people[0].id] : [],
      partners: [],
      living: "Living",
      residence: "",
      participation: "Reported",
      notes: "",
      doc: "",
      relation: "Family",
    };
    assert.equal(
      (
        await ctx.request.post("/api/citizen", {
          headers,
          data: { action: "family", member },
        })
      ).status(),
      200,
    );
    people.push(member);
  }
  assert.equal(
    (
      await ctx.request.post("/api/citizen", {
        headers,
        data: {
          action: "family",
          member: { ...people[0], parents: [people[3].id] },
        },
      })
    ).status(),
    403,
  );
  const boundary = {
    source: "DEMONSTRATION_GEOMETRY",
    notes: "fictional",
    shape: [
      [78, 11],
      [78.001, 11],
      [78.001, 11.001],
      [78, 11.001],
      [78, 11],
    ],
  };
  await act(ctx, { action: "boundary", boundary });
  await act(ctx, {
    action: "plan",
    plan: {
      name: "A",
      mode: "Equal",
      area: 1,
      people: people.map((p) => ({ id: p.id, value: "" })),
      angle: 0,
      reserve: 0,
      geometry: (await get(ctx)).geometry,
      road: -1,
      constraints: "",
    },
  });
  const plan = (await get(ctx)).events[0];
  assert.equal(plan.data.proposal.pieces.length, 5);
  if (process.env.UI9) await (await import("./land-ui.mjs")).ui(ctx);
  assert.equal(
    (await ctx.request.get(url + "?aid=" + aid + "&plan=" + plan.seq)).status(),
    200,
  );
  const invite = async () =>
    (
      await (
        await act(ctx, {
          action: "invite",
          person: people[0].id,
          proposal: plan.seq,
          doc: v.docs[0].id,
        })
      ).json()
    ).token;
  const token = await invite();
  await send(ctx, { action: "accept", token }, 409);
  const { id } = await (
    await send(stranger, { action: "accept", token })
  ).json();
  assert.equal(
    (await stranger.request.get(url + "?sharedFile=" + id)).status(),
    200,
  );
  await send(stranger, { action: "accept", token }, 409);
  await send(stranger, {
    action: "respond",
    id,
    choice: "Object",
    comment: "Check road",
  });
  await act(ctx, { action: "revoke", id });
  assert.equal(
    (await stranger.request.get(url + "?sharedFile=" + id)).status(),
    404,
  );
  await send(stranger, { action: "shared", id }, 409);
  await send(stranger, { action: "decline", token: await invite() });
  const expired = await invite();
  db.prepare("UPDATE land_shares SET expires=1 WHERE aid=?").run(aid);
  await send(stranger, { action: "accept", token: expired }, 409);
  console.log("Family, partition and invitation controls passed");
  const file = {
    name: "test.png",
    mimeType: "image/png",
    buffer: readFileSync("public/family.png"),
  };
  async function visit(state) {
    const latest = (await get(dept)).visit || {
      purpose: "Measure",
      shape: null,
      points: [],
      date: "",
      method: "",
      edges: "",
      neighbours: "",
      observation: "",
      discrepancy: "",
      inspector: "",
    };
    const visit = {
      ...latest,
      state,
      ...(state === "ASSIGNED" ? { inspector: "TEST-OFFICE" } : {}),
      ...(state === "SCHEDULED" ? { date: "2027-02-07" } : {}),
      ...(state === "EVIDENCE_SUBMITTED"
        ? { measured: 11000, method: "Manual", observation: "Fictional" }
        : {}),
    };
    await act(
      dept,
      { action: "visit", visit },
      200,
      state === "EVIDENCE_SUBMITTED" ? file : null,
    );
  }
  for (const state of [
    "REQUESTED",
    "ASSIGNED",
    "SCHEDULED",
    "IN_PROGRESS",
    "EVIDENCE_SUBMITTED",
    "REVIEW_REQUIRED",
    "COMPLETED",
  ])
    await visit(state);
  const evidence = (await get(dept)).events.find((e) => e.data.file).data.file;
  assert.equal(
    (await ctx.request.get(url + "?aid=" + aid + "&file=" + evidence)).status(),
    404,
  );
  assert(
    (
      await (
        await dept.request.get(url + "?aid=" + aid + "&file=" + evidence)
      ).body()
    ).equals(file.buffer),
  );
  await act(ctx, { action: "boundary", boundary });
  assert.equal((await get(dept)).visit.state, "REINSPECTION_REQUIRED");
  for (const state of [
    "ASSIGNED",
    "SCHEDULED",
    "IN_PROGRESS",
    "EVIDENCE_SUBMITTED",
    "REVIEW_REQUIRED",
    "COMPLETED",
  ])
    await visit(state);
  const text = "தமிழ் நில ஆய்வு · reviewed";
  await act(
    dept,
    {
      action: "publish",
      text,
      checked: true,
      approved: true,
      approval: "test",
    },
    409,
  );
  const inv = "/api/investigations",
    details = async () => (await dept.request.get(inv + "?aid=" + aid)).json();
  const command = async (action, extra = {}) =>
    assert.equal(
      (
        await dept.request.post(inv, {
          headers,
          data: {
            action,
            aid,
            rid: (await details()).current?.id || "",
            ...extra,
          },
        })
      ).status(),
      200,
      action,
    );
  const { tick } = await import("../src/lib/investigation/engine.ts");
  const drain = async () => {
    for (let i = 0; i < 25 && (await tick()); i++) {}
    return (await details()).current;
  };
  await command("start");
  await drain();
  await act(ctx, {
    action: "plan",
    plan: { ...plan.data.plan, geometry: (await get(ctx)).geometry },
  });
  const run = await drain();
  assert(
    run.memory.tasks.some(
      (t) => t.agent === "ownership" && t.state === "REUSED",
    ),
  );
  for (const f of run.memory.findings)
    await command("decision", {
      subject: f.id,
      value: "CONFIRMED",
      reason: "Fictional review",
    });
  for (const c of run.memory.risk.claims.filter(
    (c) => c.points && !c.suppressed,
  ))
    await command("riskReview", {
      subject: c.id,
      value: "CONFIRMED",
      reason: "Fictional review",
    });
  for (const subject of ["details", "documents", "inspection"])
    await command("check", { subject });
  await command("finish");
  assert.equal(
    (await ctx.request.get(url + "?aid=" + aid + "&internal")).status(),
    404,
  );
  assert.equal(
    (await dept.request.get(url + "?aid=" + aid + "&internal")).status(),
    200,
  );
  const report = await act(dept, { action: "previewReport", text });
  assert((await report.body()).subarray(0, 4).toString() === "%PDF");
  assert((await report.body()).includes(Buffer.from("NotoSansTamil")));
  const approval = report.headers()["x-preview"];
  await act(
    dept,
    {
      action: "publish",
      text: text + "!",
      approval,
      approved: true,
      checked: true,
    },
    409,
  );
  await act(dept, {
    action: "publish",
    text,
    approval,
    approved: true,
    checked: true,
  });
  const published = await get(ctx);
  assert.equal(published.status, "REPORT_READY");
  const download = url + "?aid=" + aid + "&report=" + published.reports[0].id;
  assert.equal((await stranger.request.get(download)).status(), 404);
  assert.equal((await ctx.request.get(download)).status(), 200);
  console.log("Inspection, evidence, agent reuse and publication passed");
}
