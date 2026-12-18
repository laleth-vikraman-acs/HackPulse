import { one, run } from "../db.ts";
import { all, pack, unpack } from "../jobs.ts";
import { config, type Assessment } from "./risk.ts";
import { matchParcel } from "./similarity.ts";
import { hash } from "./rules.ts";
import type { Entry } from "../requests.ts";

export function briefRisk(r: Assessment) {
  return {
    score: r.score,
    coverage: r.coverage,
    max: r.max,
    classification: r.classification,
    priority: r.priority.length,
    at: r.at,
    config: r.version,
    types: [
      ...new Set(
        r.claims.filter((c) => c.points && !c.suppressed).map((c) => c.factor),
      ),
    ],
    open: r.claims.filter((c) => c.points && !c.suppressed).map((c) => c.id),
    copies: r.pairs.filter(
      (p) => p.relation === "CONFLICTING_COPY" && p.decision !== "DISMISSED",
    ).length,
    competing: r.claims.some(
      (c) =>
        c.factor === "TRANSACTION_CONFLICT" && c.points >= 15 && !c.suppressed,
    ),
    changes: r.changes,
  };
}
export function history8(aid: string, uid: number, latest = false) {
  return all(
    "SELECT rid,version,summary FROM risk_assessments WHERE aid=? ORDER BY version DESC" +
      (latest ? " LIMIT 1" : ""),
    aid,
  ).map((r) => ({
    ...(unpack(uid, r.summary) as ReturnType<typeof briefRisk>),
    rid: String(r.rid),
    version: Number(r.version),
  }));
}
export function related(rid: string, officer: string) {
  return all(
    "SELECT m.token,m.kind FROM risk_matches m JOIN review_queue q ON q.aid=m.other JOIN applications a ON a.id=q.aid WHERE m.rid=? AND a.submitted IS NOT NULL AND (q.reviewer IS NULL OR q.reviewer=?)",
    rid,
    officer,
  ).map((v) => ({ token: String(v.token), kind: String(v.kind) }));
}
export function persistRisk(
  j: { id: string; aid: string; version: number; officer: string },
  uid: number,
  app: Entry,
  r: Assessment,
) {
  run(
    "INSERT OR IGNORE INTO risk_config VALUES(?,?)",
    config.version,
    JSON.stringify(config),
  );
  if (
    one("SELECT settings FROM risk_config WHERE version=?", config.version)
      ?.settings !== JSON.stringify(config)
  )
    throw Error("policy");
  run(
    "INSERT INTO risk_assessments VALUES(?,?,?,?,?,?)",
    j.id,
    j.aid,
    j.version,
    r.at,
    config.version,
    pack(uid, briefRisk(r)),
  );
  if (!app.place) return;
  const candidates = all(
    "SELECT a.id,a.place FROM applications a JOIN review_queue q ON q.aid=a.id WHERE a.submitted IS NOT NULL AND a.id<>? AND a.place IS NOT NULL AND (q.reviewer IS NULL OR q.reviewer=?)",
    j.aid,
    j.officer,
  );
  for (const candidate of candidates) {
    const place = JSON.parse(String(candidate.place));
    if (!place) continue;
    const kind = matchParcel(app.place, place);
    if (
      [
        "EXACT_PARCEL_MATCH",
        "RELATED_SUBDIVISION",
        "HISTORICAL_REFERENCE_MATCH",
        "POSSIBLE_PARCEL_MATCH",
      ].includes(kind)
    )
      run(
        "INSERT INTO risk_matches VALUES(?,?,?,?)",
        j.id,
        String(candidate.id),
        "related-" + hash([j.aid, candidate.id, place]),
        kind,
      );
  }
  run(
    "INSERT INTO investigation_log(rid,agent,tool,outcome,elapsed,at,summary) VALUES(?, 'risk','find_related_authorized_cases','COMPLETED',0,?,'Scoped submitted parcel check|அனுமதிக்கப்பட்ட நிலப் பதிவுகள் ஆய்வு')",
    j.id,
    Date.now(),
  );
}
