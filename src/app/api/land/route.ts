import { randomUUID } from "node:crypto";
import { z } from "zod";
import { current } from "@/lib/session";
import { one, run, transaction } from "@/lib/db";
import { all } from "@/lib/jobs";
import { seal, unseal } from "@/lib/seal";
import { original } from "@/lib/applications";
import { inspect, maximum } from "@/lib/files";
import { scope, view, invite, shared, append, events } from "@/lib/work9";
import { record } from "@/lib/ledger9";
import {
  boundary,
  plan,
  visit,
  response,
  type Body,
  type View,
} from "@/lib/types9";
import { transitions, inspectorStep } from "@/lib/field9";
import { official } from "@/lib/official9";
import { project9, propose } from "@/lib/geo9";
import { render9, release9, approval9 } from "@/lib/pdf9";
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
};
const reply = (body: unknown, status = 200) =>
  Response.json(body, { headers, status });
const fileResponse = (bytes: Buffer, mime: string, download = false) =>
  new Response(new Uint8Array(bytes), {
    headers: {
      ...headers,
      "Content-Type": mime,
      "Content-Disposition": download
        ? "attachment; filename=report.pdf"
        : "inline",
      "Content-Security-Policy": "sandbox; default-src 'none'",
    },
  });
export async function GET(req: Request) {
  const user = await current();
  if (!user) return reply({}, 401);
  try {
    const q = new URL(req.url).searchParams,
      aid = q.get("aid") || "";
    if (q.has("sharedFile")) {
      const item = shared(user, q.get("sharedFile")!);
      const d = item.data.document;
      if (
        !d ||
        !one(
          "SELECT 1 FROM application_documents WHERE aid=? AND doc=?",
          item.aid,
          d.id,
        )
      )
        throw Error();
      const f = original(item.uid, d.id);
      return fileResponse(f.bytes, f.mime);
    }
    if (q.has("assignments") && user.role === "department")
      return reply(
        all(
          "SELECT a.id,a.ref FROM land_visits i JOIN applications a ON i.aid=a.id WHERE inspector=? ORDER BY a.updated DESC",
          user.reference,
        ),
      );
    const { role, uid } = scope(user, aid);
    if (q.has("report") && ["reviewer", "owner"].includes(role)) {
      const r = one(
        "SELECT *,1 sealed FROM land_reports WHERE id=? AND aid=?",
        q.get("report")!,
        aid,
      );
      if (!r) throw Error();
      return fileResponse(unseal(r, uid), "application/pdf", true);
    }
    const v = view(user, aid);
    if (q.has("official"))
      return reply({ type: "Polygon", coordinates: [await official(v.place)] });
    if (q.has("original")) {
      const id = q.get("original")!;
      if (role !== "field" || !v.docs.some((d) => d.id === id)) throw Error();
      const f = original(uid, id);
      return fileResponse(f.bytes, f.mime);
    }
    if (q.has("file")) {
      const id = q.get("file")!;
      if (
        !v.events.some(
          (e) =>
            e.data.file === id &&
            ["inspection", "participation"].includes(e.kind),
        )
      )
        throw Error();
      const row = one(
        "SELECT *,1 sealed FROM land_files WHERE aid=? AND id=?",
        aid,
        id,
      )!;
      return fileResponse(unseal(row, uid), String(row.mime));
    }
    if (q.has("plan") || q.has("internal")) {
      if (
        q.has("internal")
          ? role !== "reviewer"
          : !["owner", "reviewer"].includes(role)
      )
        throw Error();
      return fileResponse(
        await render9(
          v,
          uid,
          q.has("internal") ? "internal" : "plan",
          "",
          Number(q.get("plan")),
        ),
        "application/pdf",
        true,
      );
    }
    return reply(v);
  } catch {
    return reply({}, 404);
  }
}
function inspectVisit(v: View, actor: string, data: Body) {
  const f = data.visit!,
    previous = v.visit?.state || "NEW",
    version =
      v.version +
      Number(f.state === "REQUESTED" || previous === "REINSPECTION_REQUIRED");
  if (!transitions[previous]?.includes(f.state)) throw Error();
  const field = inspectorStep(f.state);
  if (field ? actor !== v.visit?.inspector : v.role !== "reviewer")
    throw Error();
  if (previous !== "NEW" && f.purpose !== v.visit!.purpose) throw Error();
  if (f.state === "ASSIGNED") {
    if (!v.officers.includes(f.inspector)) throw Error();
  } else if (f.inspector !== (v.visit?.inspector || "")) throw Error();
  if (f.state === "SCHEDULED" ? !f.date : f.date !== (v.visit?.date || ""))
    throw Error();
  if (!field) {
    if (data.file) throw Error();
    const old = v.visit;
    Object.assign(f, {
      points: old?.points || [],
      shape: old?.shape || null,
      measured: old?.measured,
      method: old?.method || "",
      edges: old?.edges || "",
      neighbours: old?.neighbours || "",
      observation: old?.observation || "",
      discrepancy: old?.discrepancy || "",
    });
    if (previous === "REINSPECTION_REQUIRED")
      Object.assign(f, {
        date: "",
        points: [],
        shape: null,
        measured: undefined,
        method: "",
        edges: "",
        neighbours: "",
        observation: "",
        discrepancy: "",
      });
  }
  if (f.shape) project9(f.shape);
  if (
    f.state === "EVIDENCE_SUBMITTED" &&
    (!f.measured || !f.method || !f.observation)
  )
    throw Error();
  data.version = version;
  data.geometry = v.geometry;
  run(
    "INSERT OR REPLACE INTO land_visits VALUES(?,?,?,?,?)",
    v.aid,
    f.inspector,
    f.state,
    version,
    v.geometry,
  );
  if (["ASSIGNED", "SCHEDULED", "EVIDENCE_SUBMITTED"].includes(f.state))
    run(
      "INSERT INTO notifications(uid,aid,event,at,dedup) SELECT uid,?,'INSPECTION',?,? FROM department_profiles WHERE login=?",
      v.aid,
      Date.now(),
      randomUUID(),
      f.state === "EVIDENCE_SUBMITTED" ? actorFor(v.aid) : f.inspector,
    );
}
const actorFor = (aid: string) =>
  String(one("SELECT reviewer FROM review_queue WHERE aid=?", aid)?.reviewer);
