import { z } from "zod";
import { flows, labels } from "../requests.ts";
import type { Memory, Finding } from "./catalog.ts";

const serviceCode = (m: Memory) =>
  Object.hasOwn(flows, m.service) ? m.service : "other";
export function planningInput(m: Memory) {
  return {
    service: serviceCode(m),
    types: m.files.map((d) =>
      Object.hasOwn(labels, d.kind) ? d.kind : "other",
    ),
    unclear: m.files.filter((d) => d.grade === "low").length,
    responseCount: m.responses.length,
  };
}

// The provider can select an emphasis and a sequence. All displayed claims come
// from the validated case snapshot, never from generated prose.
const choices = (f: Finding) => [
  "verify",
  ...(f.refs.length > 1 ? ["compare"] : []),
  ...(f.category === "document" ? ["legibility"] : []),
  ...(f.request && !f.held ? ["request"] : []),
  ...(f.category === "survey" ? ["parcel"] : []),
  ...(f.category === "identity" || f.category === "family" ? ["identity"] : []),
];
export function briefInput(m: Memory) {
  return {
    service: serviceCode(m),
    issues: m.findings.slice(0, 40).map((f, index) => ({
      index,
      category: f.category,
      severity: f.level,
      sources: f.refs.length,
      uncertain: f.refs.filter((r) => r.confidence === "LOW" || !r.value)
        .length,
      options: choices(f),
    })),
  };
}
const selection = z.strictObject({
  highlights: z
    .array(
      z.strictObject({
        index: z.number().int().min(0).max(39),
        focus: z.enum([
          "verify",
          "compare",
          "legibility",
          "request",
          "parcel",
          "identity",
        ]),
      }),
    )
    .min(1)
    .max(4),
});
const messages = {
  verify:
    "Check the cited source before relying on this reading. / அசல் பதிவைச் சரிபார்க்கவும்.",
  compare:
    "Read the cited entries together and check their dates and scope. / பதிவுகளின் தேதி மற்றும் வரம்பை ஒப்பிடவும்.",
  legibility:
    "Check the original page for unclear readings. / தெளிவற்ற வாசிப்புக்கு அசல் பக்கத்தைப் பார்க்கவும்.",
  request:
    "Consider the proposed evidence request after officer review. / அலுவலர் ஆய்வுக்குப் பிறகு ஆதாரக் கோரிக்கையைப் பரிசீலிக்கவும்.",
  parcel:
    "Verify the parcel and subdivision history before comparing extents. / அளவை ஒப்பிடும் முன் உட்பிரிவு வரலாற்றைச் சரிபார்க்கவும்.",
  identity:
    "Check identity evidence before treating names as the same person. / பெயர்களை இணைக்கும் முன் அடையாளத்தைச் சரிபார்க்கவும்.",
};
export function addBrief(m: Memory, response: unknown) {
  const { highlights } = selection.parse(response);
  const seen = new Set<number>();
  const rows = highlights.map(({ index, focus }) => {
    const f = m.findings[index];
    if (!f || seen.has(index) || !choices(f).includes(focus) || !f.refs.length)
      throw Error("unsupported");
    seen.add(index);
    const sources = f.refs.map((r) =>
      r.doc
        ? m.files.find((d) => d.id === r.doc)?.name + " p." + r.page
        : "Application",
    );
    return [
      f.title.replace("|", " / "),
      f.why.replace("|", " / "),
      messages[focus],
      (focus === "request" ? f.reason || f.next : f.next).replace("|", " / "),
      [...new Set(sources)].join(", "),
    ].join("\n");
  });
  const lines = m.draft.split("\n");
  lines.splice(
    3,
    0,
    "",
    "Model-selected review priorities / மாதிரி தேர்ந்தெடுத்த ஆய்வு முன்னுரிமைகள்",
    rows.join("\n\n"),
  );
  const draft = lines.join("\n");
  if (draft.length > 100000) throw Error("length");
  return draft;
}
