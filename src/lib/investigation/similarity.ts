import type { File7 } from "./catalog.ts";
import { cents } from "../intelligence.ts";
import { survey } from "../land-area.ts";
export const clean = (s = "") =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[.,:’'()\s_-]/gu, "");
export function field(d: File7, k: string) {
  const rows = d.facts.filter((r) => r.key === k);
  return rows.length === 1 && rows[0].confidence !== "LOW"
    ? rows[0].value.trim()
    : "";
}
export type Parcel = {
  state?: string;
  district?: string;
  taluk?: string;
  village?: string;
  survey?: string;
  sub?: string;
  previousSurvey?: string;
  schedule?: string;
};
export const parcel = (d: File7): Parcel =>
  Object.fromEntries(
    [
      "state",
      "district",
      "taluk",
      "village",
      "survey",
      "sub",
      "previousSurvey",
      "schedule",
    ].map((k) => [k, field(d, k)]),
  );
export function normalizeSurvey(raw = "", part = "") {
  try {
    return survey(
      raw
        .normalize("NFKC")
        .replace(
          /^\s*(?:survey\s*(?:number|no)?|s\.?no|புல\s*எண்|சர்வே\s*எண்)\s*[.:\-]?\s*/i,
          "",
        )
        .replace(/[\s-]/g, ""),
      part.replace(/[\s-]/g, ""),
    ).combined;
  } catch {
    return "";
  }
}
export function matchParcel(a: Parcel, b: Parcel) {
  const x = normalizeSurvey(a.survey, a.sub),
    y = normalizeSurvey(b.survey, b.sub);
  for (const k of [
    "state",
    "district",
    "taluk",
    "village",
    "schedule",
  ] as const)
    if (clean(a[k]) && clean(b[k]) && clean(a[k]) !== clean(b[k]))
      return "DIFFERENT_PROPERTY";
  if (!x || !y || !clean(a.village) || !clean(b.village))
    return "INSUFFICIENT_INFORMATION";
  if (x !== y) {
    if (
      normalizeSurvey(a.previousSurvey) === y ||
      normalizeSurvey(b.previousSurvey) === x
    )
      return "HISTORICAL_REFERENCE_MATCH";
    return x.split("/")[0] === y.split("/")[0]
      ? "RELATED_SUBDIVISION"
      : "DIFFERENT_PROPERTY";
  }
  return x.includes("/") &&
    ["district", "taluk"].every(
      (k) => clean(a[k as keyof Parcel]) && clean(b[k as keyof Parcel]),
    ) &&
    !!a.schedule === !!b.schedule
    ? "EXACT_PARCEL_MATCH"
    : "POSSIBLE_PARCEL_MATCH";
}
export const amount = (d: File7) => {
  const n = cents(field(d, "area"));
  return n && Number.isFinite(n) && n > 0 ? n : null;
};
export const person = (d: File7) =>
  field(d, "buyer") || field(d, "claimant") || field(d, "holder");
export const seller = (d: File7) => field(d, "seller") || field(d, "executant");
export const kind = (d: File7) => clean(field(d, "transaction") || d.kind);
export function registration(d: File7) {
  const raw = field(d, "number"),
    parts = raw.match(/^(.+?)\s*[/\-]\s*((?:19|20)\d{2})$/);
  const year =
    field(d, "year") ||
    parts?.[2] ||
    field(d, "registered").match(/\b(?:19|20)\d{2}\b/)?.[0];
  const office = clean(field(d, "sro")),
    n = clean(parts?.[1] || raw);
  if (
    !office ||
    !n ||
    !year ||
    !/^\d{4}$/.test(year) ||
    (parts && parts[2] !== year) ||
    !kind(d) ||
    kind(d) === "unknown"
  )
    return "";
  return [office, year, n, kind(d)].join("|");
}
export function textScore(a: string, b: string) {
  function grams(s: string) {
    const v = s
      .normalize("NFC")
      .toLowerCase()
      .replace(/\s+/gu, " ")
      .trim()
      .slice(0, 16000);
    return new Set(
      Array.from({ length: v.length }, (_, i) => v.slice(i, i + 3)),
    );
  }
  const x = grams(a),
    y = grams(b);
  if (!x.size || !y.size) return null;
  let common = 0;
  for (const g of x) if (y.has(g)) common++;
  return (200 * common) / (x.size + y.size);
}
export type Print = { pixels: string; phash: string; regions: number[] };
export function visualScore(x?: Print, y?: Print) {
  if (!x || !y) return null;
  if (x.pixels === y.pixels) return 100;
  if (!x.phash || !y.phash || x.phash.length !== y.phash.length) return null;
  return (
    (100 * x.phash.split("").filter((b, i) => y.phash[i] === b).length) /
    x.phash.length
  );
}
export const weights = [25, 25, 25, 15, 10];
export function compare(a: File7, b: File7) {
  const match = matchParcel(parcel(a), parcel(b)),
    exact = !!a.hash && a.hash === b.hash,
    reg = registration(a),
    other = registration(b);
  const keys = [...new Set([...a.facts, ...b.facts].map((f) => f.key))];
  const differences = keys.map((key) => {
    const left = field(a, key),
      right = field(b, key);
    const same =
      key === "area"
        ? amount(a) !== null && amount(a) === amount(b)
        : key === "survey"
          ? !!normalizeSurvey(left) &&
            normalizeSurvey(left) === normalizeSurvey(right)
          : clean(left) === clean(right);
    return {
      key,
      state:
        !left || !right
          ? "UNKNOWN"
          : left === right
            ? "MATCH"
            : same
              ? "FORMAT"
              : "DIFFERENT",
    };
  });
  const group = (ks: string[]) => {
    const available = differences.filter(
      (f) => ks.includes(f.key) && f.state !== "UNKNOWN",
    );
    return available.length
      ? (100 * available.filter((f) => f.state !== "DIFFERENT").length) /
          available.length
      : null;
  };
  const x = a.prints || [],
    y = b.prints || [];
  const images = x.map((p, i) => visualScore(p, y[i]));
  const visual =
    x.length && x.length === y.length && images.every((i) => i !== null)
      ? images.reduce<number>((s, v) => s + (v || 0), 0) / x.length
      : null;
  const pixel =
    !!x.length &&
    x.length === y.length &&
    x.every((p, i) => p.pixels === y[i].pixels);
  const signals = [
    visual,
    textScore(a.text8 || "", b.text8 || ""),
    reg && other ? Number(reg === other) * 100 : null,
    group(["district", "village", "survey", "sub", "area", "schedule"]),
    group(["seller", "buyer", "holder", "claimant", "executant"]),
  ];
  const coverage = signals.reduce<number>(
    (s, v, i) => s + (v === null ? 0 : weights[i]),
    0,
  );
  const score = exact
    ? 100
    : signals.filter((s) => s !== null).length < 2
      ? null
      : signals.reduce<number>((s, v, i) => s + (v || 0) * weights[i], 0) /
        coverage;
  const changed = differences
    .filter((f) => f.state === "DIFFERENT")
    .map((f) => f.key);
  const material = changed.some((k) =>
    [
      "buyer",
      "seller",
      "claimant",
      "holder",
      "executant",
      "survey",
      "village",
      "sub",
      "area",
      "schedule",
      "date",
      "interest",
    ].includes(k),
  );
  const relation = exact
    ? "EXACT_DUPLICATE"
    : reg && reg === other && material
      ? "CONFLICTING_COPY"
      : score === null
        ? "UNCERTAIN"
        : !material &&
            (pixel ||
              (score >= 86 &&
                ((visual || 0) >= 82 || (signals[1] || 0) > 90))) &&
            (!reg || !other || reg === other)
          ? "LIKELY_RESCAN"
          : match === "EXACT_PARCEL_MATCH" || (reg && reg === other)
            ? "RELATED_DOCUMENT"
            : (visual || 0) > 85 || (signals[1] || 0) > 75
              ? "SIMILAR_TEMPLATE"
              : "DISTINCT_DOCUMENT";
  const regions =
    visual !== null && visual >= 80
      ? x.flatMap((p, i) =>
          p.regions.flatMap((v, j) =>
            Math.abs(v - y[i].regions[j]) >= 15
              ? [{ page: i + 1, cell: j + 1 }]
              : [],
          ),
        )
      : [];
  return {
    a: a.id,
    b: b.id,
    relation,
    match,
    signals,
    score,
    coverage,
    pixel,
    differences,
    regions,
  };
}
