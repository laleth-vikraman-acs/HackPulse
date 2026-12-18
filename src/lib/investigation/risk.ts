import { createHash } from "node:crypto";
import type { File7, Action7 } from "./catalog.ts";
import {
  matchParcel,
  parcel,
  amount,
  clean,
  compare,
  field,
  kind,
  person,
  registration,
  seller,
} from "./similarity.ts";
export const config = {
  version: "TN-prototype-1",
  weights: {
    OWNERSHIP_CONFLICT: 25,
    REGISTRATION_CONFLICT: 20,
    TRANSACTION_CONFLICT: 20,
    BOUNDARY_CONFLICT: 15,
    EXTENT_CONFLICT: 10,
    ALTERATION_INDICATORS: 10,
  },
  thresholds: [20, 40, 60, 80],
  coverage: [50, 80],
  extent: [1, 5, 10, 20],
  boundary: [1, 10, 30, 60],
  levels: {
    ownership: [0, 2, 5, 12, 25],
    registration: [0, 5, 10, 15, 20],
    transaction: [0, 5, 10, 15, 20],
    extent: [0, 2, 5, 8, 10],
    boundary: [0, 3, 7, 11, 15],
    alteration: [0, 3, 6, 10],
  },
};
export type Factor = keyof typeof config.weights;
const keys = Object.keys(config.weights) as Factor[];
const [owner, reg, tx, bound, extent, alter] = keys;
const digest = (v: unknown) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex").slice(0, 24);
export const band = (n: number) =>
  ["LOW", "MODERATE", "HIGH", "VERY_HIGH", "CRITICAL"][
    config.thresholds.filter((t) => n > t).length
  ];
export function boundaryScore(
  intersection: number,
  a: number,
  b: number,
  trusted: boolean,
  incompatible: boolean,
) {
  if (
    !trusted ||
    !incompatible ||
    ![intersection, a, b].every(Number.isFinite) ||
    Math.min(a, b) <= 0 ||
    intersection < 0 ||
    intersection > Math.min(a, b)
  )
    return null;
  const pct = (intersection / Math.min(a, b)) * 100;
  return {
    pct,
    points:
      config.levels.boundary[config.boundary.filter((t) => pct > t).length],
  };
}
export function areaScore(a: number, b: number) {
  if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0)
    return null;
  const delta = Math.abs(a - b),
    pct = (delta / Math.max(a, b)) * 100;
  return {
    delta,
    pct,
    points:
      config.levels.extent[config.extent.filter((t) => pct > t + 1e-10).length],
  };
}
const full = (d: File7) =>
  !d.partial &&
  /^(full|entire|whole|exclusive|முழு)$/.test(clean(field(d, "interest")));
const sale = (d: File7) => /^(sale|saledeed|விற்பனை|கிரையம்)$/.test(kind(d));
const date = (d: File7) =>
  field(d, "registered") || field(d, "date") || field(d, "year");
function order(v: string) {
  const s = v.replace(/^(\d\d)[./-](\d\d)[./-](\d{4})$/, "$3-$2-$1");
  return /^\d{4}(-\d\d-\d\d)?$/.test(s) && Number.isFinite(Date.parse(s))
    ? s
    : "";
}
const period = (d: File7) => order(date(d));
const comparable = (d: File7) =>
  sale(d) ||
  ["patta", "chitta", "adangal", "settlement", "partition"].includes(kind(d));
