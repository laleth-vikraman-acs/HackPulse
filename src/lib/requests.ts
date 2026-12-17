import { z } from "zod";
import { units, metres } from "./land-area.ts";
export const labels: Record<string, string> = {
  Patta: "Patta|பட்டா",
  Chitta: "Chitta|சிட்டா",
  Adangal: "Adangal|அடங்கல்",
  "A-Register": "A-Register|அ பதிவேடு",
  EC: "Encumbrance Certificate|வில்லங்கச் சான்று",
  FMB: "FMB sketch|நில அளவை வரைபடம்",
  sale: "Sale deed|விற்பனைப் பத்திரம்",
  partition: "Partition deed|பாகப்பிரிவுப் பத்திரம்",
  settlement: "Settlement deed|செட்டில்மென்ட் பத்திரம்",
  tax: "Tax receipts|வரி ரசீதுகள்",
  heir: "Legal heir certificate|வாரிசுச் சான்று",
  death: "Death certificate|இறப்புச் சான்று",
  other: "Other records|பிற ஆவணங்கள்",
  land: "Patta or Chitta|பட்டா அல்லது சிட்டா",
  deed: "Registered deed|பதிவு செய்த பத்திரம்",
  will: "Will|உயில்",
  family: "Family settlement|குடும்ப ஏற்பாடு",
  prior: "Previous acknowledgement|முந்தைய விண்ணப்ப ரசீது",
  response: "Official response|அலுவலகப் பதில்",
  first: "First document|முதல் ஆவணம்",
  second: "Second document|இரண்டாம் ஆவணம்",
  name: "Name evidence|பெயருக்கான ஆதாரம்",
  correction: "Previous corrections|முந்தைய திருத்தங்கள்",
  survey: "Survey report|அளவை அறிக்கை",
  photo: "Photographs|புகைப்படங்கள்",
  inspection: "Inspection evidence|ஆய்வு ஆதாரம்",
  kin: "Relationship evidence|உறவுக்கான ஆதாரம்",
  agreement: "Family agreement|குடும்ப ஒப்பந்தம்",
  objections: "Recorded objections|பதிவான ஆட்சேபனைகள்",
  any: "Land document|நில ஆவணம்",
  authorization: "Authorization|அங்கீகாரம்",
};
export const vault = Object.keys(labels).slice(0, 13);
export const tr = (s: string, ta: boolean) =>
  s.split("|")[ta ? 1 : 0] || s.split("|")[0];
const yn = "Yes|ஆம்;No|இல்லை;Unsure|தெரியவில்லை";
export const reasons =
  "Document lost|தொலைந்துவிட்டது;Document damaged|சேதமடைந்தது;Never received it|கிடைக்கவில்லை;Another family member holds it|குடும்ப உறுப்பினரிடம் உள்ளது;Unable to access it|பெற முடியவில்லை;Unsure what this document is|இது என்னவென்று தெரியவில்லை;Other|மற்றவை".split(
    ";",
  );
export type Field = {
  key: string;
  label: string;
  type: string;
  options: string[];
  required: boolean;
  when: string;
};
function q(
  key: string,
  label: string,
  type = "text",
  choices = "",
  required = false,
  when = "",
): Field {
  return {
    key,
    label,
    type,
    options: (type === "yes" ? yn : choices).split(";").filter(Boolean),
    required,
    when,
  };
}
const yes = (key: string, title: string, when = "") =>
  q(key, title, "yes", "", true, when);
