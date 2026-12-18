import { convert, type Unit } from "./land-area.ts";
export type Box = number[];
export type Line = { text: string; box?: Box; score?: number };
export type Reading = {
  key: string;
  value: string;
  normalized: string;
  quote: string;
  line: number;
  box: Box | null;
  method: string;
  confidence: string;
  alternatives: string[];
  reviewed?: string;
};
type Raw = {
  raw: string;
  normalized: string;
  words: Line[];
  lines: Line[];
  engine: string;
  language: string;
  score: number;
};
export type Analysis = {
  page: number;
  kind: string;
  heading: string | null;
  headingMethod?: string;
  original: Raw;
  second: Raw | null;
  fields: Reading[];
  quality: {
    grade: string;
    issues: string[];
    brightness: number;
    contrast: number;
    sharpness: number;
    illumination: number;
    angle: number;
    noise: number;
  };
  methods: string[];
  device: string;
  geometry: boolean;
  ms: number;
  dimensions: number[];
  output: number[] | null;
};
export type Note = {
  id: string;
  status: string;
  field: string;
  page: number;
  reason: string;
  value: string;
  original: string;
  at: number;
  job: string;
};
export type Record5 = {
  id: string;
  name: string;
  kind: string;
  total: number;
  job: string;
  state: string;
  pages: Analysis[];
  notes: Note[];
  log: { state: string; page: number }[];
};
export type Citation = {
  doc: string;
  page: number;
  quote: string;
  box?: Box | null;
  method: string;
  name: string;
};
export type Chat = {
  question: string;
  answer: string;
  refs: Citation[];
  mode: string;
};
export const types: Record<string, string> = {
  unknown: "Unknown|தெரியவில்லை",
  Patta: "Patta|பட்டா",
  Chitta: "Chitta|சிட்டா",
  Adangal: "Adangal|அடங்கல்",
  "A-Register": "A-Register|அ பதிவேடு",
  EC: "Encumbrance Certificate|வில்லங்கச் சான்று",
  sale: "Sale deed|விற்பனைப் பத்திரம்",
  partition: "Partition deed|பாகப்பிரிவுப் பத்திரம்",
  settlement: "Settlement deed|செட்டில்மென்ட் பத்திரம்",
  FMB: "FMB sketch|புலப்படம்",
  ILR: "Integrated Land Record|ஒருங்கிணைந்த நிலப் பதிவு",
  death: "Death certificate|இறப்புச் சான்று",
  heir: "Legal heir certificate|வாரிசுச் சான்று",
  tax: "Tax receipt|வரி ரசீது",
  response: "Authority response|அதிகாரிகளின் பதில்",
  other: "Other|பிற",
};
export const fieldNames: Record<string, string> = {
  schedule: "Property schedule|சொத்து அட்டவணை",
  state: "State|மாநிலம்",
  survey: "Survey number|புல எண்",
  sub: "Subdivision|உட்பிரிவு",
  previousSurvey: "Previous survey|பழைய புல எண்",
  patta: "Patta number|பட்டா எண்",
  land: "Classification|வகை",
  wet: "Land use|நில வகை",
  area: "Extent|பரப்பளவு",
  unit: "Units|அலகு",
  boundary: "Boundary|எல்லை",
  measurement: "Measurement|அளவு",
  description: "Description|விவரம்",
  district: "District|மாவட்டம்",
  taluk: "Taluk|வட்டம்",
  village: "Village|கிராமம்",
  office: "Office|அலுவலகம்",
  sro: "Sub-registrar|சார் பதிவாளர்",
  regDistrict: "Registration district|பதிவு மாவட்டம்",
  interest: "Share|பங்கு",
  holder: "Recorded name|பதிவான பெயர்",
  seller: "Seller|விற்பவர்",
  buyer: "Buyer|வாங்குபவர்",
  executant: "Executant|எழுதிக் கொடுத்தவர்",
  claimant: "Claimant|எழுதி வாங்கியவர்",
  parent: "Parent|பெற்றோர்",
  spouse: "Spouse|துணைவர்",
  relation: "Relationship|உறவு",
  deceased: "Deceased|இறந்தவர்",
  family: "Family|குடும்பம்",
  deathDate: "Date of death|இறப்பு நாள்",
  date: "Date|தேதி",
  execution: "Execution date|எழுதிய தேதி",
  registered: "Registration date|பதிவு தேதி",
  year: "Year|ஆண்டு",
  number: "Reference|ஆவண எண்",
  prior: "Previous record|முந்தைய ஆவணம்",
  transaction: "Transaction|பரிவர்த்தனை",
};
export const word = (s: string, ta: boolean) =>
  s?.split("|")[ta ? 1 : 0] || s?.split("|")[0] || "";
