import { createHash } from "node:crypto";
import { z } from "zod";
import {
  agents,
  type Agent,
  type Task,
  type File7,
  type Fact,
  type Finding,
  type Memory,
  type Action7,
} from "./catalog.ts";
import { difference, type Record5 } from "../intelligence.ts";
import { labels, flows, type Entry } from "../requests.ts";

export const hash = (x: unknown) =>
  createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0, 24);
export type Context7 = {
  app: Entry;
  answers: {
    category: string;
    at: number;
    doc: string;
    mode: string;
    text: string;
  }[];
  actions: Action7[];
};
export const modelPlan = z.strictObject({
  checks: z
    .array(z.enum(["ownership", "family", "survey", "discrepancy"]))
    .max(4)
    .refine((checks) => new Set(checks).size === checks.length),
  focus: z.enum([
    "references",
    "relationships",
    "parcel",
    "identity",
    "quality",
  ]),
});
export function plan(m: Memory, extra: Agent[] = []) {
  const s = m.service,
    clues = [s, ...m.files.map((d) => d.kind), ...m.claims, ...m.responses]
      .join(" ")
      .toLowerCase();
  const selected = new Set<Agent>(["document", ...extra]);
  if (
    /inheritance|partition|boundary|ownership|settlement|sale|உரிமை|\bec\b/.test(
      clues,
    )
  )
    selected.add("ownership");
  if (/family|inheritance|partition|death|heir|வாரிச|குடும்ப/.test(clues))
    selected.add("family");
  if (
    /boundary|partition|survey|fmb|adangal|நில அளவை|புல எண்/.test(clues) ||
    m.files.filter((d) =>
      d.facts.some((f) => f.key === "area" || f.key === "survey"),
    ).length >= 2
  )
    selected.add("survey");
  if (selected.size > 1 || m.files.length > 1 || /mismatch|பெயர்/.test(clues))
    selected.add("discrepancy");
  const list = (Object.keys(agents) as Agent[]).filter((k) => selected.has(k));
  return [...list, "risk", "evidence", "recommend", "report"] as Agent[];
}
export function task(agent: Agent, files: File7[], prior: Task[]): Task {
  const deps =
    agent === "master"
      ? []
      : agent === "plan"
        ? ["master"]
        : agent === "document"
          ? ["plan"]
          : agent === "discrepancy" || agent === "risk" || agent === "evidence"
            ? prior
                .filter((t) => !["master", "plan"].includes(t.agent))
                .map((t) => t.agent)
            : ["report", "recommend"].includes(agent)
              ? [prior.at(-1)!.agent]
              : ["document"];
  return {
    agent,
    tool: agents[agent][2],
    deps: deps as Agent[],
    state: "QUEUED",
    input: files.map((d) => d.id),
    priority: agent === "document" || agent === "evidence" ? "HIGH" : "NORMAL",
    ms: 0,
    summary: "",
    fingerprint: "",
  };
}
const geo = [
  "survey",
  "sub",
  "village",
  "district",
  "taluk",
  "previousSurvey",
  "area",
  "interest",
  "boundary",
  "measurement",
];
const kin = ["spouse", "parent", "relation", "family", "deceased", "deathDate"];
const transfer = [
  "transaction",
  "seller",
  "buyer",
  "claimant",
  "executant",
  "registered",
  "execution",
  "prior",
];
export function dependencies(agent: Agent, files: File7[]) {
  return files.filter((d) =>
    agent === "family"
      ? ["death", "heir", "partition", "settlement", "family"].includes(
          d.kind,
        ) || d.facts.some((f) => kin.includes(f.key) || f.key === "holder")
      : agent === "survey"
        ? [
            "Patta",
            "Chitta",
            "FMB",
            "Adangal",
            "A-Register",
            "sale",
            "partition",
          ].includes(d.kind) || d.facts.some((f) => geo.includes(f.key))
        : agent === "ownership"
          ? [
              "Patta",
              "Chitta",
              "EC",
              "sale",
              "partition",
              "settlement",
              "deed",
            ].includes(d.kind) || d.facts.some((f) => transfer.includes(f.key))
          : true,
  );
}
const valid = (d: File7, key: string) => {
  const fs = d.facts.filter((f) => f.key === key);
  return fs.length === 1 && fs[0].value && fs[0].confidence !== "LOW"
    ? fs[0]
    : undefined;
};
const eq = (a: string, b: string) =>
  a.trim().normalize().toLowerCase() === b.trim().normalize().toLowerCase();
