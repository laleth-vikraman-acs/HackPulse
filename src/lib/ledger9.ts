import { one, run } from "./db.ts";
import { all, pack, unpack } from "./jobs.ts";
import type { Person } from "./kin9.ts";
export const stored = (uid: number): Person[] =>
  all("SELECT details FROM citizen_family WHERE uid=?", uid).map((r) =>
    unpack(uid, r.details),
  );
export function wake(aid: string, cause: string) {
  if (one("SELECT 1 FROM investigations WHERE aid=?", aid))
    run(
      "INSERT OR REPLACE INTO investigation_changes VALUES(?,?,?)",
      aid,
      cause,
      Date.now(),
    );
}
export function record(
  uid: number,
  aid: string,
  actor: string,
  kind: string,
  body: unknown,
  trigger = true,
) {
  const seq = Number(
    run(
      "INSERT INTO land_events(aid,kind,actor,at,body) VALUES(?,?,?,?,?)",
      aid,
      kind,
      actor,
      Date.now(),
      pack(uid, body),
    ).lastInsertRowid,
  );
  if (trigger) wake(aid, kind);
  return seq;
}
export function familyChanged(uid: number, pid: string, actor: string) {
  if (!pid) return;
  for (const a of all(
    "SELECT id FROM applications WHERE uid=? AND pid=? AND submitted IS NOT NULL AND status NOT IN ('CLOSED','REPORT_READY')",
    uid,
    pid,
  ))
    record(
      uid,
      String(a.id),
      actor,
      "family",
      stored(uid).filter((p) => p.pid === pid),
    );
}
