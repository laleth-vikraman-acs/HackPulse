import test from "node:test";
import assert from "node:assert/strict";
import {
  assess,
  areaScore,
  boundaryScore,
  band,
  summarize,
} from "../src/lib/investigation/risk.ts";
import {
  matchParcel,
  compare,
  textScore,
  registration,
} from "../src/lib/investigation/similarity.ts";
const parcel = {
  village: "Vadavalli",
  district: "Coimbatore",
  taluk: "Annur",
  survey: "125/2A",
};
function doc(id, kind, fields = {}, extra = {}) {
  return {
    id,
    hash: id,
    name: id + ".pdf",
    kind,
    category: kind,
    partial: false,
    job: id,
    facts: Object.entries({
      ...parcel,
      date: "2020-02-01",
      interest: "Full",
      area: "2.50 acres",
      ...fields,
    }).map(([key, value]) => ({
      key,
      value,
      quote: key + " " + value,
      doc: id,
      page: 1,
      confidence: "HIGH",
    })),
    ...extra,
  };
}
const a = doc("a", "sale", {
  seller: "R. Muthu",
  buyer: "Arun Kumar",
  number: "11/2020",
  sro: "Annur",
});
const b = doc("b", "sale", {
  seller: "R Muthu",
  buyer: "Ravi Kumar",
  date: "2022-02-01",
  number: "14/2022",
  sro: "Annur",
});
const p = doc("p", "Patta", { holder: "Arun Kumar" });
test("1 renamed binary identity never adds points", () => {
  const copy = { ...p, id: "other", name: "renamed.pdf" };
  assert.equal(compare(p, copy).score, 100);
  assert.equal(compare(p, copy).relation, "EXACT_DUPLICATE");
  assert.equal(assess([a, p, copy]).score, assess([a, p]).score);
});
test("2 normalized pixels, perceptual scans and Tamil OCR", () => {
  const x = {
    ...a,
    text8: "புல எண் 125/2A",
    prints: [{ pixels: "p", phash: "1111111110", regions: [50] }],
  };
  const y = { ...x, id: "z", hash: "z" };
  assert(compare(x, y).pixel);
  y.prints = [{ pixels: "q", phash: "1111111111", regions: [68] }];
  assert.equal(compare(x, y).relation, "LIKELY_RESCAN");
  assert.equal(compare(x, y).regions.length, 1);
  assert.equal(textScore("கொடி", "கொடி".normalize("NFD")), 100);
  assert(textScore("புல எண் 125/2A", "புல எண் 125/2B") < 100);
});
test("3 parcel distinctions and historical references", () => {
  for (const [survey, v] of [
    ["Survey No. 125 / 2A", "EXACT_PARCEL_MATCH"],
    ["புல எண் 125/2A", "EXACT_PARCEL_MATCH"],
    ["125/2B", "RELATED_SUBDIVISION"],
  ])
    assert.equal(matchParcel(parcel, { ...parcel, survey }), v);
  assert.equal(
    matchParcel(parcel, {
      ...parcel,
      survey: "200/1",
      previousSurvey: "125/2A",
    }),
    "HISTORICAL_REFERENCE_MATCH",
  );
  assert.equal(
    matchParcel(parcel, { ...parcel, village: "Elsewhere" }),
    "DIFFERENT_PROPERTY",
  );
  assert.equal(
    assess([a, doc("c", "sale", { village: "Elsewhere", buyer: "Someone" })])
      .score,
    null,
  );
});
test("4 and 11 competing full-interest transfers and later clarification", () => {
  const r = assess([a, b]);
  assert.equal(r.score, 15);
  assert.equal(r.priority.length, 1);
  for (const evidence of [
    doc("c", "cancellation", { date: "2021-01-01", prior: "11/2020" }),
    doc("d", "sale", {
      seller: "Arun Kumar",
      buyer: "R Muthu",
      date: "2021-01-01",
    }),
  ]) {
    const next = assess([a, b, evidence], [], r);
    assert.equal(next.score, 0);
    assert(next.changes.includes("TRANSACTION_CONFLICT"));
    assert.equal(r.score, 15);
  }
  assert.equal(assess([a, b, doc("z", "death")], [], r).score, 15);
});
test("5 legitimate resale, mortgage excluded", () => {
  assert.equal(
    assess([
      a,
      doc("c", "sale", {
        date: "2022-03-01",
        seller: "Arun Kumar",
        buyer: "Kumar",
      }),
    ]).score,
    0,
  );
  assert.equal(assess([a, { ...b, kind: "mortgage" }]).priority.length, 0);
});
test("6 and 7 partial portions and joint family interests", () => {
  const shares = ["1 acre", "1.50 acres"].map((area, i) =>
    doc("s" + i, "sale", {
      interest: "Partial",
      area,
      schedule: String(i),
      buyer: "B" + i,
      seller: "X",
    }),
  );
  assert.equal(assess(shares).priority.length, 0);
  assert.equal(
    assess([
      a,
      doc("j", "sale", {
        interest: "Joint",
        seller: "R Muthu",
        buyer: "Other",
      }),
    ]).priority.length,
    0,
  );
});
test("8 and 12 area and certificate reuse", () => {
  const deed = doc("q", "sale", { area: "2.75 acres", buyer: "Arun Kumar" });
  const r = assess([deed, p]);
  assert.equal(r.score, 5);
  assert.equal(areaScore(250, 275).delta, 25);
  assert(Math.abs(areaScore(250, 275).pct - 9.0909) < 0.001);
  assert.equal(assess([p, deed, doc("h", "heir")], [], r).reused, 1);
  assert.equal(areaScore(0, 1), null);
});
test("9 unavailable readings never imply low risk", () => {
  const r = assess([{ ...a, facts: [] }]);
  assert.equal(r.score, null);
  assert.equal(r.coverage, 0);
  assert.equal(r.classification, "INSUFFICIENT_EVIDENCE");
  assert.equal(
    summarize(
      [],
      r.factors.map((f) => f.id),
    ).coverage,
    null,
  );
});
test("10 and 13 conflicting copies grouped and reviewer dismissal versioned", () => {
  const c = doc("c", "sale", {
    buyer: "Ravi Kumar",
    seller: "R Muthu",
    sro: "Annur",
    number: "11/2020",
  });
  const r = assess([a, c]);
  assert.equal(r.pairs[0].relation, "CONFLICTING_COPY");
  assert.equal(r.score, 20);
  assert(r.claims.some((v) => v.suppressed === "OVERLAP"));
  assert.notEqual(
    registration(a),
    registration(doc("x", "sale", { number: "11/2020", sro: "Another" })),
  );
  const next = assess(
    [a, c],
    [{ decision: "DISMISSED", subject: r.priority[0] }],
    r,
  );
  assert(next.score < 20);
  assert.equal(r.score, 20);
});
test("excess portions require reference evidence and verified alignment", () => {
  const portions = [1, 2].map((i) =>
    doc("s" + i, "sale", {
      seller: "Arun Kumar",
      buyer: "Buyer" + i,
      interest: "Partial",
      area: "1.5 acres",
      date: "2022-03-01",
      sro: "Annur",
      number: i + "/2022",
    }),
  );
  assert.equal(assess(portions).score, null);
  assert.equal(assess([p, ...portions]).score, 10);
  assert.equal(
    assess([p, ...portions.map((d) => ({ ...d, hash: "duplicate" }))]).score,
    null,
  );
});
test("weak matches require review, unrelated villages stay separate", () => {
  const candidate = doc("b", "sale", { taluk: "", area: "3 acres" });
  const r = assess([p, candidate]);
  assert.equal(r.score, null);
  assert.equal(
    assess(
      [p, candidate],
      [{ subject: "parcel-" + r.pairs[0].id, decision: "MATCHED" }],
      r,
    ).score,
    8,
  );
  assert.equal(registration(doc("d", "sale", { number: "1/2020" })), "");
});
test("unavailable denominator and coverage classification boundaries", () => {
  const keys = assess([]).factors.map((f) => f.id);
  const claim = (i) => ({
    factor: keys[i],
    incident: String(i),
    points: 0,
    decision: "PENDING",
  });
  assert.equal(
    summarize([claim(0), claim(1)]).classification,
    "INSUFFICIENT_EVIDENCE",
  );
  const r = summarize([claim(0), claim(1), claim(4)]);
  assert(r.preliminary);
  assert.equal(r.coverage, 55);
  assert.equal(
    summarize([claim(0), claim(1), claim(2), claim(3)]).preliminary,
    false,
  );
  assert.equal(summarize([claim(0)], keys.slice(1)).coverage, 100);
});
test("bounds, reproducibility, fractional thresholds, reliable geometry only", () => {
  assert.deepEqual([20, 20.01, 40.1, 60.2, 80.1].map(band), [
    "LOW",
    "MODERATE",
    "HIGH",
    "VERY_HIGH",
    "CRITICAL",
  ]);
  assert.equal(boundaryScore(8, 10, 12, false, true), null);
  assert.equal(boundaryScore(8, 10, 12, true, false), null);
  assert.equal(boundaryScore(1, 10, 12, true, true).points, 3);
  for (let i = 1; i <= 100; i++) {
    const d = doc("z", "sale", { area: i + " cents", buyer: "B" + i });
    const r = assess([p, d, a, b]);
    assert(
      r.score >= 0 && r.score <= 100 && r.coverage >= 0 && r.coverage <= 100,
    );
    assert(r.factors.every((f) => f.points === null || f.points <= f.max));
    assert(
      r.pairs.every(
        (p) => p.score === null || (p.score >= 0 && p.score <= 100),
      ),
    );
    assert.equal(r.score, assess([b, a, d, p]).score);
  }
});
