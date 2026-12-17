import {
  FileText,
  UsersRound,
  UserRoundSearch,
  MapPinned,
  LandPlot,
  Network,
  LayoutDashboard,
  ClipboardCheck,
} from "lucide-react";
export const services = [
  {
    id: "document-assistant",
    title: "Document Assistant",
    ta: "ஆவண உதவி",
    description: "Understand land records easily in Tamil and English.",
    detail: "நில ஆவணங்களைத் தமிழிலும் ஆங்கிலத்திலும் எளிதாகப் புரிந்துகொள்ளுங்கள்.",
    icon: FileText,
    color: "#169B62",
    keywords: "patta chitta deed பட்டா சிட்டா பத்திரம்",
    fields: ["Preferred language", "Document type"],
    documents: ["Any available land document"],
  },
  {
    id: "inheritance-name-update",
    title: "Inheritance & Name Update",
    ta: "வாரிசு பெயர் மாற்றம்",
    description: "Update deceased parents' names in official land records.",
    detail:
      "மறைந்த பெற்றோரின் பெயரில் உள்ள நிலப் பதிவுகளில் வாரிசுகளின் பெயர்களைச் சேர்க்க உதவி பெறுங்கள்.",
    icon: UsersRound,
    color: "#2456D8",
    keywords: "death family heir patta இறப்பு குடும்பம் பட்டா",
    fields: [
      "Recorded person's name",
      "Applicant relationship",
      "Family details",
    ],
    documents: [
      "Existing Patta",
      "Death certificate",
      "Legal heir certificate",
      "Relevant deed",
    ],
  },
  {
    id: "name-mismatch-check",
    title: "Name Mismatch Check",
    ta: "பெயர் வேறுபாடு சரிபார்ப்பு",
    description: "Match and verify different name spellings across documents.",
    detail:
      "ஆவணங்களில் பெயர் வெவ்வேறு விதமாக எழுதப்பட்டுள்ளதா என ஒப்பிட்டுச் சரிபாருங்கள்.",
    icon: UserRoundSearch,
    color: "#8755E8",
    keywords: "typo spelling பிழை பெயர்",
    fields: ["Recorded name", "Expected name", "Type of mismatch"],
    documents: ["Conflicting land records", "Relevant supporting evidence"],
  },
  {
    id: "boundary-verification",
    title: "Boundary Verification",
    ta: "எல்லை சரிபார்ப்பு",
    description: "Compare GIS maps and FMB sketches to spot boundary issues.",
    detail:
      "எல்லைச் சிக்கல்களைக் கண்டறிய GIS வரைபடங்களையும் FMB நில அளவைப் படங்களையும் ஒப்பிடுங்கள்.",
    icon: MapPinned,
    color: "#F58A24",
    keywords: "survey dispute நிலம் சர்வே",
    fields: [
      "District",
      "Taluk",
      "Village",
      "Survey number",
      "Subdivision",
      "Boundary description",
    ],
    documents: ["FMB sketch", "Patta", "A-Register", "Relevant deed"],
  },
  {
    id: "partition-planner",
    title: "Partition Planner",
    ta: "பாகப்பிரிவினை திட்டமிடல்",
    description: "Plan and simulate fair family land divisions before filing.",
    detail:
      "விண்ணப்பிக்கும் முன் குடும்ப நிலத்தை நியாயமாகப் பிரிப்பதற்கான வழிகளை ஆராயுங்கள்.",
    icon: LandPlot,
    color: "#E94B50",
    keywords: "split நிலம் பிரிவு",
    fields: [
      "Total recorded extent",
      "Number of stakeholders",
      "Existing division details",
    ],
    documents: ["Partition deed", "Settlement deed", "Patta", "Survey sketch"],
  },
  {
    id: "family-collaboration",
    title: "Family Collaboration",
    ta: "குடும்ப ஒத்துழைப்பு",
    description: "Connect and get approvals from co-heirs living anywhere.",
    detail: "மற்ற வாரிசுகள் எங்கிருந்தாலும் அவர்களுடன் தொடர்புகொண்டு ஒப்புதல் பெறுங்கள்.",
    icon: Network,
    color: "#089DB9",
    keywords: "inheritance relatives consent வாரிசு உறவினர்",
    fields: [
      "Family relationships",
      "Participation details",
      "Applicant-provided contact preferences",
    ],
    documents: ["Relevant family records", "Supporting relationship evidence"],
  },
  {
    id: "unified-land-dashboard",
    title: "Unified Land Dashboard",
    ta: "ஒருங்கிணைந்த நிலப் பதிவுகள்",
    description:
      "Access and organize all your scattered land records in one place.",
    detail:
      "பல்வேறு இடங்களில் உள்ள உங்கள் நிலப் பதிவுகளை ஒரே இடத்தில் அணுகி ஒழுங்குபடுத்துங்கள்.",
    icon: LayoutDashboard,
    color: "#5357d5",
    keywords: "survey patta chitta பட்டா சிட்டா நிலம்",
    fields: ["Property location", "Survey references"],
    documents: ["Available land records"],
  },
  {
    id: "resolution-checklist",
    title: "Resolution Checklist",
    ta: "தீர்வுக்கான சரிபார்ப்புப் பட்டியல்",
    description: "Get a step-by-step guide to approach revenue authorities.",
    detail:
      "வருவாய்த் துறை அதிகாரிகளை அணுகுவதற்கான படிப்படியான வழிகாட்டுதலைப் பெறுங்கள்.",
    icon: ClipboardCheck,
    color: "#E5AA16",
    keywords: "grievance complaint application புகார் விண்ணப்பம்",
    fields: [
      "Description of the issue",
      "Previous applications",
      "Available evidence",
    ],
    documents: ["Existing relevant records", "Previous official responses"],
  },
].map((s) => ({ ...s, workflowRoute: "/citizen/services/" + s.id }));
export type Service = (typeof services)[number];
export const findService = (id: string | null) =>
  services.find((s) => s.id === id);
export const citizenPath = (register: boolean, s?: Service) =>
  "/citizen/" +
  (register ? "register" : "login") +
  (s ? "?service=" + s.id : "");
