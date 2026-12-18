import { labels8, gaps8, warning8 } from "./labels8";
import { z } from "zod";
import { flows, tr } from "../requests";
import { entry } from "../applications";
import { detail } from "./office";
import type { Account } from "../validation";
import { localize, type Fact } from "./catalog";

const tools = z.enum([
  "get_case_summary",
  "get_submitted_documents",
  "get_extracted_evidence",
  "get_investigation_findings",
  "get_transaction_timeline",
  "get_missing_evidence",
  "compare_investigation_versions",
  "get_pending_review_decisions",
  "prepare_clarification_draft",
  "prepare_report_draft",
  "get_risk_assessment",
  "get_risk_factor_breakdown",
  "get_conflict_evidence",
  "get_document_similarity",
  "get_transaction_conflicts",
  "get_risk_coverage",
  "compare_risk_versions",
  "get_missing_risk_evidence",
  "prepare_risk_clarification",
]);
export function consult(user: Account, params: URLSearchParams) {
  const tool = tools.parse(params.get("tool")),
    aid = z.uuid().parse(params.get("aid")),
    ta = params.get("lang") === "ta";
  const version = z.coerce
    .number()
    .int()
    .nonnegative()
    .parse(params.get("version"));
  const d = detail(user, aid, version),
    app = entry(user, aid);
  if (!app) throw Error();
  const m = d.current?.memory;
  const text = (s: string) => localize(s, ta);
  const result = (lines: string[], refs: Fact[] = []) => ({
    tool,
    version: d.current?.version ?? 0,
    answer:
      lines.filter(Boolean).join("\n") ||
      text(
        "No matching evidence in this version.|இந்தப் பதிப்பில் பொருத்தமான ஆதாரம் இல்லை.",
      ),
    refs: refs.slice(0, 40),
    total: refs.length,
  });
  if (
    /risk|conflict_evidence|document_similarity|transaction_conflicts/.test(
      tool,
    )
  ) {
    const r = m?.risk;
    if (!r) return result([text("No saved assessment.|மதிப்பீடு இல்லை.")]);
    const w = (v: string) => text(labels8[v] || v);
    const claims = r.claims.filter(
      (c) =>
        c.points &&
        !c.suppressed &&
        (tool !== "get_transaction_conflicts" ||
          c.factor === "TRANSACTION_CONFLICT"),
    );
    const refs = m.files
      .filter(
        (d) =>
          tool === "get_document_similarity" ||
          claims.some((c) => c.docs.includes(d.id)),
      )
      .flatMap((d) => d.facts);
    const points = (n: number | null) =>
      n === null ? "—" : Number(n.toFixed(2));
    const gaps = r.factors
      .filter((f) => f.points === null && f.applicable)
      .map((f) => w(gaps8[f.id]));
    if (tool === "compare_risk_versions")
      return result(
        d.assessments
          .filter((a) => a.version <= d.current!.version)
          .map(
            (a) =>
              "V" +
              a.version +
              " · " +
              points(a.score) +
              " / " +
              a.max +
              " · " +
              points(a.coverage) +
              "% · " +
              a.changes.map(w).join(", "),
          ),
      );
    if (tool === "prepare_risk_clarification")
      return result([
        text(
          "Private draft · Please share available supporting registration records or explain an alternative.|தனிப்பட்ட வரைவு · பதிவுகளையோ மாற்று ஆதாரத்தையோ வழங்கவும்.",
        ),
      ]);
    if (tool === "get_document_similarity")
      return result(
        r.pairs.map(
          (p) =>
            [p.a, p.b]
              .map((id) => m.files.find((d) => d.id === id)?.name)
              .join(" ↔ ") +
            " · " +
            w(p.relation) +
            " · " +
            points(p.score) +
            "%",
        ),
        refs,
      );
    if (tool === "get_missing_risk_evidence" || tool === "get_risk_coverage")
      return result(
        [
          text("Evidence coverage|ஆதாரங்களின் முழுமை") +
            " · " +
            points(r.coverage) +
            "%",
          ...gaps,
        ],
        refs,
      );
    return result(
      [
        w(r.classification) + " · " + points(r.score) + " / " + r.max,
        ...(tool === "get_risk_factor_breakdown"
          ? r.factors.map(
              (f) => w(f.id) + " · " + points(f.points) + " / " + f.max,
            )
          : []),
        ...claims.map((c) => w(c.reason)),
        text(warning8),
      ],
      refs,
    );
  }
  const findings = m?.findings || [];
  const latest = (id: string) =>
    d.history.find((a) => a.subject === id)?.decision || "PENDING";
  const pending = (id: string) =>
    !["CONFIRMED", "RESOLVED", "DISMISSED"].includes(latest(id));
  switch (tool) {
    case "get_case_summary":
      return result(
        [
          app.ref,
          tr(flows[app.service]?.heading || app.service, ta),
          [app.place?.village, app.place?.survey].filter(Boolean).join(" · "),
          ...Object.values(app.form.answers).filter(Boolean),
          ...findings.map((f) => text(f.title)),
        ],
        findings.flatMap((f) => f.refs),
      );
    case "get_submitted_documents":
      return result(
        (m?.files || d.files).map((f) => f.name + " · " + text(f.state)),
      );
    case "get_extracted_evidence": {
      const pair = params.get("pair") === "1";
      const docs = (m?.files || []).filter(
        (f) => !pair || ["Patta", "sale"].includes(f.kind),
      );
      const refs = docs.flatMap((d) =>
        d.facts.filter(
          (r) =>
            !pair ||
            ["holder", "buyer", "survey", "area", "village", "date"].includes(
              r.key,
            ),
        ),
      );
      return result(
        docs.map(
          (f) =>
            f.name + " · " + f.facts.length + " " + text("readings|வாசிப்புகள்"),
        ),
        refs,
      );
    }
    case "get_transaction_timeline":
      return result(
        (m?.transactions || []).map((v) =>
          [v.date || text("Date unclear|தேதி தெளிவில்லை"), v.type].join(" · "),
        ),
        m?.transactions.flatMap((v) => v.refs),
      );
    case "compare_investigation_versions":
      return result(
        d.current && d.current.version > 1
          ? d.current.memory.changes.map(text)
          : [text("No previous version.|முந்தைய பதிப்பு இல்லை.")],
      );
    case "prepare_report_draft":
      return result(
        [
          m?.draft ||
            text(
              "Run an investigation to prepare a private draft.|தனிப்பட்ட வரைவை உருவாக்க ஆய்வை இயக்கவும்.",
            ),
        ],
        findings.flatMap((f) => f.refs),
      );
    case "prepare_clarification_draft": {
      const f = findings.find(
        (f) =>
          f.request &&
          !f.held &&
          f.reason &&
          pending(f.id) &&
          latest(f.id) !== "EVIDENCE_REQUESTED" &&
          !d.info.questions.some((q) => q.category === f.request),
      );
      return result(
        f
          ? [
              text(
                "Private draft · Officer approval required|தனிப்பட்ட வரைவு · அலுவலர் ஒப்புதல் தேவை",
              ),
              app.ref,
              text(f.title),
              text(f.reason!),
            ]
          : [
              text(
                "No new clarification is proposed.|புதிய விளக்கம் எதுவும் பரிந்துரைக்கப்படவில்லை.",
              ),
            ],
        f?.refs,
      );
    }
    default: {
      const matches = findings.filter((f) =>
        tool === "get_pending_review_decisions"
          ? pending(f.id)
          : tool === "get_missing_evidence"
            ? f.category === "missing" || !!f.request
            : params.get("survey") === "1"
              ? f.category === "survey"
              : true,
      );
      return result(
        matches.map((f) =>
          [text(f.title), text(f.why), text(f.next), text(latest(f.id))].join(
            " · ",
          ),
        ),
        matches.flatMap((f) => f.refs),
      );
    }
  }
}
