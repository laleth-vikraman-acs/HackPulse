import { createHash, randomBytes, randomUUID } from "node:crypto";
import { one, run } from "./db";
import { all, pack, unpack } from "./jobs";
import { stored, record } from "./ledger9";
import { owner } from "./properties";
import { metres, factors } from "./land-area";
import { cents } from "./intelligence";
import type { Account } from "./validation";
import type { Memory } from "./investigation/catalog";
import type { Body, View, Shared, Row } from "./types9";
import type { Entry } from "./requests";
export const digest9 = (v: string) =>
  createHash("sha256").update(v).digest("hex");
export function scope(user: Account, aid: string) {
  const a = one(
    "SELECT a.uid,a.ref,a.pid,a.status,a.updated,q.reviewer,i.inspector,i.state,i.version,i.boundary FROM applications a JOIN review_queue q ON a.id=q.aid LEFT JOIN land_visits i ON i.aid=a.id WHERE a.id=? AND a.submitted IS NOT NULL",
    aid,
  );
  if (!a) throw Error();
  const uid = Number(a.uid);
  const role =
    user.role === "citizen"
      ? owner(user) === uid
        ? "owner"
        : null
      : user.reference === a.reviewer
        ? "reviewer"
        : user.reference === a.inspector
          ? "field"
          : a.reviewer === null
            ? "read"
            : null;
  if (!role) throw Error();
  return { uid, a, role } as const;
}
export function events(uid: number, aid: string): Row[] {
  return all(
    "SELECT * FROM land_events WHERE aid=? ORDER BY seq DESC",
    aid,
  ).map((e) => ({
    seq: Number(e.seq),
    kind: String(e.kind),
    at: Number(e.at),
    actor: String(e.actor),
    data: unpack(uid, e.body),
  }));
}
export function snapshot(uid: number, aid: string) {
  const a = one(
    "SELECT snapshot,form,place,service FROM applications WHERE id=? AND uid=?",
    aid,
    uid,
  )!;
  return {
    ...JSON.parse(String(a.snapshot || "{}")),
    service: String(a.service),
    place: JSON.parse(String(a.place)),
  } as Entry;
}
export const members = (uid: number, app: Entry, aid: string) => {
  const rows = app.place?.id
    ? stored(uid).filter((p) => p.pid === app.place?.id)
    : [];
  app.form.people.forEach((p, i) => {
    const id = aid + "-" + i;
    if (p.name && !rows.some((r) => r.id === id))
      rows.push({
        id,
        name: p.name,
        relation: p.relation,
        living: p.life,
        participation: p.participation,
        pid: app.place?.id,
      });
  });
  return rows;
};
export function view(user: Account, aid: string): View {
  const { uid, a, role } = scope(user, aid),
    app = snapshot(uid, aid),
    p = app.place,
    review = role === "reviewer",
    ownerView = role === "owner",
    field = role === "field",
    rows = events(uid, aid);
  const last = one(
    "SELECT id,version,state,memory FROM investigations WHERE aid=? ORDER BY version DESC LIMIT 1",
    aid,
  );
  const m: Memory | undefined = last ? unpack(uid, last.memory) : undefined;
  const people =
    field || role === "read"
      ? []
      : members(uid, app, aid).map((r) => ({
          ...r,
          doc: ownerView
            ? r.doc
            : app.form.links.some((l) => l.id === r.doc)
              ? r.doc
              : "",
          review: review
            ? rows.find((e) => e.kind === "review" && e.data.person === r.id)
                ?.data.note
            : undefined,
        }));
  const measurements: View["measurements"] = [];
  if (p?.area) {
    let m2;
    try {
      m2 = metres(p.area, p.unit);
    } catch {}
    measurements.push({ source: p.source, value: p.area + " " + p.unit, m2 });
  }
  for (const f of m?.files || [])
    for (const fact of f.facts)
      if (
        ["extent", "area", "landArea", "pattaExtent"].includes(fact.key) &&
        fact.value &&
        (!ownerView || app.form.links.some((l) => l.id === f.id))
      ) {
        const n = cents(fact.value);
        measurements.push({
          source: f.name + " · p." + fact.page,
          value: fact.value,
          m2: n === null ? undefined : n * factors.cents,
        });
      }
  const blockers: string[] = [];
  if (last?.state !== "COMPLETED") blockers.push("Internal sign-off pending");
  if (one("SELECT 1 FROM investigation_changes WHERE aid=?", aid))
    blockers.push("Evidence changed");
  if (
    one(
      "SELECT 1 FROM information_requests WHERE aid=? AND accepted IS NULL",
      aid,
    )
  )
    blockers.push("Information requested");
  if (
    (a.state ||
      one(
        "SELECT 1 FROM officer_actions WHERE aid=? AND decision='INSPECTION'",
        aid,
      )) &&
    a.state !== "COMPLETED"
  )
    blockers.push("Inspection pending");
  const geometry = rows.find((e) => e.kind === "boundary")?.seq || 0;
  const visible = rows.filter(
    (e) =>
      review ||
      (field && ["boundary", "inspection"].includes(e.kind)) ||
      (ownerView &&
        ["boundary", "plan", "participation", "invite", "revoke"].includes(
          e.kind,
        )),
  );
  const property =
    [p?.ref, p?.district, p?.taluk, p?.village, p?.survey]
      .filter(Boolean)
      .join(" · ") || String(a.ref);
  return {
    aid,
    role,
    inspectorAccess:
      a.inspector === user.reference && user.role === "department",
    people,
    property,
    place: field && p ? { ...p, holder: "", role: "" } : p || undefined,
    status: String(a.status),
    geometry,
    version: Number(a.version || 0),
    events: visible,
    visit:
      review || field
        ? rows.find((r) => r.kind === "inspection")?.data.visit
        : undefined,
    docs: all(
      "SELECT DISTINCT d.doc id,coalesce(e.name,p.filename,d.kind) name FROM application_documents d LEFT JOIN evidence e ON e.id=d.doc AND e.uid=? LEFT JOIN property_documents p ON p.id=d.doc AND p.uid=? WHERE d.aid=?",
      uid,
      uid,
      aid,
    ).map((d) => ({ id: String(d.id), name: String(d.name) })),
    suggestions:
      field || role === "read"
        ? []
        : (m?.family || [])
            .filter(
              (v) =>
                v.refs.length &&
                v.name &&
                (!ownerView ||
                  app.form.links.some((l) => l.id === v.refs[0].doc)),
            )
            .map((v, i) => ({
              id: String(i),
              name: v.name,
              relation: v.relation,
              evidence: "Unconfirmed",
              doc: v.refs[0].doc,
              pid: p?.id,
            })),
    measurements,
    officers: review
      ? all(
          "SELECT login FROM department_profiles d JOIN users u ON u.id=d.uid WHERE u.active=1 AND d.active=1",
        ).map((d) => String(d.login))
      : [],
    invites: ownerView
      ? all("SELECT * FROM land_shares WHERE aid=?", aid).map((v) => ({
          ...unpack(uid, v.scope),
          id: v.id,
          status: Number(v.expires) <= Date.now() ? "EXPIRED" : v.status,
          expires: v.expires,
        }))
      : [],
    revision: digest9(
      JSON.stringify([
        aid,
        a.updated,
        last?.id,
        last?.state,
        rows[0]?.seq,
        people,
        a.reviewer,
        blockers,
        all("SELECT doc,kind FROM application_documents WHERE aid=?", aid),
        all("SELECT seq FROM officer_actions WHERE aid=?", aid),
      ]),
    ),
    blockers: review ? blockers : [],
    draft: review
      ? String(a.ref) +
        " · " +
        property +
        "\n\n" +
        app.service +
        "\n" +
        (m?.files.length || 0) +
        " documents examined.\n" +
        vSummary(measurements, p?.survey || "") +
        "\n\nNext steps / அடுத்த படிகள்\n"
      : "",
    reports:
      review || ownerView
        ? (all(
            "SELECT id,version,at FROM land_reports WHERE aid=? ORDER BY version DESC",
            aid,
          ) as View["reports"])
        : [],
  };
}
export function invite(
  user: Account,
  v: View,
  person: string,
  proposal: number,
  doc?: string,
) {
  const p = v.people.find((r) => r.id === person),
    item = v.events.find((e) => e.seq === proposal && e.kind === "plan");
  const document = doc ? v.docs.find((d) => d.id === doc) : undefined;
  if ((doc && !document) || (item && item.data.plan?.geometry !== v.geometry))
    throw Error();
  if (v.role !== "owner" || !p || !v.place || (proposal && !item))
    throw Error();
  const id = randomUUID(),
    token = randomBytes(32).toString("hex"),
    uid = owner(user);
  run(
    "INSERT INTO land_shares VALUES(?,?,?,?,NULL,'PENDING',?)",
    id,
    v.aid,
    digest9(token),
    Date.now() + 7 * 86400000,
    pack(uid, {
      person: p.name,
      relation: p.relation,
      property: v.property,
      proposal: item?.data.proposal,
      scenario: item?.seq,
      document,
      history: [],
    }),
  );
  record(
    uid,
    v.aid,
    user.reference,
    "invite",
    { share: id, person: p.name },
    false,
  );
  return token;
}
export function shared(user: Account, id: string, token = "", decision = "") {
  const actor = owner(user);
  const s = one(
    "SELECT s.*,a.uid,a.status appStatus FROM land_shares s JOIN applications a ON a.id=s.aid WHERE " +
      (token ? "s.token=?" : "s.id=? AND recipient=?") +
      " AND expires>?",
    ...(token ? [digest9(token)] : [id, actor]),
    Date.now(),
  );
  if (!s || actor === s.uid || s.status !== (token ? "PENDING" : "ACCEPTED"))
    throw Error();
  const uid = Number(s.uid),
    aid = String(s.aid),
    share = String(s.id),
    body = unpack(uid, s.scope) as Shared;
  if (decision) {
    if (
      !token ||
      !["ACCEPTED", "DECLINED"].includes(decision) ||
      !run(
        "UPDATE land_shares SET token=NULL,status=?,recipient=? WHERE id=? AND status='PENDING'",
        decision,
        actor,
        share,
      ).changes
    )
      throw Error();
    record(uid, aid, user.reference, "participation", {
      person: body.person,
      scenario: body.scenario,
      share,
      choice: decision,
    });
  }
  const history = token
    ? []
    : events(uid, aid).filter(
        (e) => e.data.share === share && e.kind === "participation",
      );
  return {
    aid,
    uid,
    locked: ["REPORT_READY", "CLOSED"].includes(String(s.appStatus)),
    data: {
      ...body,
      ...(token ? { proposal: undefined, document: undefined } : {}),
      id: share,
      history,
      status: decision || String(s.status),
      expires: Number(s.expires),
    },
  };
}
export function append(
  user: Account,
  v: View,
  kind: string,
  data: Body,
  trigger = true,
) {
  return record(
    scope(user, v.aid).uid,
    v.aid,
    user.reference,
    kind,
    data,
    trigger,
  );
}

function vSummary(ms: View["measurements"], survey: string) {
  return [
    survey ? "Survey / புல எண் · " + survey : "",
    ...ms.slice(0, 6).map((x) => x.source + " · " + x.value),
  ]
    .filter(Boolean)
    .join("\n");
}