const ref = (d: File7): Fact => ({
  doc: d.id,
  page: 1,
  key: "kind",
  value: d.kind,
  quote: d.name,
  method: "metadata",
  confidence: "INFORMATION",
});
const record = (d: File7) =>
  ({
    id: d.id,
    name: d.name,
    job: d.job,
    notes: [],
    pages: [
      {
        page: 1,
        original: { raw: d.partial ? "partial" : "" },
        fields: d.facts.map((f) => ({
          ...f,
          normalized: f.value,
          alternatives: [],
        })),
      },
    ],
  }) as unknown as Record5;
const dateKey = (s: string) => {
  const v = s.match(/^(\d{2})[./-](\d{2})[./-](\d{4})$/);
  return v
    ? [v[3], v[2], v[1]].join("-")
    : /^\d{4}(-\d\d-\d\d)?$/.test(s)
      ? s
      : "";
};
const review =
  "Check the original records with a reviewer|அசல் பதிவுகளை அலுவலருடன் சரிபார்க்கவும்";
const surveyNext =
  "Review historical subdivisions and any FMB sketch|பழைய உட்பிரிவு மற்றும் நில அளவை வரைபடத்தை ஆராயவும்";
const familyNext =
  "Check reported relationships against supporting records|உறவு விவரங்களை ஆதாரங்களுடன் சரிபார்க்கவும்";
const clearer =
  "Please share a clearer copy or an alternative supporting record.|தெளிவான நகல் அல்லது மாற்று ஆதாரத்தைப் பகிரவும்.";
const change =
  "The values may refer to different entries or periods.|வெவ்வேறு பதிவுகள் அல்லது காலங்களைக் குறிக்கலாம்.";
