import { z } from "zod";
import { metres, survey } from "./land-area.ts";
const text = z.string().trim().max(120);
export const kinds = [
  "EC",
  "Patta",
  "Chitta",
  "A-Register",
  "ILR",
  "FMB",
  "TSLR",
  "deed",
] as const;
export const roles = [
  "holder",
  "joint",
  "child",
  "spouse",
  "grandchild",
  "heir",
  "purchaser",
  "agent",
  "other",
] as const;
export const questions: Record<(typeof roles)[number], string[]> = {
  holder: ["recordName", "matches", "correction"],
  joint: ["recordName", "matches", "others", "correction"],
  child: ["relative", "kin", "deceased", "others"],
  spouse: ["relative", "deceased", "others"],
  grandchild: ["relative", "kin", "deceased", "others"],
  heir: ["relative", "kin", "death", "others"],
  purchaser: ["seller", "year", "deedNo"],
  agent: ["represented", "kin", "authorization"],
  other: ["explanation"],
};
export const ecFields = [
  "docNo",
  "year",
  "registrationDate",
  "executionDate",
  "type",
  "executant",
  "claimant",
  "reference",
  "description",
  "extent",
  "unit",
  "consideration",
  "office",
  "page",
] as const;
export const txSchema = z.object(
  Object.fromEntries(
    ecFields.map((k) => [k, k === "description" ? z.string().max(600) : text]),
  ) as Record<(typeof ecFields)[number], z.ZodString>,
);
export type Tx = z.infer<typeof txSchema>;
export const blankTx = () =>
  Object.fromEntries(ecFields.map((k) => [k, ""])) as Tx;
const filters = z.object({
  district: text,
  taluk: text,
  village: text,
  number: text,
  sub: text,
  unknown: z.boolean(),
  noSub: z.boolean(),
  patta: text,
  nickname: text,
  interest: text,
  manual: z.boolean(),
});
export const disputeKeys = [
  "location",
  "survey",
  "holderName",
  "area",
  "classification",
  "EC",
  "role",
  "evidence",
  "status",
] as const;
export const dataSchema = filters.extend({
  holderName: text,
  classification: text,
  area: text,
  unit: text,
  regDistrict: text,
  office: text,
  start: text,
  end: text,
  transactions: z.array(txSchema).max(60),
  role: z.union([z.literal(""), z.enum(roles)]),
  answers: z.record(z.string().max(32), z.string().trim().max(300)),
  verdict: z.enum(["", "correct", "incorrect", "unsure"]),
  affected: z.array(z.enum(disputeKeys)).max(10),
  note: z.string().trim().max(1000),
  assisted: z.boolean(),
});
export type Land = z.infer<typeof dataSchema>;
export const blank = (): Land => ({
  district: "",
  taluk: "",
  village: "",
  number: "",
  sub: "",
  unknown: false,
  noSub: false,
  patta: "",
  nickname: "",
  interest: "",
  manual: false,
  holderName: "",
  classification: "",
  area: "",
  unit: "",
  regDistrict: "",
  office: "",
  start: "",
  end: "",
  transactions: [],
  role: "",
  answers: {},
  verdict: "",
  affected: [],
  note: "",
  assisted: false,
});
export type Source = {
  source: string;
  original?: string;
  document?: string;
  page?: string;
  holderName?: string;
  area?: string;
  unit?: string;
  reference?: string;
  classification?: string;
  patta?: string;
  transactions?: Tx[];
  flag?: string;
};
export type Evidence = {
  id: string;
  kind: string;
  mime: string;
  created: number;
  records: Source[];
};
export type Property = {
  id: string;
  ref: string;
  updated: number;
  version: number;
  step: number;
  state: "draft" | "saved" | "archived";
  service: string | null;
  data: Land;
  docs: Evidence[];
  demo: Source[];
  links: number;
};
export const reference = (d: Land) => survey(d.number, d.sub).combined;
export const identity = (d: Land) =>
  [d.district, d.taluk, d.village, reference(d), d.interest]
    .map((x) => x.trim().toLowerCase().replace(/\s+/g, " "))
    .join("|");
export const locationText = (d: Land) =>
  [d.village, d.taluk, d.district].filter(Boolean).join(", ");
export const sources = (p: Property) => [
  ...p.demo,
  ...p.docs.flatMap((doc, i) =>
    doc.records.map((row) => ({ ...row, document: String(i + 1) })),
  ),
];
export function measurement(p: Property) {
  return p.data.area ? p.data : sources(p).find((r) => r.area && r.unit);
}
export function validate(d: Land, step: number) {
  const parsed = survey(d.number, d.sub);
  d.number = parsed.number;
  d.sub = parsed.sub;
  if ((d.unknown && d.number) || (d.noSub && d.sub)) throw Error("survey");
  if (
    step > 1 &&
    !d.unknown &&
    (!d.district || !d.taluk || !d.village || !d.number || (!d.sub && !d.noSub))
  )
    throw Error("required");
  if (d.area || d.unit) metres(d.area, d.unit);
  if (d.start && d.end && d.start > d.end) throw Error("dates");
  for (const row of d.transactions) {
    if (row.extent || row.unit) metres(row.extent, row.unit);
    if (row.year && !/^\d{4}$/.test(row.year)) throw Error("dates");
  }
  if (step > 3 && !d.role) throw Error("role");
  if (step > 4 && !d.verdict) throw Error("verdict");
  if (d.verdict === "correct") {
    d.affected = [];
    d.note = "";
  }
  const fields = d.role ? questions[d.role] : [];
  d.answers = Object.fromEntries(
    Object.entries(d.answers).filter(([key]) => fields.includes(key)),
  );
  return d;
}
