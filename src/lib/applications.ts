import { queue } from "./jobs";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { one, run, database, transaction } from "./db";
import { owner, property } from "./properties";
import { measurement, sources, reference } from "./property";
import {
  flows,
  visible,
  formSchema,
  checkAnswers,
  ready,
  checklist,
  labels,
  type Form,
  type Entry,
  type Place,
  type Doc,
} from "./requests";
import { seal, unseal } from "./seal";
import { inspect, limit } from "./files";
import type { Account } from "./validation";
const json = JSON.stringify;
const parse = (v: unknown) => JSON.parse(String(v));
export function locationInfo(uid: number, pid: string): Place {
  const p = property(uid, pid);
  if (!p || p.state !== "saved") throw Error("property");
  const d = p.data,
    m = measurement(p);
  return {
    id: p.id,
    ref: p.ref,
    version: p.version,
    district: d.district,
    taluk: d.taluk,
    village: d.village,
    survey: reference(d),
    area: m?.area || "",
    unit: m?.unit || "",
    role: d.role,
    holder:
      d.holderName || sources(p).find((x) => x.holderName)?.holderName || "",
    source: p.demo.length ? "demo" : p.docs.length ? "records" : "manual",
  };
}
export function library(uid: number, aid: string) {
  const meta = new Map<string, Form["links"][number]>();
  for (const r of database()
    .prepare(
      "SELECT form FROM applications WHERE uid=? AND service='unified-land-dashboard' ORDER BY updated",
    )
    .all(uid)) {
    for (const l of (parse(r.form) as Form).links) meta.set(l.id, l);
  }
  return database()
    .prepare(
      `SELECT id,name,kind,mime,size,quality,pid,origin,created FROM evidence WHERE uid=?
UNION ALL SELECT id,coalesce(filename,kind),kind,mime,length(bytes)-28*sealed,quality,pid,'property',created FROM property_documents WHERE uid=? AND (active=1 OR id IN (SELECT doc FROM application_documents WHERE aid=?)) ORDER BY created DESC`,
    )
    .all(uid, uid, aid)
    .map(
      (d) =>
        ({
          ...d,
          meta: meta.get(String(d.id)),
          quality: parse(d.quality) || { grade: "unknown", pages: 1 },
        }) as Doc,
    );
}
export function original(uid: number, id: string) {
  const r =
    one(
      "SELECT bytes,hash,mime,1 sealed FROM evidence WHERE uid=? AND id=?",
      uid,
      id,
    ) ||
    one(
      "SELECT bytes,hash,mime,sealed FROM property_documents WHERE uid=? AND id=?",
      uid,
      id,
    );
  if (!r) throw Error("file");
  return { bytes: unseal(r, uid), mime: String(r.mime) };
}
function profile(uid: number) {
  const u = one(
    "SELECT name,mobile,email,language FROM users JOIN citizen_profiles ON uid=id WHERE id=?",
    uid,
  )!;
  return {
    name: String(u.name),
    mobile: String(u.mobile),
    email: String(u.email || ""),
    language: u.language === "ta" ? ("ta" as const) : ("en" as const),
  };
}
export function event(
  id: string,
  event: string,
  user: Account,
  doc: string | null = null,
) {
  run(
    "INSERT INTO application_events VALUES(?,?,?,?,?)",
    id,
    event,
    user.reference,
    Date.now(),
    doc,
  );
}
function notice(uid: number, id: string, status: string) {
  run(
    "INSERT INTO notifications(uid,aid,event,at) VALUES(?,?,?,?)",
    uid,
    id,
    status,
    Date.now(),
  );
}
export function authorized(user: Account, id: string) {
  return user.role === "citizen"
    ? one("SELECT * FROM applications WHERE id=? AND uid=?", id, owner(user))
    : one(
        "SELECT a.* FROM applications a JOIN review_queue q ON q.aid=a.id WHERE a.id=? AND submitted IS NOT NULL AND (q.reviewer IS NULL OR q.reviewer=?)",
        id,
        user.reference,
      );
}
export function entry(user: Account, id: string): Entry | null {
  const r = authorized(user, id);
  if (!r) return null;
  const uid = Number(r.uid);
  const data = r.snapshot
    ? parse(r.snapshot)
    : {
        form: parse(r.form),
        place: parse(r.place),
        profile: profile(uid),
        docs: library(uid, id),
      };
  const history = database()
    .prepare(
      "SELECT event,at,CASE WHEN actor='system' THEN actor ELSE '' END actor FROM application_events WHERE aid=? AND event IN ('DRAFT','SUBMITTED','UNDER_REVIEW','MORE_INFORMATION_REQUIRED','RESPONDED','ACCEPTED','REPORT_READY','COMPLETED','PARTIALLY_COMPLETED','FAILED','upload','CLOSED') ORDER BY at",
    )
    .all(id)
    .map((h) => ({ ...h }));
  return {
    ...data,
    id,
    history,
    service: r.service,
    version: r.version,
    status: r.status,
    ref: r.ref || "",
    updated: r.updated,
    submitted: r.submitted,
  };
}
export type Summary = Pick<
  Entry,
  "id" | "ref" | "status" | "updated" | "service" | "submitted" | "place"
