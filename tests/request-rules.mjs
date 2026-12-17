import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, createHash } from "node:crypto";
import { seal, unseal } from "../src/lib/seal.ts";
import {
  flows,
  checkAnswers,
  ready,
  checklist,
  formSchema,
  labels,
} from "../src/lib/requests.ts";
const form = {
  answers: {},
  people: [],
  step: 2,
  links: [],
  missing: {},
  readable: false,
  language: "ta",
  email: "",
};
test("Eight services use a common bilingual checklist", () => {
  assert.equal(Object.keys(flows).length, 8);
  for (const [name, f] of Object.entries(flows)) {
    assert(f.heading.includes("|"));
    for (const x of [...f.fields, ...f.people]) assert(x.label.includes("|"));
    assert(
      checklist(name, form, null, []).every((r) =>
        labels[r.kind].includes("|"),
      ),
    );
    assert.doesNotThrow(() => checkAnswers(name, form, false));
  }
});
test("Conditional evidence and changed answers", () => {
  const code = "inheritance-name-update";
  const keys = (answers) =>
    checklist(code, { ...form, answers }, { role: "agent" }, []).map(
      (r) => r.kind,
    );
  assert(keys({ will: "Yes", prior: "Yes" }).includes("will"));
  assert(keys({ prior: "Yes" }).includes("prior"));
  assert(!keys({ will: "No" }).includes("will"));
  assert(keys({}).includes("authorization"));
  assert(
    checklist(code, { ...form, links: [{ kind: "will" }] }, null, []).some(
      (r) => r.kind === "will",
    ),
  );
});
test("Validation and missing evidence", () => {
  const a = {
    type: "Patta",
    goals: "Find survey number",
    condition: "Faded",
    language: "Tamil",
  };
  assert.throws(
    () => ready("document-assistant", { ...form, answers: a }),
    /readable/,
  );
  assert.throws(
    () => ready("partition-planner", { ...form, answers: { area: "-2" } }),
    /area/,
  );
  assert.throws(
    () =>
      checkAnswers("document-assistant", {
        ...form,
        answers: { ...a, type: "fake" },
      }),
    /invalid/,
  );
  assert.throws(
    () =>
      checkAnswers("document-assistant", {
        ...form,
        answers: a,
        missing: { any: { reason: "fake" } },
      }),
    /missing/,
  );
  assert(
    !formSchema.safeParse({ ...form, links: [{ id: "invalid" }] }).success,
  );
});
test("Encrypted originals bind owner, content and nonce", () => {
  process.env.DOCUMENT_KEY = randomBytes(32).toString("base64");
  const b = randomBytes(500),
    hash = createHash("sha256").update(b).digest("hex");
  const row = { bytes: seal(b, 1, hash), hash, sealed: 1 };
  assert.notDeepEqual(row.bytes, seal(b, 1, hash));
  assert.deepEqual(unseal(row, 1), b);
  assert.throws(() => unseal(row, 2));
  row.bytes[19] ^= 1;
  assert.throws(() => unseal(row, 1));
});
