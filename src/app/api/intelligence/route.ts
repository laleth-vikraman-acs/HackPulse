import { communicate } from "@/lib/hub";
import { labels } from "@/lib/requests";
import { z } from "zod";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import sharp from "sharp";
import { current } from "@/lib/session";
import { owner } from "@/lib/properties";
import { authorized, original } from "@/lib/applications";
import { one, run, transaction } from "@/lib/db";
import { all, latest, queue, pack, unpack, source } from "@/lib/jobs";
import {
  ask,
  types,
  type Record5,
  type Chat,
  type Citation,
} from "@/lib/intelligence";
import type { Account } from "@/lib/validation";
import { pdfPages } from "@/lib/files";
import { randomUUID } from "node:crypto";
const allowed = (uid: number) =>
  !!one(
    "SELECT uid FROM citizen_preferences WHERE uid=? AND json_extract(prefs,'$.external')=1",
    uid,
  );
const fail = (status = 403) =>
  Response.json({ error: "unavailable" }, { status });
const json = (data: unknown) =>
  Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
function access(user: Account, scope: string, previewId?: string) {
  const vault = scope === "vault",
    prop = scope.startsWith("p:"),
    id = prop ? scope.slice(2) : scope;
  if (!vault && !z.uuid().safeParse(id).success) throw Error();
  const app = vault || prop ? null : authorized(user, id);
  if (!vault && !prop && !app) throw Error("missing");
  const uid = app ? Number(app.uid) : owner(user);
  const actor =
    user.role === "citizen"
      ? uid
      : Number(
          one(
            "SELECT uid FROM department_profiles WHERE login=?",
            user.reference,
          )?.uid,
        );
  // Scope is enforced in SQL before any source bytes are opened.
  const allowed = vault
    ? "SELECT id,kind FROM evidence WHERE uid=? UNION ALL SELECT id,kind FROM property_documents WHERE active=1 AND uid=?"
    : prop
      ? "SELECT id,kind FROM property_documents WHERE active=1 AND uid=? AND pid=?"
      : "SELECT doc id,kind FROM application_documents WHERE aid=? GROUP BY doc";
  const args = vault ? [uid, uid] : prop ? [uid, id] : [id];
  const docs = all(
    `WITH permitted AS (${allowed})
 SELECT p.id,p.kind,coalesce(e.name,d.filename,d.kind) name,
 coalesce(json_extract(e.quality,'$.pages'), json_extract(d.quality,'$.pages'),1) pages,
 (SELECT state FROM processing WHERE uid=? AND doc=p.id ORDER BY updated DESC,rowid DESC LIMIT 1) state
 FROM permitted p LEFT JOIN evidence e ON e.id=p.id AND e.uid=?
 LEFT JOIN property_documents d ON d.id=p.id AND d.uid=?
 WHERE (e.id IS NOT NULL OR d.id IS NOT NULL)${previewId === undefined ? "" : " AND p.id=?"}
 ORDER BY coalesce(e.created,d.created) DESC`,
    ...args,
    uid,
    uid,
    uid,
    ...(previewId === undefined ? [] : [previewId]),
  ).map((row) => ({
    id: String(row.id),
    name: String(row.name),
    kind: String(row.kind),
    total: Number(row.pages) || 1,
    state: String(row.state || "NEW"),
  }));
  return {
    uid,
    actor,
    docs,
    assigned:
      !!app &&
      user.role === "department" &&
      !!one(
        "SELECT 1 FROM review_queue WHERE aid=? AND reviewer=?",
        id,
        user.reference,
      ),
  };
}
function details(
  ctx: ReturnType<typeof access>,
  scope: string,
  id: string,
): Record5 {
  const { uid, docs } = ctx,
    d = docs.find((d) => d.id === id)!;
  if (!d) throw Error();
  const j = latest(uid, id),
    job = String(j?.id || "");
  return {
    ...d,
    job,
    state: String(j?.state || "NEW"),
    pages: all(
      "SELECT result FROM analysis_pages WHERE job=? ORDER BY page",
      job,
    ).map((r) => unpack(uid, r.result)),
    log: all(
      "SELECT state,page FROM processing_log WHERE job=? ORDER BY rowid DESC LIMIT 10",
      job,
    ).map((v) => ({ state: String(v.state), page: Number(v.page) })),
    notes: all(
      "SELECT * FROM annotations WHERE doc=? AND uid=? AND scope=? AND (status!='note' OR actor=?) ORDER BY rowid DESC",
      id,
      uid,
      scope,
      ctx.actor,
    ).map((r) => ({
      id: r.id,
      job: r.job,
      page: r.page,
      field: r.field,
      status: r.status,
      at: r.at,
      ...unpack(uid, r.payload),
    })),
  };
}
function health() {
  const r = one("SELECT * FROM worker_health WHERE singleton=1");
  return {
    online: !!r && Date.now() - Number(r.at) < 60000,
    ...(r ? JSON.parse(String(r.details)) : {}),
    queue: one("SELECT count(*) n FROM processing WHERE state='QUEUED'")?.n,
    external: !!process.env.OPENAI_API_KEY,
  };
}
// Authorization is checked before each lookup. Never cache downloads or enhanced evidence.
const previews = new Map<string, { until: number; render: Promise<Buffer> }>();
function preview(key: string, load: () => Promise<Buffer>) {
  const hit = previews.get(key);
  if (hit && hit.until > Date.now()) return hit.render;
  if (previews.size >= 8) previews.delete(previews.keys().next().value!);
  const render = load();
  const forget = () => {
    if (previews.get(key)?.render === render) previews.delete(key);
  };
  previews.set(key, { render, until: Date.now() + 30000 });
  render.then((bytes) => {
    if (bytes.length > 1500000) forget();
  }, forget);
  setTimeout(forget, 30000).unref();
  return render;
}
export async function GET(req: Request) {
  const user = await current();
  if (!user) return fail(401);
  const q = new URL(req.url).searchParams,
    scope = q.get("scope") || "",
    id = q.get("doc") || "";
  if (q.has("health"))
    return user.role === "department" && process.env.AI_ADMIN === user.reference
      ? json(health())
      : fail();
  try {
    const ctx = access(user, scope, id),
      d = ctx.docs.find((d) => d.id === id);
    if (!d) return fail(404);
    const page = Number(q.get("page"));
    if (!Number.isInteger(page) || page < 1 || page > d.total) return fail(400);
    const enhanced = q.has("enhanced"),
      uid = ctx.uid;
    let bytes: Buffer, mime: string;
    if (enhanced) {
      const row = one(
        "SELECT image FROM analysis_pages WHERE job=? AND page=?",
        String(latest(uid, id)?.id),
        page,
      );
      if (!row?.image) return fail(404);
      bytes = Buffer.from(unpack(uid, row.image), "base64");
      mime = "image/png";
    } else {
      const meta = source(uid, id)!;
      mime = String(meta.mime);
      if (!q.has("download") && mime === "application/pdf") {
        const key = JSON.stringify([
          ctx.actor,
          uid,
          scope,
          id,
          meta.hash,
          page,
        ]);
        if (!previews.has(key) && !rate("pdf" + uid, 75)) return fail(429);
        bytes = await preview(key, async () =>
          Buffer.from(
            (await pdfPages(original(uid, id).bytes, true, page))[0],
            "base64",
          ),
        );
        mime = "image/jpeg";
      } else bytes = original(uid, id).bytes;
      if (q.has("thumb") && !q.has("download")) {
        bytes = await sharp(bytes)
          .rotate()
          .resize(80, 100, { fit: "inside", withoutEnlargement: true })
          .webp({ quality: 72 })
          .toBuffer();
        mime = "image/webp";
      }
    }
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": mime,
        "Content-Disposition": q.has("download")
          ? "attachment; filename=record." + mime.split("/")[1]
          : "inline",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox; default-src 'none'",
        "Cross-Origin-Resource-Policy": "same-origin",
      },
    });
  } catch {
    return fail(404);
  }
}
function rate(k: string, n: number) {
  const now = Date.now();
  return (
    Number(
      one(
        "INSERT INTO limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN until<=? THEN 1 ELSE hits+1 END,until=CASE WHEN until<=? THEN excluded.until ELSE until END RETURNING hits",
        k,
        now + 60000,
        now,
        now,
      )?.hits,
    ) <= n
  );
}
const schema = z.object({
  scope: z.string().max(40),
  ids: z.array(z.uuid()).min(1).max(4),
  action: z.enum([
    "load",
    "queue",
    "retry",
    "cancel",
    "suggest",
    "accept",
    "note",
    "clearer",
    "chat",
    "clear",
  ]),
  lang: z.enum(["tam", "eng", "tam+eng"]).default("tam+eng"),
  task: z
    .enum([
      "auto",
      "opencv",
      "appearance",
      "binarization",
      "deblurring",
      "deshadowing",
      "dewarping",
      "end2end",
    ])
    .default("opencv"),
  page: z.number().int().min(0).max(500).default(0),
  field: z.string().max(20).default(""),
  value: z.string().trim().max(250).default(""),
  reason: z.string().trim().max(650).default(""),
  ta: z.boolean().default(false),
  consent: z.boolean().default(false),
  external: z.boolean().default(false),
  job: z.uuid().optional(),
});
async function provider(
  uid: number,
  docs: Record5[],
  question: string,
  ta: boolean,
  page: number,
  signal: AbortSignal,
): Promise<Chat> {
  const refs: Citation[] = [];
  for (const d of docs) {
    const p = d.pages.find((p) => p.page === page);
    if (!p) continue;
    for (const line of p.original.lines.slice(0, 70))
      if (line.text.trim() && line.text.length <= 500)
        refs.push({
          quote: line.text,
          box: line.box,
          page,
          doc: d.id,
          name: d.name,
          method: "original",
        });
  }
  if (!refs.length) throw Error();
  const src = original(uid, docs[0].id);
  const b =
    src.mime === "application/pdf"
      ? Buffer.from((await pdfPages(src.bytes, true, page))[0], "base64")
      : src.bytes;
  const image = (
    await sharp(b)
      .rotate()
      .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
      .jpeg()
      .toBuffer()
  ).toString("base64");
  const child = spawn(
    /* turbopackIgnore: true */ process.env.AI_PYTHON ||
      resolve("ai-service/.venv/Scripts/python.exe"),
    ["ai-service/worker.py", "--ask"],
    {
      windowsHide: true,
      timeout: 45000,
      signal,
      env: {
        NODE_ENV: process.env.NODE_ENV,
        SystemRoot: process.env.SystemRoot,
        PATH: process.env.PATH,
        PYTHONUTF8: "1",
        PYTHONPATH: resolve(".data/pydeps"),
        OPENAI_API_KEY: process.env.OPENAI_API_KEY,
        OPENAI_MODEL: process.env.OPENAI_MODEL || "gpt-4.1-mini",
      },
      stdio: ["pipe", "pipe", "ignore"],
    },
  );
  const result = await new Promise<string>((ok, no) => {
    let out = "";
    child.on("error", no);
    child.stdout.on("data", (v) => (out += v));
    child.stdin.on("error", no);
    child.on("close", () => ok(out));
    child.stdin.end(
      JSON.stringify({
        language: ta ? "Tamil" : "English",
        context: {
          question,
          lines: refs.map((r, line) => ({
            line,
            text: r.quote,
            document: docs.findIndex((d) => d.id === r.doc),
          })),
        },
        image,
      }) + "\n",
    );
  });
  const facts = z
    .array(
      z.object({
        line: z.number().int(),
        quote: z.string().min(2),
        explanation: z.string().max(700),
      }),
    )
    .parse(JSON.parse(result).facts)
    .filter(
      (x) =>
        refs[x.line]?.quote.includes(x.quote) &&
        !x.explanation.match(/https?:|www\./i),
    );
  if (!facts.length) throw Error();
  return {
    mode: "OpenAI",
    question,
    answer: facts.map((x) => x.explanation).join("\n"),
    refs: facts.map((x) => refs[x.line]),
  };
}
export async function POST(req: Request) {
  const user = await current();
  if (!user) return fail(401);
  const origin = process.env.APP_ORIGIN;
  if (
    !origin ||
    req.headers.get("origin") !== origin ||
    req.headers.get("host") !== new URL(origin).host ||
    !req.headers.get("content-type")?.startsWith("application/json") ||
    !(Number(req.headers.get("content-length")) <= 12000)
  )
    return fail();
  try {
    const x = schema.parse(await req.json()),
      { action, ids, scope, page } = x;
    const ctx = access(user, scope),
      { uid, actor, docs, assigned } = ctx;
    if (!ids.every((id) => docs.some((d) => d.id === id))) return fail(404);
    if (!rate("analysis:" + actor, 150)) return fail(429);
    const key = ids.slice().sort().join(","),
      id = ids[0],
      can = user.role === "citizen" || assigned;
    if (["queue", "retry", "cancel"].includes(action)) {
      if (!can || !rate("jobs:" + actor, 20)) return fail();
      transaction(() => {
        if (action === "cancel") {
          const j = latest(uid, id);
          if (j && (j.lease || j.state === "QUEUED")) {
            run(
              "UPDATE processing SET state='CANCELLED',lease=NULL,updated=? WHERE id=?",
              Date.now(),
              j.id,
            );
            run(
              "INSERT INTO processing_log VALUES(?,?,?,?)",
              j.id,
              j.cursor,
              "CANCELLED",
              Date.now(),
            );
          }
        } else queue(uid, id, x.lang, x.task, page, action === "retry");
      });
    }
    let records = ids.map((i) => details(ctx, scope, i));
    const d = records[0],
      p = d.pages.find((r) => r.page === page);
    if (["suggest", "note", "clearer", "accept"].includes(action)) {
      if (!p || d.job !== x.job) return fail(409);
      if (action === "accept") {
        if (!assigned) return fail();
        const n = d.notes.find(
          (n) =>
            n.id === x.value &&
            n.job === d.job &&
            n.page === page &&
            n.status === "suggested",
        );
        if (
          !n ||
          n.original !==
            (n.field === "kind" ? p.kind : p.fields[Number(n.field)]?.value)
        )
          return fail();
        run("UPDATE annotations SET status='accepted' WHERE id=?", n.id);
        run(
          "INSERT INTO application_events VALUES(?,?,?,?,?)",
          scope,
          "reading_reviewed",
          user.reference,
          Date.now(),
          id,
        );
      } else {
        if (
          !x.reason ||
          (action === "suggest"
            ? user.role !== "citizen" || !x.value
            : !assigned)
        )
          return fail();
        const kind = x.field === "kind",
          original = kind ? p.kind : p.fields[Number(x.field)]?.value;
        if (
          action === "suggest" &&
          (!original || (kind && !Object.hasOwn(types, x.value)))
        )
          return fail();
        if (action === "clearer")
          communicate(user, {
            action: "request",
            id: randomUUID(),
            aid: scope,
            kind: "clearer",
            category: Object.hasOwn(labels, d.kind) ? d.kind : "other",
            reason: x.reason,
            instructions:
              d.name +
              " · " +
              (x.ta ? "தெளிவான நகலைப் பகிரவும்" : "Share a clearer copy"),
            priority: "NORMAL",
          });
        else
          run(
            "INSERT INTO annotations VALUES(?,?,?,?,?,?,?,?,?,?,?)",
            randomUUID(),
            uid,
            actor,
            id,
            scope,
            d.job,
            page,
            x.field,
            pack(uid, {
              original: original || "",
              reason: x.reason,
              value: x.value,
            }),
            action === "suggest" ? "suggested" : action,
            Date.now(),
          );
      }
      records = ids.map((i) => details(ctx, scope, i));
    }
    if (action === "clear")
      run(
        "DELETE FROM discussions WHERE actor=? AND scope=? AND docs=?",
        actor,
        scope,
        key,
      );
    if (action === "chat") {
      if (!x.reason) return fail(400);
      let reply = ask(records, x.reason, x.ta);
      if (x.external) {
        if (
          user.role !== "citizen" ||
          !x.consent ||
          !allowed(uid) ||
          !process.env.OPENAI_API_KEY ||
          !p ||
          !rate("ai:" + actor, 5)
        )
          return fail();
        run(
          "INSERT INTO ai_consents VALUES(?,?,?,?,?,?)",
          actor,
          scope,
          key,
          page,
          "OpenAI",
          Date.now(),
        );
        try {
          reply = await provider(
            uid,
            records,
            x.reason,
            x.ta,
            page,
            req.signal,
          );
        } catch {
          return fail(502);
        }
      }
      if (!req.signal.aborted)
        run(
          "INSERT INTO discussions VALUES(?,?,?,?,?)",
          actor,
          scope,
          key,
          pack(actor, reply),
          Date.now(),
        );
    }
    const messages = all(
      "SELECT payload FROM discussions WHERE actor=? AND scope=? AND docs=? ORDER BY rowid DESC LIMIT 30",
      actor,
      scope,
      key,
    )
      .reverse()
      .map((m) => unpack(actor, m.payload));
    return json({
      records,
      docs,
      messages,
      assigned,
      can,
      online: health().online,
      external:
        !!process.env.OPENAI_API_KEY && user.role === "citizen" && allowed(uid),
    });
  } catch (e) {
    return fail(e instanceof Error && e.message === "missing" ? 404 : 400);
  }
}
