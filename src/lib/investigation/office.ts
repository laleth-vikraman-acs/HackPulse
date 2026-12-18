import { history8, related } from "./store8";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { one, run, transaction } from "../db";
import { all, pack, unpack } from "../jobs";
import { authorized, listing } from "../applications";
import { communication, reviewChange } from "../hub";
import type { Account } from "../validation";
import { decisions, live, type Run7, type Memory, type Agent } from "./catalog";
import {
  actions,
  manifest,
  currentRun,
  audit,
  create,
  accessible,
  externalAllowed,
  limits,
} from "./engine";
import { labels } from "../requests";
import { hash } from "./rules";

export function department(user: Account) {
  if (user.role !== "department") throw Error();

  const rows = all(
    `SELECT q.aid,a.uid,r.rid,r.version riskVersion,r.summary,q.reviewer,i.id,i.state,i.stage,i.updated,i.version,
(SELECT max(CASE priority WHEN 'URGENT' THEN 3 WHEN 'HIGH' THEN 2 ELSE 1 END) FROM information_requests ir WHERE ir.aid=q.aid AND NOT EXISTS(SELECT 1 FROM information_responses WHERE question=ir.id)) urgency,
(SELECT count(*) FROM information_requests ir WHERE ir.aid=q.aid AND NOT EXISTS(SELECT 1 FROM information_responses WHERE question=ir.id)) pending,
(EXISTS(SELECT 1 FROM land_visits WHERE aid=q.aid) OR EXISTS(SELECT 1 FROM officer_actions WHERE aid=q.aid AND decision='INSPECTION')) inspection,
EXISTS(SELECT 1 FROM notifications n JOIN department_profiles d ON n.uid=d.uid WHERE n.aid=q.aid AND d.login=? AND n.seen=0) unread,
EXISTS(SELECT 1 FROM investigations WHERE aid=q.aid AND stage='report' AND state NOT IN ('FAILED','CANCELLED','RUNNING','VALIDATING')) draft

 FROM review_queue q JOIN applications a ON a.id=q.aid
 LEFT JOIN investigations i ON i.id=(SELECT id FROM investigations WHERE aid=q.aid ORDER BY version DESC LIMIT 1)
 LEFT JOIN risk_assessments r ON r.rid=(SELECT rid FROM risk_assessments WHERE aid=q.aid ORDER BY version DESC LIMIT 1)
 WHERE a.submitted IS NOT NULL AND (q.reviewer IS NULL OR q.reviewer=?)`,
    user.reference,
    user.reference,
  );
  const byCase = new Map(rows.map((r) => [r.aid, r]));
  const resolved = new Set(
    all(
      `SELECT o.aid,o.subject FROM officer_actions o JOIN review_queue q ON q.aid=o.aid
 WHERE (q.reviewer IS NULL OR q.reviewer=?) AND o.decision IN ('DISMISSED','CONFIRMED','RESOLVED')
 AND o.seq=(SELECT max(seq) FROM officer_actions WHERE aid=o.aid AND subject=o.subject)`,
      user.reference,
    ).map((r) => JSON.stringify([r.aid, r.subject])),
  );
  const cases = listing(user)
    .filter((a) => byCase.has(a.id))
    .map((a) => {
      const f = byCase.get(a.id)!;
      const latestRisk = f.summary
        ? {
            ...(unpack(Number(f.uid), f.summary) as ReturnType<
              typeof history8
            >[number]),
            rid: String(f.rid),
            version: Number(f.riskVersion),
          }
        : null;
      const waiting = latestRisk?.open.some(
        (id) => !resolved.has(JSON.stringify([a.id, id])),
      );
      const state = String(f.state || "NOT_STARTED"),
        attention =
          !!a.responses ||
          ["WAITING_FOR_APPROVAL", "PARTIALLY_COMPLETED", "FAILED"].includes(
            state,
          );
      return {
        ...a,
        risk: latestRisk ? { ...latestRisk, waiting: !!waiting } : null,
        reviewer: String(f.reviewer || ""),
        state,
        stage: String(f.stage || ""),
        latest: Math.max(a.updated, Number(f.updated)),
        pending: Number(f.pending),
        inspection: !!f.inspection,
        unread: !!f.unread,
        draft: !!f.draft,
        attention,
        priority:
          f.urgency === 3
            ? "URGENT"
            : attention || f.urgency === 2
              ? "HIGH"
              : "NORMAL",
      };
    });
  const logs = all(
    `SELECT a.ref,a.id aid,l.at,l.summary,l.outcome FROM investigation_log l JOIN investigations i ON l.rid=i.id JOIN applications a ON a.id=i.aid JOIN review_queue q ON q.aid=a.id WHERE q.reviewer=? UNION ALL SELECT a.ref,a.id,e.at,e.event,'' FROM application_events e JOIN applications a ON a.id=e.aid JOIN review_queue q ON q.aid=a.id WHERE (q.reviewer=? OR q.reviewer IS NULL) AND e.event IN ('UNDER_REVIEW','SUBMITTED','RESPONDED','MORE_INFORMATION_REQUIRED','ACCEPTED','REPORT_READY') ORDER BY at DESC LIMIT 40`,
    user.reference,
    user.reference,
  ).map((l) => ({
    aid: String(l.aid),
    ref: String(l.ref),
    at: Number(l.at),
    summary: String(l.summary),
    state: String(l.outcome),
  }));
  const day = 86400000,
    offset = 19800000;
  const first =
    Math.floor((Date.now() + offset) / day) * day - offset - 6 * day;
  const signoffs = all(
    `SELECT l.at FROM investigation_log l JOIN investigations i ON i.id=l.rid JOIN review_queue q ON q.aid=i.aid WHERE q.reviewer=? AND l.tool='officer_control' AND l.outcome='COMPLETED' AND l.at>=?`,
    user.reference,
    first,
  );
  const week = Array.from({ length: 7 }, (_, i) => {
    const at = first + i * day,
      fits = (n: number) => n >= at && n < at + day;
    return {
      at,
      submitted: cases.filter((r) => fits(r.submitted)).length,
      closed: signoffs.filter((l) => fits(Number(l.at))).length,
    };
  });
  const summary = {
    week,
    cases,
    logs,
    online:
      Date.now() - Number(one("SELECT at FROM investigation_worker")?.at) <
      30000,
  };
  return { ...summary, revision: hash([user.reference, summary]) };
}
export function caseStamp(user: Account, aid: string) {
  if (user.role !== "department") throw Error();
  const value = one(
    `SELECT a.updated,a.status,q.reviewer,
 (SELECT max(seq) FROM officer_actions WHERE aid=a.id) action,
 (SELECT max(rowid) FROM application_events WHERE aid=a.id) event,
 (SELECT max(rowid) FROM information_requests WHERE aid=a.id) question,
 (SELECT at FROM investigation_changes WHERE aid=a.id) change,
 i.version,i.updated stamp,i.stage,i.state,i.steps FROM applications a JOIN review_queue q ON q.aid=a.id
 LEFT JOIN investigations i ON i.id=(SELECT id FROM investigations WHERE aid=a.id ORDER BY version DESC LIMIT 1)
 WHERE a.id=? AND a.submitted IS NOT NULL AND (q.reviewer IS NULL OR q.reviewer=?)`,
    aid,
    user.reference,
  );
  if (!value) throw Error();
  return hash(value);
}
export function detail(user: Account, aid: string, version = 0) {
  if (user.role !== "department") throw Error();
  const a = authorized(user, aid);
  if (!a) throw Error();
  const stamp = caseStamp(user, aid),
    uid = Number(a.uid),
    versions = all(
      "SELECT version,state,created FROM investigations WHERE aid=? ORDER BY version DESC",
      aid,
    ).map((v) => ({
      version: Number(v.version),
      state: String(v.state),
      at: Number(v.created),
    }));
  const row = version
    ? one(
        "SELECT * FROM investigations WHERE aid=? AND version=?",
        aid,
        version,
      )
    : currentRun(aid);
  if (version && !row) throw Error();
  const current = row
    ? ({
        ...row,
        memory: unpack(uid, row.memory),
        logs: all(
          "SELECT * FROM investigation_log WHERE rid=? ORDER BY seq",
          String(row.id),
        ),
      } as Run7)
    : null;
  if (current?.memory.risk) current.memory.risk.cache = [];
  const history = actions(aid, uid);
  const checked = current?.memory.findings.every((f) =>
    ["CONFIRMED", "RESOLVED", "DISMISSED"].includes(
      history.find((a) => a.subject === f.id)?.decision || "",
    ),
  );
  const info = communication(user, aid);
  const required = ["details", "documents"];
  if (history.some((a) => a.decision === "REFERRED_TO_SPECIALIST"))
    required.push("specialist");
  if (history.some((a) => a.decision === "INSPECTION"))
    required.push("inspection");
  const missing = required.filter(
    (k) =>
      !history.some(
        (a) =>
          a.subject === k && a.decision === "CHECKED" && a.rid === current?.id,
      ),
  );
  const stale =
    !!current &&
    history.some(
      (a) =>
        ["CORRECTED", "UNREADABLE", "CONFIRMED"].includes(a.decision) &&
        a.subject.includes(":") &&
        a.at >= current.created,
    );
  const ready = !!(
    current &&
    !missing.length &&
    !stale &&
    current.memory.draft &&
    checked &&
    (!current.memory.risk ||
      current.memory.risk.claims.every(
        (c) =>
          !c.points ||
          c.suppressed ||
          ["CONFIRMED", "DISMISSED", "RESOLVED"].includes(
            history.find((a) => a.subject === c.id)?.decision || "",
          ),
      )) &&
    info.questions.every((q) => q.accepted) &&
    !one("SELECT aid FROM investigation_changes WHERE aid=?", aid) &&
    current.version === versions[0].version &&
    [
      "REVIEW_REQUIRED",
      "WAITING_FOR_APPROVAL",
      "WAITING_FOR_EVIDENCE",
    ].includes(current.state)
  );
  return {
    stamp,
    current: current
      ? {
          id: current.id,
          officer: current.officer,
          version: current.version,
          created: current.created,
          updated: current.updated,
          state: current.state,
          mode: current.mode,
          stage: current.stage,
          steps: current.steps,
          retries: current.retries,
          memory: current.memory,
          logs: current.logs,
        }
      : null,
    versions,
    history,
    assessments: history8(aid, uid),
    related: current ? related(current.id, user.reference) : [],
    info,
    ready,
    missing,
    stale,
    files: manifest(aid, uid),
    model: externalAllowed(uid),
  };
}
export type Department = ReturnType<typeof department>;
export type Detail = ReturnType<typeof detail>;
const schema = z.object({
  aid: z.uuid(),
  action: z.enum([
    "start",
    "pause",
    "resume",
    "cancel",
    "retry",
    "decision",
    "approve",
    "draft",
    "read",
    "correct",
    "check",
    "finish",
    "inspect",
    "riskReview",
    "riskRequest",
  ]),
  rid: z.uuid().or(z.literal("")).default(""),
  subject: z.string().max(200).default(""),
  reason: z.string().trim().max(1200).default(""),
  value: z.string().trim().max(100000).default(""),
  model: z.boolean().default(false),
  priority: z
    .enum(["NORMAL", "HIGH", "URGENT", "INFORMATION"])
    .default("NORMAL"),
  deadline: z.string().default(""),
});
export function command(user: Account, input: unknown) {
  const x = schema.parse(input),
    { aid, action, subject, reason, value } = x,
    now = Date.now();
  if (user.role !== "department") throw Error();
  return transaction(() => {
    if (!authorized(user, aid)) throw Error();
    if (action === "read") {
      run(
        "UPDATE notifications SET seen=1 WHERE aid=? AND uid=(SELECT uid FROM department_profiles WHERE login=?)",
        aid,
        user.reference,
      );
      return;
    }
    const { uid } = accessible(aid, user.reference),
      r = currentRun(aid);
    if ((r?.id || "") !== x.rid) throw Error();
    if (action === "start") {
      create(aid, user.reference, "manual", x.model);
      return;
    }
    const rid = String(r?.id || ""),
      state = String(r?.state),
      m: Memory = r ? unpack(uid, r.memory) : null;
    const record = (decision: string, content = value, key = subject) => {
      const previous = one(
        "SELECT decision FROM officer_actions WHERE aid=? AND subject=? ORDER BY seq DESC LIMIT 1",
        aid,
        subject,
      );
      run(
        "INSERT INTO officer_actions(aid,rid,subject,officer,prior,decision,at,payload) VALUES(?,?,?,?,?,?,?,?)",
        aid,
        rid || null,
        key,
        user.reference,
        String(previous?.decision || "PENDING"),
        decision,
        now,
        pack(uid, { reason, value: content }),
      );
      if (r)
        audit(
          rid,
          "master",
          "officer_review",
          decision,
          "Officer action · " + decision + "|அலுவலர் முடிவு · " + decision,
        );
    };
    if (
      action === "check" &&
      ["details", "documents", "specialist", "inspection"].includes(subject)
    ) {
      record("CHECKED");
      return;
    }
    if (action === "correct") {
      const [doc, key, index] = subject.split(":");
      if (!reason || !manifest(aid, uid).some((d) => d.id === doc))
        throw Error();
      if (key === "quality" && subject === doc + ":quality")
        record("UNREADABLE");
      else if (
        key === "kind" &&
        subject === doc + ":kind" &&
        Object.hasOwn(labels, value)
      )
        record("CONFIRMED");
      else {
        const d = m?.files.find((d) => d.id === doc),
          f = d?.facts.filter((f) => f.page === Number(key))[Number(index)];
        if (
          !f ||
          subject !== [doc, key, index].join(":") ||
          !value ||
          value.length > 300
        )
          throw Error();
        record("CORRECTED", value, subject + ":" + hash(f.quote));
      }
      return;
    }
    if (!r) throw Error();
    let next = "";
    if (action === "pause" && live.includes(state)) next = "PAUSED";
    else if (action === "resume" && state === "PAUSED") next = "RUNNING";
    else if (action === "cancel" && [...live, "PAUSED"].includes(state))
      next = "CANCELLED";
    else if (
      action === "retry" &&
      state === "FAILED" &&
      Number(r.retries) < limits.retries
    )
      next = "RUNNING";
    else if (action === "finish" && detail(user, aid).ready) next = "COMPLETED";
    else if (
      live.includes(state) ||
      ["PAUSED", "CANCELLED", "FAILED", "COMPLETED"].includes(state)
    )
      throw Error();
    else if (action === "riskReview" && m.risk && reason) {
      const risk = m.risk;
      const allowed = risk.claims.some((c) => c.id === subject)
        ? [
            "CONFIRMED",
            "DISMISSED",
            "NEEDS_RECHECK",
            "RESOLVED",
            "REFERRED_TO_SPECIALIST",
            "INSPECTION",
          ]
        : risk.pairs.some((p) => "copy-" + p.id === subject)
          ? ["CONFIRMED", "DISMISSED", "NEEDS_RECHECK"]
          : risk.pairs.some((p) => "parcel-" + p.id === subject) ||
              related(rid, user.reference).some((r) => r.token === subject)
            ? ["MATCHED", "REJECTED"]
            : [];
      if (!allowed.includes(value)) throw Error();
      record(value, "");
      return;
    } else if (
      action === "riskRequest" &&
      m.risk &&
      reason &&
      ["EC", "FMB", "sale"].includes(value)
    ) {
      const id = randomUUID();
      if (
        Number(
          one(
            "SELECT count(*) n FROM information_requests WHERE aid=? AND category=?",
            aid,
            value,
          )?.n,
        ) >= limits.requests
      )
        throw Error();
      reviewChange(user, {
        action: "request",
        id,
        aid,
        kind: "additional",
        category: value,
        reason:
          "Additional details are needed to clarify the submitted records. / சமர்ப்பித்த பதிவுகளுக்கு கூடுதல் விவரங்கள் தேவை.",
        instructions:
          "Please share the available record or explain an alternative. / கிடைக்கும் பதிவை பகிரவும் அல்லது மாற்று ஆதாரத்தை விளக்கவும்.",
        priority: x.priority,
        deadline: "",
      });
      record("EVIDENCE_REQUESTED", value, "request-" + id);
      next = "WAITING_FOR_EVIDENCE";
    } else if (action === "draft" && value && m.draft) {
      record("EDITED");
      return;
    } else {
      const f = m.findings.find((v) => v.id === subject);
      if (!f || !reason) throw Error();
      if (action === "decision") {
        const d = z.enum(decisions).parse(value);
        if (d === "EVIDENCE_REQUESTED") throw Error();
        record(d, "");
        return;
      }
      if (action === "inspect" && f.category === "survey") {
        record("INSPECTION");
        return;
      }
      if (
        action !== "approve" ||
        !f.request ||
        f.held ||
        !value ||
        value.length > 1200
      )
        throw Error();
      const prior = one(
        "SELECT decision FROM officer_actions WHERE aid=? AND subject=? ORDER BY seq DESC LIMIT 1",
        aid,
        subject,
      );
      if (
        ["DISMISSED", "RESOLVED", "EVIDENCE_REQUESTED"].includes(
          String(prior?.decision),
        )
      )
        throw Error();
      if (
        Number(
          one(
            "SELECT count(*) n FROM information_requests WHERE aid=? AND category=?",
            aid,
            f.request,
          )?.n,
        ) >= limits.requests
      )
        throw Error();
      const id = randomUUID();
      reviewChange(user, {
        action: "request",
        id,
        aid,
        kind: f.category === "document" ? "clearer" : "additional",
        category: f.request,
        reason,
        instructions: value,
        priority: x.priority,
        deadline: x.deadline,
      });
      run("INSERT INTO investigation_requests VALUES(?,?,?)", id, rid, subject);
      record("EVIDENCE_REQUESTED");
      next = "WAITING_FOR_EVIDENCE";
    }
    run(
      "UPDATE investigations SET state=?,lease=NULL,expires=NULL,deadline=?,updated=?,retries=retries+? WHERE id=?",
      next,
      now + limits.seconds * 1000,
      now,
      +(action === "retry"),
      rid,
    );
    audit(rid, r.stage as Agent, "officer_control", next, next);
  });
}
