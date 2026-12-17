import { test } from "node:test";
import assert from "node:assert/strict";
import {
  execute,
  plan,
  task,
  validate,
  modelPlan,
} from "../src/lib/investigation/rules.ts";
function file(id, kind, extra = {}) {
  const base = {
    survey: "125/2",
    district: "Coimbatore",
    taluk: "Annur",
    village: "Vadavalli",
    holder: "R. Muthu",
    area: "2.50 acres",
    date: "2024",
    interest: "Full",
    ...extra,
  };
  return {
    hash: id,
    id,
    kind,
    category: kind,
    name: "Fictional " + kind,
    state: "COMPLETED",
    facts: Object.entries(base).map(([key, value]) => ({
      key,
      value,
      confidence: "HIGH",
      doc: id,
      page: 1,
      quote: key + " " + value,
    })),
  };
}
const patta = file("a", "Patta");
function analyze(files, service = "boundary-verification", answers = []) {
  const m = {
    service,
    files,
    findings: [],
    transactions: [],
    tasks: [],
    survey: [],
    family: [],
    claims: [],
    responses: [],
  };
  for (const k of plan(m)) {
    m.tasks.push(task(k, files, m.tasks));
    execute(k, m, {
      app: {
        form: {
          missing: {},
          people: [{ name: "Demo relative", relation: "Child" }],
        },
      },
      answers,
      actions: [],
    });
    validate(m);
  }
  return m;
}
test("Fictional inheritance and dependent evidence", () => {
  const m = analyze(
    [patta, file("d", "death", { deceased: "R. Muthu" })],
    "inheritance-name-update",
  );
  assert(m.findings.some((f) => f.request === "heir"));
  assert(m.family.some((f) => f.status === "DOCUMENTED_RELATIONSHIP"));
  assert(m.family.some((f) => f.status === "CITIZEN_REPORTED"));
  assert(!m.tasks.some((t) => t.agent === "survey") || m.survey.length);
  const n = analyze([patta], "inheritance-name-update", [
    { category: "heir", mode: "unavailable" },
  ]);
  assert(n.findings.find((f) => f.request === "heir").held);
});
test("Survey evidence needs historical context", () => {
  const other = file("b", "Adangal", { survey: "125/3" });
  const f = analyze([patta, other]).findings.find((f) => f.request === "FMB");
  assert.equal(f.refs.length, 2);
  assert(
    !analyze([patta, other, file("c", "FMB")]).findings.some(
      (f) => f.request === "FMB",
    ),
  );
});
test("Aligned full interests and excluded partial sales", () => {
  const sale = file("b", "sale", { area: "2.75 acres" });
  const m = analyze([patta, sale]);
  assert(m.findings.some((f) => f.title.includes("25 cents")));
  assert.equal(m.transactions.length, 1);
  for (const d of [
    { ...sale, partial: true },
    file("b", "sale", { area: "2.75 acres", village: "Other" }),
  ])
    assert(
      !analyze([patta, d]).findings.some((f) => f.title.includes("cents")),
    );
});
test("Spelling is a review issue", () => {
  const m = analyze(
    [patta, file("b", "sale", { holder: "R. Muthusamy" })],
    "name-mismatch-check",
  );
  assert(
    m.findings.some((f) => f.category === "identity" && f.request === "name"),
  );
});
test("Unreadable survey never becomes a reliable value", () => {
  const m = analyze([file("b", "Patta", { survey: "" })], "document-assistant");
  assert.equal(m.findings[0].category, "document");
  assert(m.findings[0].request);
  assert(!m.tasks.some((t) => t.agent === "family"));
});
test("Consistent records yield no discrepancy", () => {
  const m = analyze([patta, file("b", "sale")]);
  assert.equal(m.findings.length, 0);
  assert(m.draft.includes("Human review required"));
});
test("Unknown tools and missing source rejected", () => {
  assert.throws(() =>
    modelPlan.parse({ checks: ["delete"], focus: "quality" }),
  );
  assert.throws(() =>
    validate({ tasks: [{ agent: "survey", tool: "delete" }] }),
  );
  assert.throws(() => validate({ tasks: [], findings: [{ refs: [] }] }));
});