const note = q("notes", "Additional explanation|கூடுதல் விளக்கம்", "textarea");
const count = q(
  "count",
  "Number of members involved|பங்குபெறும் உறுப்பினர்கள் எண்ணிக்கை",
  "number",
  "",
  true,
);
const away = yes(
  "away",
  "Does anyone live outside the village?|கிராமத்திற்கு வெளியே யாராவது வசிக்கிறார்களா?",
);
const prior = yes(
  "prior",
  "Have you submitted an earlier application?|முன்பே விண்ணப்பித்துள்ளீர்களா?",
);
const recorded = q("area", "Recorded extent|பதிவில் உள்ள பரப்பளவு", "area");
const types = [
  ...vault
    .filter((x) => !["tax", "death", "other"].includes(x))
    .map((x) => labels[x]),
  "Old handwritten document|பழைய கையெழுத்து ஆவணம்",
  "Other|பிற",
  "I don't know|தெரியவில்லை",
].join(";");
const relation = q("relation", "Relationship|உறவு", "text", "", true);
const participation = q(
  "participation",
  "Participation status|பங்கேற்பு நிலை",
  "select",
  "Participating|பங்கேற்கிறார்;Undecided|முடிவு செய்யவில்லை;Unavailable|கிடைக்கவில்லை;Objects|எதிர்ப்பு",
);
const residence = q(
  "residence",
  "Residence|வசிப்பிடம்",
  "select",
  "In village|கிராமத்தில்;Outside village|கிராமத்திற்கு வெளியே;Abroad|வெளிநாட்டில்;Unknown|தெரியவில்லை",
);
const person = q("name", "Full name|முழுப் பெயர்", "person", "", true);
const members = [person, relation, participation];
const flow = (
  heading: string,
  fields: Field[],
  docs: string,
  module: string,
  people: Field[] = [],
  mode = "review",
) => ({
  heading,
  fields,
  docs: docs.split(" "),
  module,
  people,
  mode,
  property: !["explain", "prepare"].includes(module),
  summary: ["citizen", "property", "answers", "documents", "checklist"],
});
export const flows: Record<string, ReturnType<typeof flow>> = {
  "document-assistant": flow(
    "Understand your land document|உங்கள் நில ஆவணத்தைப் புரிந்துகொள்ளுங்கள்",
    [
      q(
        "type",
        "What type of document do you have?|எந்த வகை ஆவணம் உள்ளது?",
        "select",
        types,
        true,
      ),
      q(
        "goals",
        "What would you like to understand?|எதை அறிய விரும்புகிறீர்கள்?",
        "multi",
        "Explain the entire document|முழு ஆவண விளக்கம்;Identify names mentioned|பெயர்கள்;Find survey number|புல எண்;Determine recorded land area|பதிவான பரப்பளவு;Understand boundaries|எல்லைகள்;Identify important dates|முக்கிய தேதிகள்;Compare multiple documents|ஆவண ஒப்பீடு;Identify missing information|விடுபட்ட தகவல்;Other|பிற",
        true,
      ),
      q(
        "condition",
        "Document condition|ஆவணத்தின் நிலை",
        "select",
        "Clear|தெளிவு;Faded|மங்கியது;Torn|கிழிந்தது;Handwritten|கையெழுத்து;Blurred|தெளிவற்றது;Old photocopy|பழைய நகல்;Partially unreadable|பகுதி படிக்க முடியவில்லை",
        true,
      ),
      q(
        "language",
        "Preferred explanation language|விளக்க மொழி",
        "radio",
        "Tamil|தமிழ்;English|ஆங்கிலம்",
        true,
      ),
      q("notes", "Additional questions|கூடுதல் கேள்விகள்", "textarea"),
    ],
    "any",
    "explain",
  ),
  "inheritance-name-update": flow(
    "Land records in a deceased person's name|இறந்தவர் பெயரில் உள்ள நிலப் பதிவுகள்",
    [
      q(
        "holder",
        "Recorded person’s name|பதிவில் உள்ளவர் பெயர்",
        "person",
        "",
        true,
      ),
      relation,
      q("date", "Date of death, if known|இறந்த தேதி தெரிந்தால்", "date"),
      yes("death", "Death certificate available?|இறப்புச் சான்று உள்ளதா?"),
      yes("heir", "Legal heir certificate available?|வாரிசுச் சான்று உள்ளதா?"),
      yes("will", "Is there a will?|உயில் உள்ளதா?"),
      yes(
        "settlement",
        "Is there a registered settlement deed?|பதிவு செய்த செட்டில்மென்ட் பத்திரம் உள்ளதா?",
      ),
      yes(
        "family",
        "Are other family members involved?|மற்ற குடும்ப உறுப்பினர்கள் உள்ளனரா?",
      ),
      away,
      yes(
        "dispute",
        "Any family disagreements?|குடும்பக் கருத்து வேறுபாடு உள்ளதா?",
      ),
      yes(
        "prior",
        "Previously requested a name update?|பெயர் மாற்றம் கோரியுள்ளீர்களா?",
      ),
      note,
    ],
    "land death heir deed family other",
    "family",
    [
      ...members,
      q(
        "life",
        "Living status|உயிர் நிலை",
        "radio",
        "Living|உயிருடன்;Deceased|இறந்தவர்",
      ),
      residence,
      q(
        "evidence",
        "Supporting document reference|ஆதார ஆவணக் குறிப்பு",
        "reference",
      ),
    ],
  ),
  "name-mismatch-check": flow(
    "Find differences between recorded names|பதிவான பெயர்களில் வேறுபாடுகள்",
    [
      ...[
        "Name in first document|முதல் ஆவணப் பெயர்",
        "Name in second document|இரண்டாம் ஆவணப் பெயர்",
        "Expected correct name|எதிர்பார்க்கும் சரியான பெயர்",
      ].map((v, i) => q("name" + i, v, "person", "", true)),
      q(
        "refs",
        "Documents with differences|வேறுபாடுள்ள ஆவணங்கள்",
        "reference",
        "",
        true,
      ),
      q(
        "difference",
        "Nature of mismatch|வேறுபாடு வகை",
        "select",
        "Spelling difference|எழுத்துப்பிழை;Initial difference|தலைப்பெழுத்து;Tamil and English transliteration|தமிழ் ஆங்கில ஒலிபெயர்ப்பு;Missing surname|குடும்பப் பெயர் இல்லை;Incorrect father’s name|தந்தை பெயர் பிழை;Incorrect spouse’s name|துணைவர் பெயர் பிழை;Different recorded person|வேறு நபர்;Other|பிற",
        true,
      ),
      yes("correction", "Attempted correction before?|திருத்த முயன்றீர்களா?"),
      note,
    ],
    "first second land deed name",
    "compare",
  ),
  "boundary-verification": flow(
    "Review land boundaries and measurements|நில எல்லைகள் மற்றும் அளவுகள்",
    [
      q(
        "issue",
        "What boundary issue are you facing?|எல்லைப் பிரச்சினை என்ன?",
        "select",
        "Boundary differs from documents|ஆவணத்துடன் வேறுபாடு;Neighboring property overlap|அண்டை நில மேற்பொருத்தம்;Land area difference|பரப்பளவு வேறுபாடு;Missing survey stones|அளவைக் கல் இல்லை;Incorrect subdivision|தவறான உட்பிரிவு;Access pathway disagreement|பாதைத் தகராறு;Suspected encroachment|ஆக்கிரமிப்பு சந்தேகம்;Other|பிற",
        true,
      ),
      q(
        "side",
        "Affected side|பாதிக்கப்பட்ட பக்கம்",
        "select",
        "North|வடக்கு;South|தெற்கு;East|கிழக்கு;West|மேற்கு;Multiple sides|பல பக்கங்கள்;Unknown|தெரியவில்லை",
        true,
      ),
      recorded,
      q(
        "estimate",
        "Measured or estimated extent|அளந்த அல்லது மதிப்பிட்ட பரப்பு",
        "area",
      ),
      yes("survey", "Previous physical survey?|முன்பு நிலம் அளக்கப்பட்டதா?"),
      yes("near", "Neighboring survey numbers known?|அண்டை புல எண்கள் தெரியுமா?"),
      q(
        "numbers",
        "Neighboring survey numbers|அண்டை புல எண்கள்",
        "text",
        "",
        true,
        "near",
      ),
      q(
        "notes",
        "Describe the boundary issue|எல்லைச் சிக்கலை விவரிக்கவும்",
        "textarea",
        "",
        true,
      ),
    ],
    "FMB land A-Register deed photo other",
    "gis",
  ),
  "partition-planner": flow(
    "Plan your family land division|குடும்ப நிலப் பிரிவைத் திட்டமிடுங்கள்",
    [
      recorded,
      count,
      yes("partition", "Existing partition deed?|பாகப்பிரிவுப் பத்திரம் உள்ளதா?"),
      yes("divided", "Already physically divided?|ஏற்கெனவே பிரிக்கப்பட்டதா?"),
      yes(
        "matches",
        "Does the division match records?|பிரிவு பதிவுகளுடன் பொருந்துகிறதா?",
        "divided",
      ),
      yes("agree", "Are members in agreement?|அனைவரும் ஒப்புக்கொள்கிறார்களா?"),
      yes(
        "sold",
        "Any parts sold or transferred?|பகுதி விற்பனை அல்லது மாற்றம் உண்டா?",
      ),
      note,
    ],
    "Patta settlement sale FMB kin agreement other",
    "plan",
    [
      ...members,
      q("occupied", "Occupied area|பயன்பாட்டுப் பரப்பு", "area"),
      q("proposed", "Proposed area|முன்மொழியும் பரப்பு", "area"),
    ],
  ),
  "family-collaboration": flow(
    "Bring your family into the discussion|குடும்பத்தினருடன் கலந்துரையாடல்",
    [
      q(
        "purpose",
        "Purpose of collaboration|கலந்துரையாடலின் நோக்கம்",
        "text",
        "",
        true,
      ),
      count,
      away,
      yes("unreachable", "Anyone unreachable?|தொடர்பு கொள்ள முடியாதவர் உள்ளாரா?"),
      yes("objections", "Existing objections?|ஆட்சேபனை உள்ளதா?"),
      yes(
        "agreement",
        "Previous family agreement?|முந்தைய குடும்ப ஒப்பந்தம் உள்ளதா?",
      ),
      note,
    ],
    "family deed kin other",
    "discussion",
    [
      ...members,
      residence,
      q(
        "method",
        "Preferred communication|தொடர்பு முறை",
        "select",
        "In person|நேரில்;Phone|தொலைபேசி;Email|மின்னஞ்சல்;Letter|கடிதம்",
      ),
      note,
    ],
  ),
  "unified-land-dashboard": flow(
    "Organize your land records|நில ஆவணங்களை ஒழுங்குபடுத்துங்கள்",
    [q("folder", "Collection name|தொகுப்பின் பெயர்"), note],
    vault.join(" "),
    "organize",
    [],
    "private",
  ),
  "resolution-checklist": flow(
    "Find your next steps|அடுத்த படிகளை அறியுங்கள்",
    [
      q(
        "problem",
        "What problem are you facing?|என்ன பிரச்சினை?",
        "textarea",
        "",
        true,
      ),
      q("since", "When did it begin?|எப்போது தொடங்கியது?"),
      q("available", "Available documents|உள்ள ஆவணங்கள்", "multi", types),
      q("missing", "Missing documents|இல்லாத ஆவணங்கள்", "multi", types),
      yes("office", "Approached any office?|அலுவலகத்தை அணுகினீர்களா?"),
      prior,
      yes(
        "response",
        "Received a written response?|எழுத்துப்பூர்வ பதில் கிடைத்ததா?",
      ),
      yes("dispute", "Existing dispute?|தகராறு உள்ளதா?"),
      note,
    ],
    "any photo other",
    "prepare",
  ),
};
const answers = z.record(
  z.string().regex(/^[a-zA-Z0-9]+$/),
  z.string().max(1800),
);
export const formSchema = z.object({
  answers,
  people: z.array(answers).max(60),
  step: z.number().int().min(2).max(4),
  missing: z.record(
    z.string().regex(/^[a-zA-Z-]+$/),
    z.object({ reason: z.string().max(100), note: z.string().max(600) }),
  ),
  links: z
    .array(
      z.object({
        id: z.uuid(),
        kind: z.string().max(30),
        label: z.string().max(180),
        year: z.string().max(4),
        date: z.string().max(10),
        survey: z.string().max(80),
        description: z.string().max(500),
      }),
    )
    .max(80),
  readable: z.boolean(),
  email: z.string().max(254),
  language: z.enum(["en", "ta"]),
});
export type Form = z.infer<typeof formSchema>;
export type Answers = Form["answers"];
export type Attachment = Form["links"][number];
export type Place = {
  id: string;
  version: number;
  ref: string;
  district: string;
  taluk: string;
  village: string;
  survey: string;
  area: string;
  unit: string;
  role: string;
  holder: string;
  source: string;
};
export type Quality = {
  grade: "good" | "fair" | "low" | "unknown";
  pages: number;
  text?: number;
  width?: number;
  height?: number;
  brightness?: number;
  contrast?: number;
  edges?: number;
};
export type Doc = {
  id: string;
  name: string;
  kind: string;
  size: number;
  mime: string;
  created: number;
  quality: Quality;
  pid: string | null;
  origin: string;
  meta?: Attachment;
};
export type Entry = {
  id: string;
  service: string;
  status: string;
  ref: string;
  version: number;
  updated: number;
  submitted: number;
  profile: { name: string; mobile: string };
  place: Place | null;
  form: Form;
  docs: Doc[];
  history: { event: string; at: number; actor: string }[];
};
export const status: Record<string, string> = {
  DRAFT: "Draft|வரைவு",
  SUBMITTED: "Submitted|சமர்ப்பிக்கப்பட்டது",
  UNDER_REVIEW: "Under review|பரிசீலனையில் உள்ளது",
  MORE_INFORMATION_REQUIRED: "Additional information required|கூடுதல் தகவல் தேவை",
  ANALYSIS_IN_PROGRESS: "Analysis in progress|ஆய்வில் உள்ளது",
  READY_FOR_REVIEW: "Ready for review|பரிசீலனைக்குத் தயார்",
  REPORT_READY: "Report ready|அறிக்கை தயார்",
  CLOSED: "Closed|முடிக்கப்பட்டது",
};
export function checklist(
  service: string,
  form: Form,
  place: Place | null,
  docs: Doc[],
) {
  const f = flows[service],
    a = form.answers,
    keys = new Set(f.docs);
  for (const key of [
    "will",
    "settlement",
    "prior",
    "response",
    "partition",
    "agreement",
    "objections",
    "correction",
    "survey",
  ])
    if (a[key] === "Yes") keys.add(key);
  if (a.survey === "Yes") keys.add("inspection");
  if (f.module === "plan" && a.partition !== "Yes") keys.add("partition");
  if (f.module === "discussion") keys.add("agreement");
  if (place && f.mode !== "private") {
    if (place.role === "agent") keys.add("authorization");
    if (place.role === "purchaser") keys.add("deed");
    if (["child", "grandchild", "heir", "spouse"].includes(place.role))
      keys.add("kin");
    if (docs.some((d) => d.pid === place.id && d.kind === "EC")) keys.add("EC");
  }
  if (a.missing)
    for (const k of vault)
      if (a.missing.split(";").includes(tr(labels[k], false))) keys.add(k);
  for (const l of form.links) keys.add(l.kind);
  for (const k of Object.keys(form.missing)) keys.add(k);
  return [...keys].map((kind) => {
    const links = form.links.filter((x) => x.kind === kind);
    const matches = docs.filter(
      (d) =>
        (!place || d.pid === place.id) &&
        (kind === "any" ||
          d.kind === kind ||
          (kind === "land" && ["Patta", "Chitta"].includes(d.kind))),
    );
    const conditional = !f.docs.includes(kind);
    const level =
      f.module === "explain"
        ? "Needed for analysis|ஆய்வுக்குத் தேவை"
        : conditional && a[kind] === "Yes"
          ? "Conditional|பதிலின்படி"
          : f.mode === "private" || kind === "other" || conditional
            ? "Optional|விருப்பம்"
            : "Recommended|பரிந்துரை";
    const reason =
      kind === "death"
        ? "Helps review the reported death and date.|இறப்பு விவரம் மற்றும் தேதியைப் பார்க்க உதவும்."
        : kind === "FMB"
          ? "Shows recorded parcel lines and measurements.|நில எல்லை மற்றும் அளவுகளைக் காட்டும்."
          : kind === "EC"
            ? "Helps trace recorded transactions.|பதிவான பரிவர்த்தனைகளைப் பார்க்க உதவும்."
            : kind === "kin"
              ? "Helps explain the reported family relationship.|கூறிய உறவை விளக்க உதவும்."
              : kind === "prior" || kind === "response"
                ? "Connects the request to earlier correspondence.|முந்தைய தொடர்பை விளக்க உதவும்."
                : a[kind] === "Yes"
                  ? "You reported this record in your answers.|உங்கள் பதிலில் இதைக் குறிப்பிட்டுள்ளீர்கள்."
                  : f.mode === "private"
                    ? "Keep this record with your selected property.|தேர்ந்தெடுத்த சொத்துடன் தனிப்பட்ட முறையில் சேமிக்கவும்."
                    : "Helps the reviewer compare your account with the available records.|உங்கள் தகவலை ஆவணங்களுடன் ஒப்பிட உதவும்.";
    return { kind, links, matches, level, reason };
  });
}
export function visible(fields: Field[], a: Answers) {
  return fields.filter((x) => !x.when || a[x.when] === "Yes");
}
export function validDate(s: string) {
  return (
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s &&
    s <= new Date().toISOString().slice(0, 10)
  );
}
export function checkAnswers(service: string, form: Form, strict = true) {
  const f = flows[service];
  function check(fields: Field[], a: Answers) {
    const allowed = new Set(
      fields.flatMap((x) =>
        x.type === "area" ? [x.key, x.key + "Unit"] : [x.key],
      ),
    );
    if (Object.keys(a).some((k) => !allowed.has(k))) throw Error("invalid");
    for (const x of fields) {
      const v = a[x.key] || "",
        u = a[x.key + "Unit"];
      if (strict && x.required && (!x.when || a[x.when] === "Yes") && !v.trim())
        throw Error("required");
      if (x.type === "area" && u && !units.some((i) => i === u))
        throw Error("area");
      if (!v) continue;
      if (x.type === "area" && strict) metres(v, u || "acres");
      if (x.type === "number" && strict && !/^[1-9]\d{0,3}$/.test(v))
        throw Error("number");
      if (x.type === "date" && !validDate(v)) throw Error("date");
      if (
        x.options.length &&
        (x.type === "multi" ? v.split(";") : [v]).some(
          (o) => !x.options.some((c) => tr(c, false) === o),
        )
      )
        throw Error("invalid");
    }
  }
  check(f.fields, form.answers);
  if (!f.people.length && form.people.length) throw Error("invalid");
  for (const p of form.people) check(f.people, p);
  for (const [k, m] of Object.entries(form.missing))
    if (
      !Object.hasOwn(labels, k) ||
      (!m.reason ? strict : !reasons.includes(m.reason)) ||
      form.links.some((l) => l.kind === k)
    )
      throw Error("missing");
  const seen = new Set();
  for (const l of form.links) {
    if (!Object.hasOwn(labels, l.kind) || seen.has(l.id + l.kind))
      throw Error("invalid");
    seen.add(l.id + l.kind);
    if (
      strict &&
      ((l.year && !/^\d{4}$/.test(l.year)) || (l.date && !validDate(l.date)))
    )
      throw Error("date");
  }
}
export function ready(service: string, form: Form) {
  checkAnswers(service, form);
  if (form.email && !z.email().safeParse(form.email).success)
    throw Error("invalid");
  if (
    service === "document-assistant" &&
    (!form.links.some((l) => l.kind === "any") || !form.readable)
  )
    throw Error("readable");
}
