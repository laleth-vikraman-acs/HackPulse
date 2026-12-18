export const agents = {
  master: [
    "Orchestrator|ஒருங்கிணைப்பாளர்",
    "Guard scope and advance checkpoints|அனுமதி மற்றும் முன்னேற்றம்",
    "validate_scope",
  ],
  plan: [
    "Planning|திட்டமிடல்",
    "Select relevant evidence checks|தேவையான ஆய்வுகளைத் தேர்வு செய்க",
    "select_tools",
  ],
  document: [
    "Documents|ஆவணங்கள்",
    "Check quality and source readings|தெளிவு மற்றும் வாசிப்பைச் சரிபார்",
    "inspect_submitted_ocr",
  ],
  ownership: [
    "Ownership|உரிமைப் பதிவுகள்",
    "Trace recorded interests and references|பதிவான பரிமாற்றங்களை ஆராய்",
    "trace_transactions",
  ],
  family: [
    "Family|குடும்பம்",
    "Separate statements and documented ties|உறவுகளின் ஆதாரத்தை ஆராய்",
    "classify_relationships",
  ],
  survey: [
    "Survey|நில அளவை",
    "Compare like parcels and full interests|ஒத்த நிலப்பகுதிகளை ஒப்பிடு",
    "compare_parcels",
  ],
  discrepancy: [
    "Discrepancies|முரண்பாடுகள்",
    "Check identities, dates and conflicts|பெயர், தேதி மற்றும் முரண்பாடுகள்",
    "compare_fields",
  ],
  risk: [
    "Risk Assessment|இடர் மதிப்பீடு",
    "Evaluate conflicts and evidence coverage|முரண்பாடுகள் மற்றும் ஆதாரங்களின் முழுமை",
    "assess_conflicts",
  ],
  evidence: [
    "Evidence|ஆதாரம்",
    "Evaluate gaps and earlier responses|விடுபட்ட ஆதாரங்களை மதிப்பிடு",
    "evaluate_gaps",
  ],
  recommend: [
    "Recommendations|பரிந்துரைகள்",
    "Propose next checks for officer approval|அடுத்த ஆய்வைப் பரிந்துரை செய்",
    "prioritize_review",
  ],
  report: [
    "Draft report|வரைவு அறிக்கை",
    "Prepare an internal evidence digest|அக அறிக்கை தயாரி",
    "draft_report",
  ],
} as const;
export type Agent = keyof typeof agents;
export const decisions = [
  "CONFIRMED",
  "NEEDS_RECHECK",
  "EVIDENCE_REQUESTED",
  "REFERRED_TO_SPECIALIST",
  "DISMISSED",
  "RESOLVED",
] as const;
export const dictionary: Record<string, string> = {
  NOT_STARTED: "Not started|தொடங்கவில்லை",
  QUEUED: "Queued|வரிசையில்",
  PLANNING: "Planning|திட்டமிடல்",
  RUNNING: "Running|இயங்குகிறது",
  PAUSED: "Paused|இடைநிறுத்தம்",
  VALIDATING: "Validating|சரிபார்ப்பு",
  WAITING_FOR_APPROVAL: "Awaiting approval|ஒப்புதலுக்காக",
  WAITING_FOR_EVIDENCE: "Awaiting evidence|ஆதாரத்திற்காக",
  REVIEW_REQUIRED: "Review required|ஆய்வு தேவை",
  COMPLETED: "Completed|நிறைவு",
  PARTIALLY_COMPLETED: "Partial result|பகுதி முடிவு",
  FAILED: "Failed|தோல்வி",
  CANCELLED: "Cancelled|ரத்து",
  PENDING: "Pending|நிலுவை",
  CONFIRMED: "Confirmed|உறுதி",
  DISMISSED: "Dismissed|நிராகரிப்பு",
  RESOLVED: "Resolved|தீர்வு",
  NEEDS_RECHECK: "Check again|மறுஆய்வு",
  REFERRED_TO_SPECIALIST: "Refer to specialist|நிபுணரிடம் அனுப்பு",
  EVIDENCE_REQUESTED: "Evidence requested|ஆதாரம் கோரப்பட்டது",
  REUSED: "Reused|மீண்டும் பயன்படுத்தியது",
  UNKNOWN: "Unknown|தெரியவில்லை",
  MEDIUM: "Medium|நடுத்தரம்",
  LOW: "Low|குறைவு",
  HIGH: "High|அதிகம்",
  CRITICAL_REVIEW: "Priority review|முக்கிய ஆய்வு",
  INFORMATION: "Information|தகவல்",
  INSPECTION: "Inspection referral|கள ஆய்வு பரிந்துரை",
  CORRECTED: "Corrected reading|திருத்திய வாசிப்பு",
  UNREADABLE: "Unreadable|படிக்க இயலவில்லை",
  CHECKED: "Checked|சரிபார்த்தது",
  EDITED: "Edited draft|திருத்திய வரைவு",
  CITIZEN_REPORTED: "Citizen reported|குடிமக்கள் தகவல்",
  DOCUMENTED_RELATIONSHIP: "Documented relationship|ஆவணத்தில் உள்ள உறவு",
  DISPUTED: "Disputed|கருத்து வேறுபாடு",
  UNCONFIRMED: "Unconfirmed|உறுதிப்படுத்தவில்லை",
  family: "Family|குடும்பம்",
  ownership: "Recorded interests|பதிவான உரிமைகள்",
  survey: "Survey|நில அளவை",
  document: "Document quality|ஆவணத் தெளிவு",
  identity: "Name comparison|பெயர் ஒப்பீடு",
  missing: "Missing evidence|விடுபட்ட ஆதாரம்",
  date: "Transaction dates|பரிமாற்ற தேதிகள்",
  RULE_BASED: "Local rules|உள்ளூர் விதிகள்",
  HYBRID: "Hybrid|கலப்பு",
  MODEL_ASSISTED: "Model assisted|மாதிரி உதவி",
};
export type Fact = {
  reading?: number;
  sourceJob?: string;
  doc: string;
  page: number;
  key: string;
  value: string;
  quote: string;
  confidence: string;
  method: string;
  box?: number[] | null;
};
export type File7 = {
  prints?: import("./similarity.ts").Print[];
  text8?: string;
  id: string;
  name: string;
  category: string;
  kind: string;
  hash: string;
  job: string;
  at: number;
  size: number;
  previous: string;
  state: string;
  grade: string;
  facts: Fact[];
  partial: boolean;
  methods: string[];
};
export type Finding = {
  id: string;
  agent: Agent;
  category: string;
  title: string;
  why: string;
  level: string;
  refs: Fact[];
  next: string;
  request?: string;
  reason?: string;
  held?: boolean;
};
export type Action7 = {
  seq: number;
  rid: string;
  subject: string;
  officer: string;
  at: number;
  prior: string;
  decision: string;
  reason: string;
  value: string;
};
export type Task = {
  agent: Agent;
  tool: string;
  deps: Agent[];
  input: string[];
  state: string;
  priority: string;
  ms: number;
  fingerprint: string;
  summary: string;
};
export type Memory = {
  risk?: import("./risk.ts").Assessment;
  goal: string;
  service: string;
  files: File7[];
  tasks: Task[];
  findings: Finding[];
  transactions: { type: string; date: string; doc: string; refs: Fact[] }[];
  family: { name: string; status: string; relation: string; refs: Fact[] }[];
  survey: Fact[];
  recommendations: {
    id: string;
    text: string;
    party: string;
    priority: string;
  }[];
  draft: string;
  changes: string[];
  cause: string;
  claims: string[];
  responses: string[];
  model: string;
  mode: string;
  modelRequested: boolean;
};
export type RiskInput = Pick<Memory, "transactions" | "findings" | "survey">;
export type Run7 = {
  id: string;
  version: number;
  officer: string;
  state: string;
  stage: Agent;
  mode: string;
  created: number;
  updated: number;
  steps: number;
  retries: number;
  memory: Memory;
  logs: {
    seq: number;
    at: number;
    agent: Agent;
    tool: string;
    outcome: string;
    elapsed: number;
    summary: string;
  }[];
};
export const live = ["QUEUED", "PLANNING", "RUNNING", "VALIDATING"];
export const localize = (s: string, ta: boolean) => {
  const v = Object.hasOwn(dictionary, s) ? dictionary[s] : s;
  return (ta ? v.split("|")[1] : v.split("|")[0]) || v;
};
