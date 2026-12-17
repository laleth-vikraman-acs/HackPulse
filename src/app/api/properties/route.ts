import { queue } from "@/lib/jobs";
import { seal } from "@/lib/seal";
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { current } from "@/lib/session";
import { one, run, transaction } from "@/lib/db";
import { log, owner, save, owned, property } from "@/lib/properties";
import { inspect, maximum } from "@/lib/files";
import { kinds } from "@/lib/property";
import { government } from "@/lib/providers";
const reply = (body: object, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function POST(req: NextRequest) {
  const user = await current();
  if (user?.role !== "citizen") return reply({ error: "denied" }, 403);
  const origin = process.env.APP_ORIGIN;
  if (
    !origin ||
    req.headers.get("origin") !== origin ||
    req.headers.get("host") !== new URL(origin).host
  )
    return reply({ error: "denied" }, 403);
  try {
    const uid = owner(user),
      now = Date.now();
    const upload = req.headers
      .get("content-type")
      ?.startsWith("multipart/form-data");
    const length = Number(req.headers.get("content-length"));
    if (!length || length > (upload ? maximum + 16384 : 180000))
      return reply({ error: "size" }, 413);
    const key = "land:" + uid + ":" + (upload ? "file" : "form");
    const hits = one(
      "INSERT INTO limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN until<=? THEN 1 ELSE hits+1 END,until=CASE WHEN until<=? THEN excluded.until ELSE until END RETURNING hits",
      key,
      now + 60000,
      now,
      now,
    );
    if (Number(hits?.hits) > (upload ? 12 : 90))
      return reply({ error: "rate" }, 429);
    if (upload) {
      const body = await req.formData(),
        file = body.get("file"),
        kind = String(body.get("kind")),
        pid = String(body.get("id")),
        version = Number(body.get("version"));
      if (!(file instanceof File) || !kinds.some((k) => k === kind))
        throw Error("file");
      const p = owned(uid, pid, version);
      if (p.state === "archived" || p.docs.length >= 20) throw Error("limit");
      const result = await inspect(file, kind).catch(() => {
        throw Error("file");
      });
      return transaction(() => {
        owned(uid, pid, version);
        if (
          one(
            "SELECT 1 FROM property_documents WHERE pid=? AND hash=? AND active=1",
            pid,
            result.hash,
          )
        )
          throw Error("copy");
        const doc = randomUUID();
        run(
          "INSERT INTO property_documents(id,uid,pid,kind,mime,hash,bytes,records,created,quality,filename,sealed) VALUES(?,?,?,?,?,?,?,?,?,?,?,1)",
          doc,
          uid,
          pid,
          kind,
          result.mime,
          result.hash,
          seal(result.bytes, uid, result.hash),
          JSON.stringify(result.records),
          now,
          JSON.stringify(result.quality),
          file.name.slice(0, 180),
        );
        run(
          "UPDATE properties SET updated=?,version=version+1 WHERE uid=? AND id=?",
          now,
          uid,
          pid,
        );
        queue(uid, doc);
        log(pid, "upload");
        return reply({ property: property(uid, pid) });
      });
    }
    if (!req.headers.get("content-type")?.startsWith("application/json"))
      throw Error("invalid");
    const body = await req.json();
    const p = save(uid, body);
    const live =
      p && body.action === "advance" && body.step === 2
        ? await government.searchProperty(p.data)
        : undefined;
    return reply({ property: p, live });
  } catch (e) {
    const code = e instanceof Error ? e.message : "invalid";
    if (code === "missing") return reply({ error: "missing" }, 404);
    if (
      code.includes(
        "UNIQUE constraint failed: properties.uid, properties.identity",
      )
    )
      return reply({ error: "duplicate" }, 409);
    return reply(
      {
        error: [
          "duplicate",
          "copy",
          "stale",
          "limit",
          "area",
          "dates",
          "survey",
          "required",
          "role",
          "place",
          "multiple",
          "verdict",
          "file",
          "size",
        ].includes(code)
          ? code
          : "invalid",
      },
      400,
    );
  }
}