export const names =
  "holder seller buyer claimant executant deceased family spouse parent".split(
    " ",
  );
export function cents(s: string) {
  const m = s.trim().match(/^(\d+(?:\.\d+)?)\s*(.+)$/u);
  const units: Record<string, Unit> = {
    acre: "acres",
    acres: "acres",
    ஏக்கர்: "acres",
    cents: "cents",
    cent: "cents",
    சென்ட்: "cents",
    hectares: "hectares",
    ares: "ares",
    "m²": "m2",
    "sq ft": "ft2",
    "square feet": "ft2",
  };
  if (!m) return null;
  const u = units[m[2].toLowerCase()];
  try {
    return u ? Number(convert(m[1], u, "cents").toFixed(5)) : null;
  } catch {
    return null;
  }
}
export function rows(d: Record5) {
  return d.pages.flatMap((p) =>
    p.fields.map((f, i) => {
      const review = d.notes.find(
        (n) =>
          n.status === "accepted" &&
          n.field === String(i) &&
          n.page === p.page &&
          n.job === d.job &&
          n.original === f.value,
      );
      return {
        ...f,
        i,
        page: p.page,
        reviewed: review?.value,
        display: review?.value || f.normalized,
        ref: {
          doc: d.id,
          name: d.name,
          page: p.page,
          method: f.method,
          quote: f.quote,
          box: f.box,
        },
      };
    }),
  );
}
export function difference(a: Record5, b: Record5) {
  function unique(d: Record5, k: string) {
    const v = rows(d).filter((r) => r.key === k);
    return v.length === 1 &&
      (!v[0].alternatives.length || v[0].reviewed) &&
      (v[0].reviewed || v[0].confidence !== "LOW")
      ? v[0].display.trim().toLowerCase()
      : "";
  }
  const survey = unique(a, "survey");
  if (!survey || !/^\d+(?:\/\d+[a-z]?)?$/i.test(survey)) return null;
  if (
    !survey.includes("/") &&
    (!unique(a, "sub") || unique(a, "sub") !== unique(b, "sub"))
  )
    return null;
  for (const key of ["survey", "district", "village", "date", "interest"])
    if (!unique(a, key) || unique(a, key) !== unique(b, key)) return null;
  if (!["full", "entire", "whole", "முழு"].includes(unique(a, "interest")))
    return null;
  for (const key of ["sub", "taluk", "registered", "execution", "year"])
    if (
      unique(a, key) !== unique(b, key) ||
      [a, b].some((d) => rows(d).some((r) => r.key === key) && !unique(d, key))
    )
      return null;
  if (
    [a, b].some((d) =>
      d.pages.some((p) =>
        /partial|portion|undivided|பகுதி/i.test(p.original.raw),
      ),
    )
  )
    return null;
  const x = cents(unique(a, "area")),
    y = cents(unique(b, "area"));
  return x === null || y === null ? null : Number(Math.abs(x - y).toFixed(5));
}
export function ask(docs: Record5[], question: string, ta: boolean): Chat {
  const t = (e: string, a: string) => (ta ? a : e);
  const refs: Citation[] = [],
    parts: string[] = [];
  const intent = /cent|சென்ட|செண்ட/i.test(question)
    ? "convert"
    : /compare|difference|வேறுபா|ஒப்பிட/i.test(question)
      ? "compare"
      : /name|பெயர்|யார்|யாரு/i.test(question)
        ? "names"
        : /survey|புல எண்|சர்வே/i.test(question)
          ? "survey"
          : /area|extent|how much|பரப்ப/i.test(question)
            ? "area"
            : /date|தேதி/i.test(question)
              ? "dates"
              : /unclear|unreadable|தெளிவ|படிக்க/i.test(question)
                ? "unclear"
                : /support|provide|next step|அடுத்து|ஆதார/i.test(question)
                  ? "help"
                  : /mean|summary|explain|what is this|என்ன உள்ளது|விளக்/i.test(
                        question,
                      )
                    ? "summary"
                    : "unknown";
  for (const d of docs) {
    if (intent === "summary") {
      const page = d.pages.find((p) => p.heading);
      if (page) {
        const accepted = d.notes.find(
          (n) =>
            n.page === page.page &&
            n.job === d.job &&
            n.field === "kind" &&
            n.original === page.kind &&
            n.status === "accepted",
        );
        parts.push(
          t("This appears to be a ", "இது ") +
            word(types[accepted?.value || page.kind], ta) +
            (accepted ? t(" (reviewed)", " (பரிசீலித்தது)") : "") +
            t(".", " போல் தெரிகிறது."),
        );
        refs.push({
          doc: d.id,
          page: page.page,
          quote: page.heading!,
          name: d.name,
          method: page.headingMethod || "original",
        });
      }
    }
    const selected = rows(d).filter(
      (f) =>
        intent === "summary" ||
        intent === "compare" ||
        (intent === "names" && names.includes(f.key)) ||
        (intent === "survey" && ["survey", "sub"].includes(f.key)) ||
        (["area", "convert"].includes(intent) && f.key === "area") ||
        (intent === "dates" &&
          ["registered", "date", "deathDate", "year", "execution"].includes(
            f.key,
          )) ||
        (intent === "unclear" && f.confidence !== "HIGH"),
    );
    for (const f of selected.slice(0, 14)) {
      const n = intent === "convert" ? cents(f.display) : null;
      if (intent === "convert" && n === null) continue;
      parts.push(
        (docs.length > 1 ? d.name + " · " : "") +
          word(fieldNames[f.key], ta) +
          " — " +
          f.display +
          (n === null ? "" : " ≈ " + n + t(" cents", " சென்ட்")) +
          (f.reviewed
            ? t(" (reviewed)", " (பரிசீலித்தது)")
            : f.confidence !== "HIGH"
              ? t(" (check reading)", " (சரிபார்க்கவும்)")
              : ""),
      );
      refs.push(f.ref);
    }
  }
  if (intent === "compare" && docs.length === 2) {
    const diff = difference(docs[0], docs[1]);
    if (diff !== null)
      parts.push(
        t("Extent difference in cents", "சென்ட் வேறுபாடு") + " · " + diff,
      );
    else
      parts.push(
        t(
          "Check parcel, dates and shares before comparing areas.",
          "பரப்பளவை ஒப்பிடும் முன் புலம், தேதி, பங்கைச் சரிபார்க்கவும்.",
        ),
      );
  }
  if (intent === "help")
    parts.push(
      t(
        "Check your service checklist. Add a clearer copy showing the heading, survey reference and extent if available.",
        "சேவைப் பட்டியலைப் பார்க்கவும். தலைப்பு, புல எண், பரப்பளவு உள்ள தெளிவான நகல் இருந்தால் சேர்க்கவும்.",
      ),
    );
  return {
    question,
    mode: "local",
    refs,
    answer:
      parts.join("\n") ||
      t(
        "I couldn't find that information in the selected documents. Please upload a relevant record or a clearer copy.",
        "தேர்ந்தெடுத்த ஆவணங்களில் தகவல் கிடைக்கவில்லை. தொடர்புடைய ஆவணம் அல்லது தெளிவான நகலைச் சேர்க்கவும்.",
      ),
  };
}