export async function POST(req: Request) {
  const user = await current(),
    origin = process.env.APP_ORIGIN;
  if (!user) return reply({}, 401);
  if (
    !origin ||
    req.headers.get("origin") !== origin ||
    req.headers.get("host") !== new URL(origin).host ||
    !req.headers.get("content-type")?.startsWith("multipart/form-data") ||
    !(
      Number(req.headers.get("content-length")) > 0 &&
      Number(req.headers.get("content-length")) <= maximum + 200000
    )
  )
    return reply({}, 403);
  try {
    const form = await req.formData(),
      payload = String(form.get("payload"));
    if (payload.length > 100000) throw Error();
    const x = JSON.parse(payload),
      action = String(x.action),
      aid = String(x.aid),
      file = form.get("file");
    if (["preview", "accept", "decline", "shared"].includes(action))
      return reply(
        transaction(
          () =>
            shared(
              user,
              String(x.id),
              action === "shared" ? "" : z.string().length(64).parse(x.token),
              action === "accept"
                ? "ACCEPTED"
                : action === "decline"
                  ? "DECLINED"
                  : "",
            ).data,
        ),
      );
    const before = action === "respond" ? null : view(user, aid);
    if (before && before.revision !== x.revision) throw Error();
    if (action === "respond") shared(user, x.id);
    if (file && action === "visit" && !before?.inspectorAccess) throw Error();
    if (
      file &&
      (!["respond", "visit"].includes(action) || !(file instanceof File))
    )
      throw Error();
    const item = file ? await inspect(file as File, "other") : null;
    const saveFile = (id: string, uid: number): Body => {
      if (!item) return {};
      const key = randomUUID();
      run(
        "INSERT INTO land_files VALUES(?,?,?,?,?)",
        key,
        id,
        item.hash,
        item.mime,
        seal(item.bytes, uid, item.hash),
      );
      return { file: key, hash: item.hash };
    };
    if (action === "respond" && file && user.role !== "citizen") throw Error();
    if (action === "previewReport" && before?.role === "reviewer") {
      const pdf = await render9(
        before,
        scope(user, aid).uid,
        "citizen",
        z.string().trim().min(1).max(12000).parse(x.text),
      );
      const res = fileResponse(pdf, "application/pdf");
      res.headers.set("x-preview", approval9(before, String(x.text).trim()));
      return res;
    }
    if (action === "publish" && before?.role === "reviewer") {
      await release9(user, before, x);
      return reply({ view: view(user, aid) });
    }
    const remote =
      x.boundary?.source === "OFFICIAL_SOURCE" && before
        ? await official(before.place)
        : null;
    return reply(
      transaction(() => {
        if (action === "respond") {
          const s = shared(user, x.id),
            input = response.parse(x);
          if (s.locked || (input.choice === "Agree" && !s.data.proposal))
            throw Error();
          record(s.uid, s.aid, user.reference, "participation", {
            ...input,
            person: s.data.person,
            scenario: s.data.scenario,
            share: s.data.id,
            ...saveFile(s.aid, s.uid),
          });
          return shared(user, x.id).data;
        }
        const v = view(user, aid),
          { uid } = scope(user, aid),
          owner = v.role === "owner",
          review = v.role === "reviewer";
        if (v.revision !== x.revision) throw Error();
        let token;
        if (action === "revoke" && owner) {
          if (
            !run(
              "UPDATE land_shares SET token=NULL,status='REVOKED' WHERE id=? AND aid=? AND status IN ('PENDING','ACCEPTED')",
              x.id,
              aid,
            ).changes
          )
            throw Error();
          append(user, v, "revoke", { share: x.id }, false);
        } else if (["CLOSED", "REPORT_READY"].includes(v.status)) throw Error();
        else if (action === "invite" && owner)
          token = invite(user, v, x.person, x.proposal, x.doc);
        else if (
          action === "review" &&
          review &&
          v.people.some((p) => p.id === x.person)
        )
          append(
            user,
            v,
            "review",
            {
              person: x.person,
              note: z.string().trim().min(1).max(1400).parse(x.note),
            },
            false,
          );
        else if (action === "boundary" && (owner || review) && v.place) {
          const b = boundary.parse(
            remote
              ? { ...x.boundary, source: "IMPORTED_GEOMETRY" }
              : x.boundary,
          );
          if (remote && JSON.stringify(remote) !== JSON.stringify(b.shape))
            throw Error();
          const area = b.shape ? project9(b.shape).total : undefined;
          const seq = append(user, v, "boundary", {
            boundary: { ...b, source: remote ? "OFFICIAL_SOURCE" : b.source },
            area,
          });
          const prior = events(uid, aid).find((r) => r.kind === "inspection")
            ?.data.visit;
          if (
            prior &&
            !["REQUESTED", "ASSIGNED", "REINSPECTION_REQUIRED"].includes(
              prior.state,
            )
          ) {
            run(
              "UPDATE land_visits SET state='REINSPECTION_REQUIRED' WHERE aid=?",
              aid,
            );
            append(
              user,
              v,
              "inspection",
              {
                visit: { ...prior, state: "REINSPECTION_REQUIRED" },
                geometry: seq,
                version: v.version,
              },
              false,
            );
          }
        } else if (action === "plan" && (owner || review) && v.place) {
          const p = plan.parse(x.plan);
          if (p.geometry !== v.geometry) throw Error();
          const shape =
            v.events.find((e) => e.seq === v.geometry)?.data.boundary?.shape ||
            null;
          const proposal = propose(
            shape,
            p,
            p.people.map((r) => {
              const person = v.people.find((f) => f.id === r.id);
              if (!person) throw Error();
              return person.name;
            }),
          );
          p.area = proposal.total;
          append(user, v, "plan", { proposal, plan: p });
        } else if (action === "visit" && (review || v.role === "field")) {
          const data: Body = {
            visit: visit.parse(x.visit),
            ...saveFile(aid, uid),
          };
          inspectVisit(v, user.reference, data);
          append(
            user,
            v,
            "inspection",
            data,
            ["EVIDENCE_SUBMITTED", "COMPLETED"].includes(data.visit!.state),
          );
        } else throw Error();
        return { view: view(user, aid), token };
      }),
    );
  } catch {
    return reply({}, 409);
  }
}
