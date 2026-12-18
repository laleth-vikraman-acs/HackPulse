import { database, one, run, transaction } from "./db";
import type { Account } from "./validation";
import { findService } from "@/config/services";
import { directory, match } from "./locations";
import { demoEnabled, fictional } from "./demo";
import {
  identity,
  validate,
  dataSchema,
  type Property,
  type Land,
} from "./property";
import { z } from "zod";
export function owner(user: Account) {
  if (user.role !== "citizen") throw Error("denied");
  const row = one(
    "SELECT uid FROM citizen_profiles WHERE reference=?",
    user.reference,
  );
  if (!row) throw Error("denied");
  return Number(row.uid);
}
const readDirectory = (demo: boolean) =>
  directory(
    database()
      .prepare("SELECT metadata FROM location_imports")
      .all()
      .map((x) => JSON.parse(String(x.metadata))),
    demo,
  );
// Only public metadata. Import scripts commit from a different SQLite connection.
let directoryCache:
  | { rev: number; demo: boolean; data: ReturnType<typeof directory> }
  | undefined;
export function catalog() {
  const rev = Number(one("PRAGMA data_version")?.data_version),
    demo = demoEnabled();
  if (
    !directoryCache ||
    directoryCache.rev !== rev ||
    directoryCache.demo !== demo
  )
    directoryCache = { rev, demo, data: readDirectory(demo) };
  return directoryCache.data;
}
export function property(uid: number, id: string) {
  const row = one(
    "SELECT *, (SELECT count(application) FROM property_services WHERE pid=properties.id) links FROM properties WHERE id=? AND uid=?",
    id,
    uid,
  );
  if (!row) return null;
  const docs = database()
    .prepare(
      "SELECT id,kind,mime,records,created FROM property_documents WHERE pid=? AND uid=? AND active=1 ORDER BY created",
    )
    .all(id, uid)
    .map((d) => ({ ...d, records: JSON.parse(String(d.records)) }));
  return {
    id,
    ref: "ENT-PRP-" + String(row.seq).padStart(6, "0"),
    state: row.state,
    service: row.service,
    version: row.version,
    step: row.step,
    updated: row.updated,
    links: row.links,
    data: JSON.parse(String(row.details)),
    demo: JSON.parse(String(row.demo)),
    docs,
  } as Property;
}
export function allProperties(uid: number) {
  return database()
    .prepare("SELECT id FROM properties WHERE uid=? ORDER BY updated DESC")
    .all(uid)
    .map((r) => property(uid, String(r.id))!);
}
export function owned(uid: number, id: string, version: number) {
  const p = property(uid, id);
  if (!p) throw Error("missing");
  if (p.version !== version) throw Error("stale");
  return p;
}
export function log(pid: string, event: string) {
  run("INSERT INTO property_events VALUES(?,?,?)", pid, event, Date.now());
}
const write = z.object({
  action: z.enum([
    "draft",
    "advance",
    "confirm",
    "archive",
    "restore",
    "link",
    "remove",
  ]),
  id: z.uuid(),
  version: z.number().int().min(0),
  service: z.string().nullable(),
  step: z.number().int().min(1).max(4).optional(),
  data: dataSchema.optional(),
  doc: z.uuid().optional(),
});
function canonical(d: Land) {
  const rows = catalog();
  let parent = "tn";
  const ids: string[] = [];
  for (const key of ["district", "taluk", "village"] as const) {
    const place = match(rows, parent, d[key]);
    if (place) {
      d[key] = place.en;
      parent = place.id;
      ids.push(parent);
    } else {
      if (!d.manual && d[key]) throw Error("place");
      parent = "";
    }
  }
  return ids;
}
function fixtures(d: Land) {
  if (
    !demoEnabled() ||
    d.village !== "Kovilpalayam" ||
    d.district !== "Coimbatore" ||
    d.taluk !== "Annur" ||
    !d.number
  )
    return [];
  const candidates = database()
    .prepare("SELECT sub FROM demo_catalog WHERE number=?")
    .all(d.number);
  if (!d.sub && candidates.length > 1) throw Error("multiple");
  return candidates.some((v) => v.sub === d.sub)
    ? fictional(d.number, d.sub)
    : [];
}
function link(id: string, service: string) {
  run(
    "INSERT INTO property_services(pid,service,opened) VALUES(?,?,?) ON CONFLICT(pid,service) DO UPDATE SET opened=excluded.opened",
    id,
    service,
    Date.now(),
  );
}
export function save(uid: number, input: unknown) {
  const {
    action,
    id,
    version,
    data,
    step = 1,
    doc,
    service,
  } = write.parse(input);
  if (service !== null && !findService(service)) throw Error("invalid");
  return transaction(() => {
    const old = version ? owned(uid, id, version) : null;
    if (
      !old &&
      ((action !== "draft" && action !== "advance") ||
        one("SELECT 1 FROM properties WHERE id=?", id))
    )
      throw Error("stale");
    if (old?.state === "archived" && action !== "restore")
      throw Error("invalid");
    if (action === "link") {
      if (!service || old?.state !== "saved") throw Error("invalid");
      link(id, service);
    } else if (action === "archive" || action === "restore") {
      if (!old || (action === "restore" && old.state !== "archived"))
        throw Error("invalid");
      const state =
        action === "archive" ? "archived" : old.step === 5 ? "saved" : "draft";
      run(
        "UPDATE properties SET state=?,version=version+1,updated=? WHERE id=? AND uid=?",
        state,
        Date.now(),
        id,
        uid,
      );
    } else if (action === "remove") {
      if (
        !doc ||
        !run(
          "UPDATE property_documents SET active=0 WHERE id=? AND uid=? AND pid=? AND active=1",
          doc,
          uid,
          id,
        ).changes
      )
        throw Error("missing");
      run(
        "UPDATE properties SET version=version+1,updated=? WHERE uid=? AND id=?",
        Date.now(),
        uid,
        id,
      );
    } else {
      if (!data) throw Error("invalid");
      const next = action === "confirm" ? 5 : step;
      const d = validate(data, action === "draft" ? 1 : next);
      const locations = canonical(d);
      const key = d.number && d.village ? identity(d) : null;
      if (
        key &&
        one(
          "SELECT 1 FROM properties WHERE uid=? AND identity=? AND id<>? AND state!='archived'",
          uid,
          key,
          id,
        )
      )
        throw Error("duplicate");
      const demo =
        action === "draft" && old && identity(old.data) === identity(d)
          ? old.demo
          : next >= 2
            ? fixtures(d)
            : [];
      const state = next === 5 ? "saved" : "draft";
      if (
        old &&
        identity({ ...old.data, interest: "" }) !==
          identity({ ...d, interest: "" }) &&
        (old.data.number || old.data.village)
      ) {
        run(
          "UPDATE property_documents SET active=0 WHERE uid=? AND pid=?",
          uid,
          id,
        );
        run(
          "DELETE FROM property_services WHERE pid=? AND application IS NULL",
          id,
        );
      }
      const values = [
        state,
        key,
        next,
        version + 1,
        service,
        JSON.stringify({ ...d, locationIds: locations }),
        JSON.stringify(demo),
        Date.now(),
        id,
        uid,
      ] as const;
      if (old)
        run(
          "UPDATE properties SET state=?,identity=?,step=?,version=?,service=?,details=?,demo=?,updated=? WHERE id=? AND uid=?",
          ...values,
        );
      else
        run(
          "INSERT INTO properties(state,identity,step,version,service,details,demo,updated,id,uid) VALUES(?,?,?,?,?,?,?,?,?,?)",
          ...values,
        );
      if (state === "saved") {
        if (d.verdict !== "correct")
          run(
            "INSERT INTO property_disputes VALUES(?,?,?,?,?,?)",
            id,
            d.verdict,
            JSON.stringify(d.affected),
            d.note,
            JSON.stringify({
              ...d,
              demo,
              docs: property(uid, id)?.docs.map((x) => x.id),
            }),
            Date.now(),
          );
        if (service) link(id, service);
      }
    }
    log(id, action);
    return property(uid, id);
  });
}
