import { z } from "zod";
import type { Person } from "./kin9.ts";
import type { Place } from "./requests.ts";
const text = z.string().trim().max(1600),
  needed = text.min(1);
export const point = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
]);
export const ring = z.array(point).min(4).max(200);
export type Point = z.infer<typeof point>;
export type Ring = Point[];
export const boundary = z.object({
  shape: ring.nullable(),
  source: z.enum([
    "IMPORTED_GEOMETRY",
    "CITIZEN_DRAWN",
    "GPS_OBSERVATION",
    "DEMONSTRATION_GEOMETRY",
  ]),
  notes: text,
  accuracy: z.number().nonnegative().optional(),
});
export type Boundary = Omit<z.infer<typeof boundary>, "source"> & {
  source: string;
};
export const plan = z.object({
  name: needed,
  mode: z.enum(["Equal", "Percent", "Area", "Fraction", "Manual"]),
  people: z
    .array(z.object({ id: needed, value: text }))
    .min(1)
    .max(24),
  area: z.number().positive().max(1e10),
  reserve: z.number().nonnegative(),
  angle: z.number().min(0).max(180),
  road: z.number().int().min(-1),
  constraints: text,
  geometry: z.number().int(),
});
export type Plan = z.infer<typeof plan>;
export type Piece = {
  name: string;
  area: number;
  shape?: Ring;
  perimeter?: number;
  access?: boolean;
};
export type Result = {
  pieces: Piece[];
  total: number;
  remainder: number;
  reserve: number;
  notes: string[];
  angle: number;
};
export const visit = z.object({
  state: z.enum([
    "REQUESTED",
    "ASSIGNED",
    "SCHEDULED",
    "IN_PROGRESS",
    "EVIDENCE_SUBMITTED",
    "REVIEW_REQUIRED",
    "COMPLETED",
    "REINSPECTION_REQUIRED",
  ]),
  inspector: text,
  date: z.union([z.literal(""), z.iso.date()]),
  purpose: needed,
  measured: z.number().positive().optional(),
  method: text,
  edges: text,
  neighbours: text,
  observation: text,
  discrepancy: text,
  points: z
    .array(z.object({ point, accuracy: z.number().nonnegative() }))
    .max(200),
  shape: ring.nullable(),
});
export type Visit = z.infer<typeof visit>;
export const response = z.object({
  choice: z.enum(["Confirm", "Correction", "Agree", "Object", "Comment"]),
  comment: needed,
});
export type Body = {
  area?: number;
  person?: string;
  relation?: string;
  comment?: string;
  choice?: string;
  share?: string;
  proposal?: Result;
  scenario?: number;
  plan?: Plan;
  boundary?: Boundary;
  visit?: Visit;
  file?: string;
  hash?: string;
  version?: number;
  geometry?: number;
  note?: string;
  ref?: string;
};
export type Row = {
  seq: number;
  at: number;
  kind: string;
  actor: string;
  data: Body;
};
export type Shared = {
  document?: { id: string; name: string };
  id: string;
  expires: number;
  status: string;
  person: string;
  relation: string;
  property: string;
  proposal?: Result;
  scenario?: number;
  history: Row[];
};
export type View = {
  inspectorAccess: boolean;
  aid: string;
  property: string;
  place?: Place;
  people: Person[];
  events: Row[];
  invites: Shared[];
  officers: string[];
  role: "owner" | "reviewer" | "field" | "read";
  docs: { id: string; name: string }[];
  suggestions: Person[];
  measurements: { source: string; value: string; m2?: number }[];
  visit?: Visit;
  geometry: number;
  version: number;
  status: string;
  revision: string;
  reports: { id: string; version: number; at: number }[];
  blockers: string[];
  draft: string;
};