> & {
  name: string;
  count: number;
  missing: number;
  responses: number;
  created: number;
};
export function listing(user: Account) {
  const dept = user.role === "department";
  return database()
    .prepare(
      `SELECT (SELECT min(at) FROM application_events WHERE aid=a.id AND event='DRAFT') created,(SELECT count(*) FROM information_requests i JOIN information_responses ir ON ir.question=i.id WHERE i.aid=a.id AND i.accepted IS NULL) responses,a.id,a.ref,a.status,a.updated,a.service,a.submitted,a.place,coalesce(json_extract(snapshot,'$.profile.name'),(SELECT name FROM citizen_profiles WHERE uid=a.uid)) name,(SELECT count(distinct doc) FROM application_documents WHERE aid=a.id) count,(SELECT count(*) FROM json_each(a.form,'$.missing')) missing FROM applications a ` +
        (dept
          ? "JOIN review_queue q ON a.id=q.aid WHERE submitted IS NOT NULL AND (reviewer IS NULL OR reviewer=?)"
          : "WHERE uid=?") +
        " ORDER BY a.updated DESC" + (dept ? ",q.seq ASC" : ""),
    )
    .all(dept ? user.reference : owner(user))
    .map((r) => ({ ...r, place: parse(r.place) }) as Summary);
}
const schema = z.object({
  action: z.enum(["start", "save", "submit", "review", "change"]),
  id: z.uuid(),
  service: z.string().optional(),
  pid: z.uuid().nullable().optional(),
  version: z.number().int().optional(),
  form: formSchema.optional(),
  consent: z.boolean().optional(),
});
export function mutate(user: Account, body: unknown) {
  const { action, id, service, pid, version, form, consent } =
    schema.parse(body);
  return transaction(() => {
    const now = Date.now(),
      r = authorized(user, id);
    if (action === "review") {
      if (user.role !== "department" || !r || r.status !== "SUBMITTED")
        throw Error("denied");
      run(
        "UPDATE review_queue SET reviewer=?,started=? WHERE aid=?",
        user.reference,
        now,
        id,
      );
      run(
        "UPDATE applications SET status='UNDER_REVIEW',updated=? WHERE id=?",
        now,
        id,
      );
      event(id, "UNDER_REVIEW", user);
      notice(Number(r.uid), id, "UNDER_REVIEW");
      return { id };
    }
    const uid = owner(user);
    if (action === "start") {
      if (
        !service ||
        !Object.hasOwn(flows, service) ||
        (!pid && flows[service].property)
      )
        throw Error("property");
      if (r) return { id };
      const place = pid ? locationInfo(uid, pid) : null,
        p = profile(uid);
      const initial: Form = {
        answers: {},
        links: [],
        missing: {},
        people: [],
        step: 2,
        language: p.language,
        email: p.email,
        readable: false,
      };
      const a = initial.answers;
      if (service === "document-assistant")
        a.language = p.language === "ta" ? "Tamil" : "English";
      if (place) {
        if (service === "inheritance-name-update") {
          a.holder = place.holder;
          a.relation = place.role;
        }
        if (
          ["boundary-verification", "partition-planner"].includes(service) &&
          place.area
        ) {
          a.area = place.area;
          a.areaUnit = place.unit;
        }
      }
      run(
        "INSERT INTO applications(id,uid,pid,service,status,version,form,place,updated) VALUES(?,?,?,?,'DRAFT',1,?,?,?)",
        id,
        uid,
        pid || null,
        service,
        json(initial),
        json(place),
        now,
      );
      event(id, "DRAFT", user);
      return { id };
    }
    if (!r) throw Error("denied");
    if (r.submitted && action === "submit") return { id, ref: r.ref };
    if (r.submitted || r.version !== version) throw Error("stale");
    const code = String(r.service);
    if (action === "change") {
      if (!pid && flows[code].property) throw Error("property");
      const place = pid ? locationInfo(uid, pid) : null;
      run(
        "UPDATE applications SET pid=?,place=?,version=version+1,updated=? WHERE id=?",
        pid || null,
        json(place),
        now,
        id,
      );
      event(id, "change", user);
      return { id };
    }
    if (!form) throw Error("invalid");
    const docs = library(uid, id),
      old = parse(r.form) as Form;
    const selected = docs.filter((d) => form.links.some((l) => l.id === d.id));
    if (form.links.some((l) => !selected.some((d) => d.id === l.id)))
      throw Error("denied");
    if (
      selected.reduce((n, d) => n + d.size, 0) >
      limit("REQUEST_MB", 100) * 1048576
    )
      throw Error("limit");
    checkAnswers(code, form, false);
    const place = parse(r.place);
    if (code === "inheritance-name-update" && action === "submit")
      for (const k of ["death", "heir"])
        if (
          form.answers[k] === "No" &&
          !form.missing[k] &&
          !form.links.some((l) => l.kind === k)
        )
          throw Error("missing");
    run("DELETE FROM application_documents WHERE aid=?", id);
    for (const l of form.links) {
      run("INSERT INTO application_documents VALUES(?,?,?)", id, l.id, l.kind);
      if (!old.links.some((o) => o.id === l.id && o.kind === l.kind))
        event(id, "link", user, l.id);
    }
    for (const l of old.links)
      if (!form.links.some((o) => o.id === l.id && o.kind === l.kind))
        event(id, "remove", user, l.id);
    run(
      "UPDATE applications SET form=?,version=version+1,updated=? WHERE id=?",
      json(form),
      now,
      id,
    );
    if (action === "save")
      return { id, version: Number(version) + 1, updated: now };
    if (!consent || form.step !== 4) throw Error("consent");
    ready(code, form);
    if (place && locationInfo(uid, place.id).version !== place.version)
      throw Error("property");
    for (const doc of selected) original(uid, doc.id);
    const requirements = checklist(code, form, place, docs).map(
      ({ kind, reason, level }) => ({ kind, reason, level }),
    );
    const { name, mobile } = profile(uid);
    const visibleAnswers = Object.fromEntries(
      visible(flows[code].fields, form.answers)
        .flatMap((field) => [field.key, field.key + "Unit"])
        .filter((k) => Object.hasOwn(form.answers, k))
        .map((k) => [k, form.answers[k]]),
    );
    const snapshot = json({
      place,
      form: { ...form, answers: visibleAnswers },
      requirements,
      consent,
      profile: { name, mobile },
      docs: selected.map((d) => ({ ...d, meta: undefined })),
    });
    const seq = run(
      "INSERT INTO review_queue(aid) VALUES(?)",
      id,
    ).lastInsertRowid;
    const ref =
      "ENT-" +
      new Date(now).getUTCFullYear() +
      "-" +
      String(seq).padStart(6, "0");
    run(
      "UPDATE applications SET status='SUBMITTED',ref=?,submitted=?,snapshot=? WHERE id=?",
      ref,
      now,
      snapshot,
      id,
    );
    if (place)
      run(
        "INSERT INTO property_services VALUES(?,?,?,?) ON CONFLICT(pid,service) DO UPDATE SET application=excluded.application",
        place.id,
        code,
        now,
        id,
      );
    event(id, "SUBMITTED", user);
    notice(uid, id, "SUBMITTED");
    return { id, ref };
  });
}
export async function upload(user: Account, data: FormData) {
  const uid = owner(user),
    id = String(data.get("id")),
    kind = String(data.get("kind")),
    previous = String(data.get("previous") || ""),
    file = data.get("file"),
    vault = id === "vault";
  const r = vault ? { submitted: null, pid: null } : authorized(user, id);
  if (
    !r ||
    r.submitted ||
    !Object.hasOwn(labels, kind) ||
    !(file instanceof File)
  )
    throw Error("file");
  const result = await inspect(file, kind).catch((e) => {
    throw Error(e.message === "password" ? "password" : "file");
  });
  return transaction(() => {
    const app = vault ? r : authorized(user, id);
    if (!app || app.submitted || app.pid !== r.pid) throw Error("stale");
    const existing = one(
      "SELECT id FROM evidence WHERE uid=? AND hash=? UNION ALL SELECT id FROM property_documents WHERE uid=? AND hash=? AND active=1",
      uid,
      result.hash,
      uid,
      result.hash,
    );
    if (existing)
      return {
        duplicate: true,
        doc: library(uid, id).find((d) => d.id === existing.id),
      };
    if (
      "pixels" in result.quality &&
      result.quality.pixels &&
      data.get("preserve") !== "1"
    ) {
      const same = one(
        "SELECT id FROM evidence WHERE uid=? AND json_extract(quality,'$.pixels')=? UNION ALL SELECT id FROM property_documents WHERE uid=? AND active=1 AND json_extract(quality,'$.pixels')=?",
        uid,
        result.quality.pixels,
        uid,
        result.quality.pixels,
      );
      if (same)
        return {
          duplicate: true,
          pixelMatch: true,
          doc: library(uid, id).find((d) => d.id === same.id),
        };
    }
    if (previous && !library(uid, id).some((d) => d.id === previous))
      throw Error("denied");
    if (
      Number(
        one("SELECT sum(size) total FROM evidence WHERE uid=?", uid)?.total,
      ) +
        file.size >
      limit("PRIVATE_MB", 500) * 1048576
    )
      throw Error("limit");
    const doc = randomUUID();
    run(
      "INSERT INTO evidence VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
      doc,
      uid,
      vault ? null : id,
      app.pid,
      kind,
      file.name.slice(0, 180),
      result.mime,
      file.size,
      result.hash,
      json(result.quality),
      seal(result.bytes, uid, result.hash),
      Date.now(),
      previous || null,
    );
    queue(uid, doc);
    if (!vault) event(id, "upload", user, doc);
    return { doc: library(uid, id).find((d) => d.id === doc) };
  });
}
