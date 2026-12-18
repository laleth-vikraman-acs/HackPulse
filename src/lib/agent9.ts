import { one } from "./db.ts";
import { all, unpack } from "./jobs.ts";
import { stored } from "./ledger9.ts";
import type { Body } from "./types9.ts";
import type { Entry } from "./requests.ts";
import { metres, factors } from "./land-area.ts";
import { cents } from "./intelligence.ts";
import type { Memory } from "./investigation/catalog.ts";
import { hash } from "./investigation/rules.ts";
export function inputs9(aid: string, uid: number, app: Entry) {
  const people = app.place?.id
    ? stored(uid).filter((r) => r.pid === app.place?.id)
    : [];
  const messages = all(
    "SELECT seq,body FROM land_events WHERE aid=? AND kind='participation' ORDER BY seq DESC",
    aid,
  ).map((e) => ({ seq: Number(e.seq), ...(unpack(uid, e.body) as Body) }));
  const survey = ["boundary", "inspection", "plan"].map((kind) => {
    const r = one(
      "SELECT seq,body FROM land_events WHERE aid=? AND kind=? ORDER BY seq DESC LIMIT 1",
      aid,
      kind,
    );
    return r
      ? { seq: Number(r.seq), ...(unpack(uid, r.body) as Body) }
      : undefined;
  });
  return { people, messages, survey };
}
export function review9(
  agent: "family" | "survey",
  m: Memory,
  input: ReturnType<typeof inputs9>,
  app: Entry,
) {
  function add(title: string, why: string, key: string) {
    const id = hash([agent, title, why, key]);
    if (m.findings.some((f) => f.id === id)) return;
    m.findings.push({
      agent,
      id,
      level: "INFORMATION",
      category: agent,
      title,
      why,
      next: "Verify with participants and supporting records before drawing conclusions.|ஆவணங்களைச் சரிபார்க்கவும்.",
      refs: [
        {
          doc: "",
          page: 0,
          key,
          value: why,
          quote: why,
          method: "application",
          confidence: "UNVERIFIED",
        },
      ],
    });
  }
  if (agent === "family") {
    for (const p of input.people) {
      const other = m.family.filter(
        (f) => f.name.trim().toLowerCase() === p.name.trim().toLowerCase(),
      );
      if (other.some((f) => f.relation && !f.relation.startsWith(p.relation)))
        add(
          "Compare relationship descriptions|உறவைச் சரிபார்க்கவும்",
          p.name + " · " + p.relation,
          p.id,
        );
      if (p.objection || !p.participation)
        add(
          "Participation needs review|பங்கேற்பு சரிபார்ப்பு",
          p.name + " · " + (p.objection || "No response"),
          p.id,
        );
      if (!other.length)
        m.family.push({
          name: p.name,
          relation: p.relation,
          status: p.objection ? "DISPUTED" : "CITIZEN_REPORTED",
          refs: [],
        });
    }
    for (const f of m.family)
      if (
        f.refs.length &&
        !input.people.some((p) => p.name === f.name) &&
        !app.form.people.some((p) => p.name === f.name)
      )
        add(
          "Check possible missing participant|விடுபட்டவர் இருக்கலாம்",
          f.name + " · " + f.refs[0].doc,
          "participant",
        );
    for (const e of input.messages)
      if (["Object", "Correction"].includes(e.choice || "") || e.file)
        add(
          "Review participant evidence|பங்கேற்பாளர் ஆதாரம்",
          "#" +
            e.seq +
            " · " +
            e.person +
            " · " +
            e.choice +
            " · " +
            (e.hash || ""),
          "participation",
        );
  } else {
    const [b, i, s] = input.survey;
    const values: [string, number][] = [];
    if (b?.area) values.push(["Draft #" + b.seq, b.area]);
    if (
      i?.visit?.measured &&
      i.geometry === (b?.seq || 0) &&
      ["COMPLETED", "EVIDENCE_SUBMITTED", "REVIEW_REQUIRED"].includes(
        i.visit.state,
      )
    )
      values.push(["Inspection #" + i.seq, i.visit.measured]);
    if (values.length) {
      try {
        if (app.place)
          values.push(["Record", metres(app.place.area, app.place.unit)]);
      } catch {}
      for (const d of m.files)
        for (const f of d.facts)
          if (f.key === "area") {
            const n = cents(f.value);
            if (n !== null)
              values.push([d.id + " p." + f.page, n * factors.cents]);
          }
      for (const [name, n] of values.slice(1))
        if (Math.abs(values[0][1] - n) > 0.01)
          add(
            "Area difference · not a confirmed conflict|பரப்பு வேறுபாடு",
            values[0].join(" · ") +
              " vs " +
              name +
              " · " +
              n.toFixed(2) +
              " m² · Δ " +
              Math.abs(values[0][1] - n).toFixed(2) +
              " m²",
            "measurement",
          );
    }
    if (i?.visit?.discrepancy)
      add(
        "Inspector reported a discrepancy|கள ஆய்வு வேறுபாடு",
        "#" + i.seq + " · " + i.visit.discrepancy,
        "inspection",
      );
    if (s?.proposal)
      add(
        "Partition assumptions|பாகப்பிரிவு கருதுகோள்கள்",
        "#" +
          s.seq +
          " · " +
          (s.plan?.geometry !== (b?.seq || 0)
            ? "Boundary changed"
            : s.proposal.notes.join(" · ") ||
              "Verify access, structures and existing occupation"),
        "proposal",
      );
  }
}