const nameLevel = (x: string, y: string) => {
  const a = clean(x),
    b = clean(y);
  if (a === b) return 0;
  if (a.slice(1) === b.slice(1) || a.endsWith(b) || b.endsWith(a)) return 2;
  if (
    a.length > 4 &&
    Math.abs(a.length - b.length) <= 1 &&
    [...a].filter((v, i) => v !== b[i]).length <= 1
  )
    return 1;
  return 3;
};
type Claim = {
  factor: Factor;
  points: number;
  reason: string;
  priority: boolean;
  incident: string;
  docs: string[];
  id: string;
  decision: string;
  suppressed: string;
};
type Pair = ReturnType<typeof compare> & {
  id: string;
  decision: string;
  parcelDecision: string;
};
type Cached = { key: string; claims: Claim[] };
export type Assessment = {
  pairs: Pair[];
  cache: Cached[];
  claims: Claim[];
  tools: string[];
  at: number;
  version: string;
  reused: number;
  changes: string[];
  factors: ReturnType<typeof summarize>["factors"];
  score: number | null;
  max: number;
  coverage: number | null;
  classification: string;
  priority: string[];
  preliminary: boolean;
};
export function summarize(claims: Claim[], excluded: Factor[] = []) {
  const winners = new Map<string, Claim>();
  for (const c of claims) {
    c.suppressed = "";
    if (["DISMISSED", "RESOLVED"].includes(c.decision)) {
      c.suppressed = "REVIEW";
      continue;
    }
    const previous = winners.get(c.incident);
    if (!previous || previous.points < c.points) winners.set(c.incident, c);
  }
  for (const c of claims)
    if (!c.suppressed && c.points && winners.get(c.incident) !== c)
      c.suppressed = "OVERLAP";
  const factors = keys.map((id) => {
    const items = claims.filter((c) => c.factor === id);
    const support = items.filter((c) => c.suppressed !== "REVIEW");
    const max = config.weights[id],
      applicable = !excluded.includes(id);
    const assessed = applicable && support.length > 0;
    const points = assessed
      ? Math.min(
          max,
          support.reduce((n, c) => n + (c.suppressed ? 0 : c.points), 0),
        )
      : null;
    return {
      id,
      max,
      applicable,
      status: !applicable
        ? "NOT_APPLICABLE"
        : assessed
          ? "EVALUATED"
          : id === bound
            ? "UNKNOWN"
            : "INSUFFICIENT_EVIDENCE",
      points,
      severity: points === null ? null : points / max,
      confidence: !assessed
        ? "UNKNOWN"
        : support.every((c) => c.decision === "CONFIRMED")
          ? "REVIEWED"
          : "PROVISIONAL",
      docs: [...new Set(items.flatMap((c) => c.docs))],
      incidents: items.map((c) => c.id),
    };
  });
  const max = factors.reduce((n, f) => n + (f.applicable ? f.max : 0), 0);
  const evaluated = factors.reduce(
    (n, f) => n + (f.points !== null ? f.max : 0),
    0,
  );
  const coverage = max ? (evaluated * 100) / max : null;
  const score = evaluated
    ? factors.reduce((n, f) => n + (f.points ?? 0), 0)
    : null;
  const priority = claims
    .filter(
      (c) =>
        c.suppressed !== "REVIEW" &&
        (c.priority || (c.points >= 10 && c.decision === "CONFIRMED")),
    )
    .map((c) => c.id);
  return {
    factors,
    max,
    coverage,
    score,
    priority,
    classification:
      score === null || coverage === null || coverage < config.coverage[0]
        ? "INSUFFICIENT_EVIDENCE"
        : band(score),
    preliminary: coverage !== null && coverage >= 50 && coverage < 80,
  };
}
export function assess(
  input: File7[],
  actions: Action7[] = [],
  prior?: Assessment,
): Assessment {
  const files = [...input].sort(
    (a, b) => (a.at || 0) - (b.at || 0) || a.id.localeCompare(b.id),
  );
  // The earliest upload represents a binary duplicate group. Later copies never replace reviewed evidence.
  const unique = files.filter(
    (d, i) => !d.hash || files.findIndex((x) => x.hash === d.hash) === i,
  );
  const decisions = new Map<string, string>();
  for (const a of actions)
    if (!decisions.has(a.subject)) decisions.set(a.subject, a.decision);
  const decision = (id: string) => decisions.get(id) || "PENDING";
  const pairs: Pair[] = [],
    cache: Cached[] = [],
    claims: Claim[] = [];
  const tools = new Set([
    "group_related_incidents",
    "calculate_conflict_score",
    "calculate_evidence_coverage",
    "identify_missing_risk_evidence",
    "prepare_review_recommendation",
  ]);
  const levels = config.levels;
  let reused = 0;
  const transfers = unique.filter(
    (d) =>
      sale(d) || /release|reconvey|correct|cancel|ரத்து|திருத்த/.test(kind(d)),
  );
  const transferHash = digest(
    unique
      .filter(
        (d) => transfers.includes(d) || ["Patta", "Chitta"].includes(d.kind),
      )
      .map((d) => [d.id, d.facts, d.partial]),
  );
  const prints = new Map(
    files.map((d) => [
      d.id,
      digest([d.hash, d.facts, d.partial, d.kind, d.prints, d.text8]),
    ]),
  );
  for (let i = 0; i < files.length; i++)
    for (const b of files.slice(i + 1)) {
      const a = files[i],
        docs = [a.id, b.id],
        id = digest([config.version, docs, prints.get(a.id), prints.get(b.id)]);
      const parcelDecision = decision("parcel-" + id),
        review = decision("copy-" + id);
      const pair: Pair = {
        ...(prior?.pairs.find((p) => p.id === id) || compare(a, b)),
        id,
        decision: review,
        parcelDecision,
      };
      pairs.push(pair);
      tools.add("compare_document_fingerprints");
      tools.add("match_property_identity");
      if (pair.signals[0] !== null) tools.add("compare_document_images");
      if (pair.signals[1] !== null) tools.add("compare_ocr_text");
      if (
        !unique.includes(a) ||
        !unique.includes(b) ||
        pair.relation === "EXACT_DUPLICATE"
      )
        continue;
      const key = digest([
        id,
        parcelDecision,
        review,
        sale(a) && sale(b) ? transferHash : "",
      ]);
      const saved = prior?.cache.find((k) => k.key === key);
      if (saved) {
        cache.push(saved);
        claims.push(
          ...saved.claims.map((c) => ({ ...c, decision: decision(c.id) })),
        );
        reused++;
        continue;
      }
      const items: Claim[] = [];
      // A rescan from the same registration and schedule must not create a second incident.
      const incidentKey = digest(
        [a, b]
          .map((d) => [
            registration(d) || clean(field(d, "number")),
            kind(d),
            parcel(d),
            date(d),
            clean(seller(d)),
            clean(person(d)),
            amount(d),
            clean(field(d, "interest")),
          ])
          .sort((x, y) => JSON.stringify(x).localeCompare(JSON.stringify(y))),
      );
      const add = (
        factor: Factor,
        points: number,
        reason: string,
        priority = false,
        incident = incidentKey,
      ) => {
        const claimId = "risk-" + digest([id, factor, points, reason]);
        items.push({
          id: claimId,
          factor,
          points,
          reason,
          priority,
          docs,
          incident,
          decision: decision(claimId),
          suppressed: "",
        });
      };
      const ra = registration(a),
        rb = registration(b),
        sameReg = !!ra && ra === rb;
      const x = amount(a),
        y = amount(b),
        pa = person(a),
        pb = person(b),
        sa = seller(a),
        sb = seller(b);
      const diff = pair.differences
        .filter((d) => d.state === "DIFFERENT")
        .map((d) => d.key);
      const parties = diff.some((k) =>
        [
          "holder",
          "seller",
          "buyer",
          "claimant",
          "executant",
          "village",
          "survey",
          "sub",
          "schedule",
        ].includes(k),
      );
      const aligned =
        (pair.match === "EXACT_PARCEL_MATCH" &&
          parcelDecision !== "REJECTED") ||
        (parcelDecision === "MATCHED" &&
          pair.match === "POSSIBLE_PARCEL_MATCH");
      if (sameReg && review !== "DISMISSED") {
        tools.add("compare_registration_references");
        const level = parties
          ? 4
          : diff.includes("area")
            ? 3
            : diff.some((k) => ["date", "interest", "registered"].includes(k))
              ? 2
              : diff.includes("execution")
                ? 1
                : 0;
        if (level || (pair.signals[3] !== null && pair.signals[4] !== null))
          add(
            reg,
            levels.registration[level],
            level
              ? "Corresponding registration copies differ. Check corrections and original entries.|ஒரே பதிவின் நகல்கள் வேறுபடுகின்றன. திருத்தங்களைச் சரிபார்க்கவும்."
              : "Registration details agree.|பதிவு விவரங்கள் ஒத்துள்ளன.",
            level >= 3,
          );
        if (level && review === "CONFIRMED")
          add(
            alter,
            levels.alteration[level >= 2 ? 2 : 1],
            "Reviewer confirmed a copy difference. Verify with the issuing office.|நகல் வேறுபாட்டை அலுவலர் உறுதி செய்தார். மூலத்தைச் சரிபார்க்கவும்.",
            level >= 2,
          );
        if (!level && pair.pixel)
          add(alter, 0, "Rendered pages agree.|பக்கங்கள் ஒத்துள்ளன.");
      }
      if (aligned && comparable(a) && comparable(b)) {
        tools.add("compare_property_interests");
        const equalPeriod =
          period(a) &&
          period(a) === period(b) &&
          period(a).length === 10 &&
          ["registered", "execution", "year"].every(
            (k) => field(a, k) === field(b, k),
          );
        if (equalPeriod && full(a) && full(b)) {
          if (x && y) {
            tools.add("evaluate_extent_difference");
            const area = areaScore(x, y)!;
            add(
              extent,
              area.points,
              area.delta.toFixed(3) +
                " cents · " +
                area.pct.toFixed(2) +
                "% of larger extent. Check measurements.|" +
                area.delta.toFixed(3) +
                " சென்ட் · " +
                area.pct.toFixed(2) +
                "% வேறுபாடு. அளவைச் சரிபார்க்கவும்.",
            );
          }
          if (pa && pb) {
            let level = nameLevel(pa, pb);
            if (
              level === 3 &&
              ["Patta", "Chitta"].includes(a.kind) &&
              ["Patta", "Chitta"].includes(b.kind) &&
              [a, b].every((d) =>
                d.facts.some(
                  (f) => f.key === "holder" && f.confidence === "REVIEWED",
                ),
              )
            )
              level = 4;
            add(
              owner,
              levels.ownership[level],
              level
                ? "Recorded parties differ. Check identity, initials and joint interests.|பெயர்கள் வேறுபடுகின்றன. அடையாளம் மற்றும் கூட்டு உரிமையைச் சரிபார்க்கவும்."
                : "Recorded names agree.|பெயர்கள் ஒத்துள்ளன.",
              level === 4,
            );
          }
        }
        if (
          sale(a) &&
          sale(b) &&
          sa &&
          sb &&
          pa &&
          pb &&
          period(a) &&
          period(b) &&
          clean(sa) === clean(sb) &&
          x &&
          y &&
          !full(a) &&
          !full(b) &&
          [a, b].every((d) =>
            /^(partial|portion|பகுதி)$/.test(clean(field(d, "interest"))),
          )
        ) {
          const base = unique.filter(
            (d) =>
              ["Patta", "Chitta"].includes(d.kind) &&
              full(d) &&
              clean(person(d)) === clean(sa) &&
              period(d) &&
              period(d) <= period(a) &&
              period(d) <= period(b) &&
              matchParcel(parcel(a), parcel(d)) === "EXACT_PARCEL_MATCH" &&
              amount(d),
          );
          if (
            base.length === 1 &&
            x + y > amount(base[0])! * 1.01 &&
            !sameReg &&
            ra &&
            rb
          ) {
            add(
              tx,
              levels.transaction[2],
              "Transferred portions exceed the recorded starting extent. Check intervening acquisitions.|பகுதிகளின் மொத்தம் முந்தைய பரப்பை மீறுகிறது. கூடுதல் கொள்முதலைச் சரிபார்க்கவும்.",
            );
            items.at(-1)!.docs = [...docs, base[0].id];
          }
        }
        if (
          sale(a) &&
          sale(b) &&
          sa &&
          sb &&
          pa &&
          pb &&
          period(a) &&
          period(b) &&
          full(a) &&
          full(b)
        ) {
          tools.add("analyze_transfer_history");
          tools.add("detect_competing_transactions");
          const [first, last] = period(a) <= period(b) ? [a, b] : [b, a];
          const chain =
            clean(person(first)) === clean(seller(last)) &&
            period(first) < period(last);
          const explained = transfers.some(
            (d) =>
              d !== a &&
              d !== b &&
              period(d) >= period(first) &&
              period(d) <= period(last) &&
              matchParcel(parcel(first), parcel(d)) === "EXACT_PARCEL_MATCH" &&
              ((sale(d) &&
                full(d) &&
                clean(seller(d)) === clean(person(first)) &&
                clean(person(d)) === clean(seller(first))) ||
                (/release|reconvey|correct|cancel|ரத்து|திருத்த/.test(kind(d)) &&
                  !!field(d, "prior") &&
                  clean(field(d, "prior")) === clean(field(first, "number")))),
          );
          if (chain || explained)
            add(
              tx,
              0,
              chain
                ? "Available resale chain connects.|மறுவிற்பனைத் தொடர் ஒத்துள்ளது."
                : "An intervening record may explain this transfer. Verify its effect.|இடைப்பட்ட பதிவின் விளைவைச் சரிபார்க்கவும்.",
            );
          else if (
            clean(sa) === clean(sb) &&
            nameLevel(pa, pb) >= 3 &&
            x &&
            x === y &&
            (!sameReg || review !== "DISMISSED")
          ) {
            const strong =
              !!ra &&
              !!rb &&
              ra !== rb &&
              [a, b].every((d) =>
                d.facts.some(
                  (f) => f.key === "buyer" && f.confidence === "REVIEWED",
                ),
              );
            add(
              tx,
              levels.transaction[strong ? 4 : 3],
              "Potential competing transfer — verification required. Same seller and full extent, different buyers. Check reacquisition, cancellations, schedules and corrections against the EC.|ஒரே விற்பனையாளர், வெவ்வேறு வாங்குபவர்கள். மறுகொள்முதல், ரத்து மற்றும் வில்லங்கச் சான்றைச் சரிபார்க்கவும்.",
              true,
            );
          }
        }
      }
      cache.push({ key, claims: items });
      claims.push(...items);
    }
  for (const d of unique.filter(sale)) {
    const execution = order(field(d, "execution")),
      registered = order(field(d, "registered"));
    if (
      execution.length === 10 &&
      registered.length === 10 &&
      execution > registered
    ) {
      const incident = digest([d.id, execution, registered]),
        id = "risk-" + incident;
      claims.push({
        id,
        incident,
        docs: [d.id],
        factor: tx,
        points: levels.transaction[1],
        priority: false,
        decision: decision(id),
        suppressed: "",
        reason:
          "Execution follows registration. Verify the recorded dates.|பதிவுக்குப் பிந்தைய தேதி. தேதிகளைச் சரிபார்க்கவும்.",
      });
    }
  }
  if (claims.length) tools.add("explain_risk_factors");
  const result = summarize(claims);
  const changes = result.factors
    .filter((f, i) => prior && prior.factors[i]?.points !== f.points)
    .map((f) => f.id);
  return {
    ...result,
    pairs,
    claims,
    cache,
    version: config.version,
    at: Date.now(),
    changes,
    reused,
    tools: [...tools],
  };
}