export function execute(agent: Agent, m: Memory, c: Context7) {
  const docs = dependencies(agent, m.files);
  const add = (
    category: string,
    title: string,
    why: string,
    refs: Fact[],
    next = review,
    level = "MEDIUM",
    request?: string,
    reason?: string,
  ) => {
    const id = hash([
      category,
      title,
      refs.map((f) => [f.doc, f.page, f.key, f.value, f.quote]),
      request,
    ]);
    if (!m.findings.some((v) => v.id === id))
      m.findings.push({
        id,
        agent,
        category,
        title,
        why,
        refs,
        next,
        level,
        request,
        reason,
      });
  };
  const pairs = (fn: (a: File7, b: File7) => void) => {
    for (let i = 0; i < docs.length; i++)
      for (const b of docs.slice(i + 1)) fn(docs[i], b);
  };
  if (agent === "document") {
    for (const d of docs) {
      const uncertain = d.facts.filter(
        (f) => !f.value || f.confidence === "LOW",
      );
      if (!d.facts.length || uncertain.length || d.state !== "COMPLETED") {
        const unread =
          d.grade === "PARTIALLY_UNREADABLE" ||
          uncertain.length > 0 ||
          d.state === "PARTIALLY_COMPLETED";
        add(
          "document",
          unread
            ? "Uncertain document reading|தெளிவற்ற வாசிப்பு"
            : "Structured evidence unavailable|தகவல் பிரித்தெடுக்கப்படவில்லை",
          "Check the page before relying on extracted values.|பயன்படுத்தும் முன் அசல் பக்கத்தைப் பார்க்கவும்.",
          uncertain.length ? uncertain : [ref(d)],
          review,
          "MEDIUM",
          unread ? d.kind : undefined,
          unread ? clearer : undefined,
        );
      }
      if (
        d.category !== d.kind &&
        [
          "Patta",
          "Chitta",
          "EC",
          "FMB",
          "sale",
          "death",
          "heir",
          "Adangal",
        ].includes(d.category)
      )
        add(
          "document",
          "Category needs verification|ஆவண வகையைச் சரிபார்க்கவும்",
          change,
          [ref(d)],
          review,
        );
    }
  }
  if (agent === "ownership") {
    for (const d of docs) {
      const fields = d.facts.filter((f) =>
        [
          ...transfer,
          "year",
          "sro",
          "schedule",
          "village",
          "district",
          "sub",
          "date",
          "number",
          "survey",
          "holder",
          "area",
          "interest",
        ].includes(f.key),
      );
      if (!fields.length) continue;
      const dates = ["registered", "execution", "date"].map((k) => valid(d, k));
      const type = valid(d, "transaction")?.value || d.kind;
      if (
        !["sale", "settlement", "partition"].includes(d.kind) &&
        !fields.some((f) => transfer.includes(f.key))
      )
        continue;
      m.transactions.push({
        type,
        date: dates.find(Boolean)?.value || "",
        doc: d.id,
        refs: fields,
      });
      const prior = valid(d, "prior");
      if (prior && !docs.some((x) => valid(x, "number")?.value === prior.value))
        add(
          "ownership",
          "Previous reference not located|முந்தைய பதிவு கிடைக்கவில்லை",
          change,
          [prior],
          "Check referenced transaction|குறிப்பிட்ட பரிமாற்றத்தை ஆராயவும்",
        );
      if (d.partial)
        add(
          "ownership",
          "Partial interest|பகுதி உரிமை",
          "Whole parcel comparison excluded.|முழு நிலப்பரப்பு ஒப்பீடு தவிர்க்கப்பட்டது.",
          fields,
          review,
          "INFORMATION",
        );
      if (/cancel|ரத்து/i.test(type))
        add("ownership", "Cancellation reference|ரத்துப் பதிவு", change, fields);
      if (
        dates[0] &&
        dates[1] &&
        dateKey(dates[0].value) &&
        dateKey(dates[1].value) > dateKey(dates[0].value)
      )
        add(
          "date",
          "Execution after registration|பதிவுக்குப் பின்னர் எழுதப்பட்ட தேதி",
          change,
          [dates[0], dates[1]],
        );
    }
    m.transactions.sort((a, b) =>
      (dateKey(a.date) || "z").localeCompare(dateKey(b.date) || "z"),
    );
    pairs((a, b) => {
      const x = valid(a, "buyer"),
        y = valid(b, "buyer"),
        s = valid(a, "seller"),
        t = valid(b, "seller");
      if (
        x &&
        y &&
        s &&
        t &&
        eq(s.value, t.value) &&
        !eq(x.value, y.value) &&
        a.kind === "sale" &&
        b.kind === "sale" &&
        difference(record(a), record(b)) !== null
      )
        add(
          "ownership",
          "Potentially overlapping transfers|ஒரே நிலம் தொடர்பான பரிமாற்றங்கள்",
          change,
          [x, y, s, t],
          review,
          "HIGH",
        );
    });
  }
  if (agent === "family") {
    for (const p of c.app.form.people) {
      const contested = p.participation === "Objects";
      m.family.push({
        name: p.name,
        relation: [p.relation, p.life, p.residence, p.participation]
          .filter(Boolean)
          .join(" · "),
        status: contested
          ? "DISPUTED"
          : p.relation
            ? "CITIZEN_REPORTED"
            : "UNCONFIRMED",
        refs: [],
      });
      if (contested || !p.relation)
        add(
          "family",
          "Check participant statement|பங்கேற்பாளர் விவரத்தைச் சரிபார்",
          familyNext,
          [claim(p.name, "people")],
          familyNext,
        );
    }
    for (const d of docs)
      for (const f of d.facts.filter(
        (f) => kin.includes(f.key) && f.value && f.key !== "deathDate",
      )) {
        m.family.push({
          name: f.value,
          relation: f.key,
          status: "DOCUMENTED_RELATIONSHIP",
          refs: [f],
        });
        if (f.key === "deceased" && f.confidence !== "LOW")
          for (const other of docs) {
            const h = valid(other, "holder");
            if (h && eq(f.value, h.value))
              add(
                "family",
                "Deceased name also recorded as holder|இறந்தவரின் பெயர் நிலப் பதிவிலும் உள்ளது",
                change,
                [
                  ...docs.flatMap((d) =>
                    d.facts.filter(
                      (v) =>
                        v.key === "deceased" &&
                        v.confidence !== "LOW" &&
                        eq(v.value, f.value),
                    ),
                  ),
                  h,
                ],
                familyNext,
              );
          }
      }
  }
  if (agent === "survey") {
    m.survey = docs.flatMap((d) => d.facts.filter((f) => geo.includes(f.key)));
    pairs((a, b) => {
      const location = ["district", "taluk", "village"];
      for (const key of location) {
        const x = valid(a, key),
          y = valid(b, key);
        if (x && y && !eq(x.value, y.value)) {
          add(
            "survey",
            "Location differs · " + key + "|இடம் வேறுபடுகிறது · " + key,
            "Extent comparison withheld.|பரப்பளவு ஒப்பீடு தவிர்க்கப்பட்டது.",
            [x, y],
          );
          return;
        }
      }
      const aligned = location.every((k) => valid(a, k) && valid(b, k));
      for (const key of ["survey", "sub"]) {
        const x = valid(a, key),
          y = valid(b, key);
        if (x && y && !eq(x.value, y.value)) {
          const historical = [
            valid(a, "previousSurvey"),
            valid(b, "previousSurvey"),
          ].some((v) => v && (eq(v.value, x.value) || eq(v.value, y.value)));
          const ask =
            aligned && !historical && !docs.some((v) => v.kind === "FMB");
          add(
            "survey",
            "Survey references differ|புல எண்கள் வேறுபடுகின்றன",
            aligned
              ? change
              : "First verify the intended village and parcel.|முதலில் கிராமம் மற்றும் நிலத்தைச் சரிபார்க்கவும்.",
            [x, y],
            surveyNext,
            "HIGH",
            ask ? "FMB" : undefined,
            ask
              ? "Please share an updated FMB sketch or subdivision record.|புதிய நில அளவை வரைபடம் அல்லது உட்பிரிவுப் பதிவைப் பகிரவும்."
              : undefined,
          );
          return;
        }
      }
      const delta = difference(record(a), record(b));
      if (delta)
        add(
          "survey",
          "Extent difference · " +
            delta +
            " cents|பரப்பளவு வேறுபாடு · " +
            delta +
            " சென்ட்",
          "Matching parcel, dates and full interests have different extents.|ஒத்த புல எண், தேதி மற்றும் முழு உரிமையில் அளவு வேறுபடுகிறது.",
          [valid(a, "area")!, valid(b, "area")!],
          "Verify measurements and consider physical inspection|அளவைச் சரிபார்த்து கள ஆய்வைப் பரிசீலிக்கவும்",
          "HIGH",
        );
    });
  }
  if (agent === "discrepancy") {
    pairs((a, b) => {
      const x = valid(a, "holder") || valid(a, "buyer"),
        y = valid(b, "holder") || valid(b, "buyer");
      if (!x || !y || eq(x.value, y.value)) return;
      if (
        ["survey", "village", "district", "sub"].some(
          (k) =>
            valid(a, k) &&
            valid(b, k) &&
            !eq(valid(a, k)!.value, valid(b, k)!.value),
        )
      )
        return;
      const tamil = /[\u0b80-\u0bff]/;
      const title =
        tamil.test(x.value) !== tamil.test(y.value)
          ? "Check transliteration|ஒலிபெயர்ப்பைச் சரிபார்"
          : "Recorded names differ|பதிவான பெயர்கள் வேறுபடுகின்றன";
      add(
        "identity",
        title,
        "Different spellings or distinct parties are possible.|எழுத்து வேறுபாடு அல்லது வெவ்வேறு நபர்களாக இருக்கலாம்.",
        [x, y],
        "Check initials and identity evidence|தலைப்பெழுத்து மற்றும் பெயர் ஆதாரத்தைச் சரிபார்க்கவும்",
        "MEDIUM",
        m.service === "name-mismatch-check" ? "name" : undefined,
        "Please clarify the names or supply an alternative name record.|பெயர்களை விளக்கவும் அல்லது பெயர் ஆதாரத்தைப் பகிரவும்.",
      );
    });
  }

  if (agent === "evidence") {
    const missing = new Set(Object.keys(c.app.form.missing));
    if (m.service === "inheritance-name-update") {
      missing.add("death");
      missing.add("heir");
    }
    for (const key of missing) {
      if (
        !Object.hasOwn(labels, key) ||
        docs.some(
          (d) =>
            d.kind === key ||
            d.category === key ||
            (key === "land" && ["Patta", "Chitta"].includes(d.kind)),
        )
      )
        continue;
      const label = labels[key].split("|");
      add(
        "missing",
        label[0] + " not located|" + label[1] + " கிடைக்கவில்லை",
        "No matching file is linked to this submission.|விண்ணப்பத்தில் பொருத்தமான ஆவணம் இல்லை.",
        [claim(c.app.form.missing[key]?.reason || m.service, key)],
        ["heir", "death"].includes(key) ? familyNext : review,
        "MEDIUM",
        key,
        "Please share " +
          label[0] +
          " if available, or explain an alternative.|" +
          label[1] +
          " இருந்தால் பகிரவும் அல்லது மாற்று ஆதாரத்தை விளக்கவும்.",
      );
    }
    const proposed = new Set<string>();
    for (const f of m.findings) {
      const last = c.actions.find((a) => a.subject === f.id);
      if (
        last &&
        [
          "DISMISSED",
          "RESOLVED",
          "REFERRED_TO_SPECIALIST",
          "CONFIRMED",
        ].includes(last.decision)
      )
        f.held = true;
      if (!f.request) continue;
      const earlier = c.answers.filter((a) => a.category === f.request);
      if (
        earlier.length ||
        proposed.has(f.request) ||
        docs.some((d) => d.previous && f.refs.some((r) => r.doc === d.previous))
      ) {
        f.held = true;
        f.next = earlier.some(
          (v) => v.mode === "unavailable" || v.mode === "assistance",
        )
          ? "Consider alternative evidence or a specialist review|மாற்று ஆதாரம் அல்லது நிபுணர் ஆய்வைப் பரிசீலிக்கவும்"
          : "Inspect new evidence and earlier requests before proceeding|புதிய ஆதாரம் மற்றும் முந்தைய கோரிக்கையை ஆராயவும்.";
      }
      if (!f.held) proposed.add(f.request);
    }
  }
  if (agent === "recommend") {
    m.recommendations = m.findings.map((f) => ({
      id: f.id,
      text: f.held ? f.next : f.reason || f.next,
      party:
        f.request && !f.held
          ? "Citizen via reviewer|அலுவலர் மூலம் குடிமக்கள்"
          : "Reviewer|ஆய்வாளர்",
      priority: f.level,
    }));
  }
  if (agent === "report") {
    m.draft = [
      "AI-assisted draft — Human review required",
      c.app.ref,
      flows[c.app.service]?.heading.replace("|", " / ") || m.goal,
      c.app.profile?.name || "",
      "",
      "Property / நிலம்",
      ...(c.app.place
        ? [
            [c.app.place.village, c.app.place.taluk, c.app.place.district]
              .filter(Boolean)
              .join(", "),
            "Survey / புல எண் · " + c.app.place.survey,
            "Extent / பரப்பளவு · " + c.app.place.area + " " + c.app.place.unit,
            "Recorded holder / பதிவில் பெயர் · " + (c.app.place.holder || "—"),
          ]
        : ["—"]),
      "",
      "Citizen statements / விண்ணப்பதாரர் விவரங்கள்",
      ...Object.entries(c.app.form.answers || {})
        .filter(([, v]) => v)
        .map(
          ([key, v]) =>
            (flows[c.app.service]?.fields
              .find((f) => f.key === key)
              ?.label.replace("|", " / ") || key) +
            " · " +
            v,
        ),
      ...(m.responses.length ? ["", "Responses / பதில்கள்", ...m.responses] : []),
      "",
      "Documents / ஆவணங்கள்",
      ...docs.map(
        (d) =>
          d.name +
          " · " +
          d.kind +
          " · " +
          d.state +
          " · " +
          d.hash.slice(0, 12),
      ),
      "Evidence / ஆதாரம்",
      ...docs.flatMap((d) =>
        d.facts.map(
          (f) =>
            d.name +
            " p." +
            f.page +
            " · " +
            f.key +
            " · " +
            (f.value || "Unknown") +
            " · " +
            f.confidence,
        ),
      ),
      "Transactions / பரிமாற்றங்கள்",
      ...m.transactions.map((t) =>
        [t.date, t.type, ...t.refs.map((r) => r.value)].join(" · "),
      ),
      "Family / குடும்பம்",
      ...m.family.map((p) => [p.name, p.relation, p.status].join(" · ")),
      "Survey / நில அளவை",
      ...m.survey.map((f) => [f.key, f.value].join(" · ")),
      "Findings and review / ஆய்வு",
      ...m.findings.map((f) =>
        [
          f.title,
          f.why,
          f.next,
          c.actions.find((a) => a.subject === f.id)?.decision || "PENDING",
          ...f.refs.map(
            (r) =>
              (r.doc
                ? (docs.find((d) => d.id === r.doc)?.name || "Document") +
                  " p." +
                  r.page
                : "Application") +
              " · " +
              r.quote,
          ),
        ].join(" · "),
      ),
      "Recommended checks / பரிந்துரைகள்",
      ...m.recommendations.map((r) => r.text),
      "Submitted material only. No determination of ownership, legal heirs or official boundaries.",
      "சமர்ப்பித்த பதிவுகள் மட்டும். உரிமை, வாரிசு அல்லது எல்லை முடிவு அல்ல.",
    ]
      .join("\n")
      .slice(0, 100000);
  }
  return m;
}
function claim(value: string, key: string): Fact {
  return {
    doc: "",
    page: 0,
    key,
    value,
    quote: value,
    method: "application",
    confidence: "CITIZEN_REPORTED",
  };
}
export function validate(m: Memory) {
  if (
    new Set(m.tasks.map((t) => t.agent)).size !== m.tasks.length ||
    m.tasks.some(
      (t) => !Object.hasOwn(agents, t.agent) || agents[t.agent][2] !== t.tool,
    )
  )
    throw Error("policy");
  for (const f of m.findings) {
    if (
      !f.refs.length ||
      !f.title ||
      !f.next ||
      !["INFORMATION", "LOW", "MEDIUM", "HIGH", "CRITICAL_REVIEW"].includes(
        f.level,
      )
    )
      throw Error("finding");
    for (const r of f.refs)
      if (
        r.doc &&
        !m.files.some(
          (d) =>
            d.id === r.doc &&
            (r.method === "metadata"
              ? r.quote === d.name
              : d.facts.some((v) => hash(v) === hash(r))),
        )
      )
        throw Error("source");
  }
  return true;
}
