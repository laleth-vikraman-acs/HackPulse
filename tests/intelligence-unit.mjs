import test from "node:test";
import assert from "node:assert/strict";
import { difference, ask, cents } from "../src/lib/intelligence.ts";

function record(extra = {}) {
  const values = { area: "2.50 acres", survey: "125/2A", date: "2024",
    district: "Coimbatore", village: "Annur", interest: "Full", ...extra };
  const fields = Object.entries(values).map(([key, value]) => ({
    key, normalized: value, value, quote: key + " " + value,
    confidence: "HIGH", method: "embedded", alternatives: [],
  }));
  return { id: "doc", name: "sample", job: "job", notes: [],
    pages: [{page: 1, original: { raw: "" }, fields}] };
}
test("compare aligned parcels in cents", () => {
  assert.equal(cents("2.50 ஏக்கர்"), 250);
  assert.equal(difference(record(), record({area:"225 cents"})), 25);
});
test("withhold differences for ambiguous, partial or different parcels", () => {
  for (const changes of [{survey:"125/2B"}, {interest:"partial"}, {date:"2023"}, {area:"2 plots"}])
    assert.equal(difference(record(), record(changes)), null);
  const d = record({sub:"2A"});
  d.pages[0].fields.at(-1).alternatives.push("2B");
  assert.equal(difference(record(), d), null);
});
test("Tamil answers carry original evidence after review", () => {
  const d = record();
  d.notes.push({page:1,field:"0",original:"2.50 acres",value:"2.25 acres",status:"accepted",job:"job"});
  const result = ask([d], "பரப்பளவு என்ன?", true);
  assert.match(result.answer,/2\.25/);
  assert.equal(result.refs[0].quote,"area 2.50 acres");
  assert.equal(result.refs[0].page,1);
});
