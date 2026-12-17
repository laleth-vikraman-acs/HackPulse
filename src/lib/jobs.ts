import { randomUUID, createHash } from "node:crypto";
import { database, one, run } from "./db.ts";
import { seal, unseal } from "./seal.ts";
export function pack(uid: number, value: unknown) {
  const bytes = Buffer.from(JSON.stringify(value)),
    hash = createHash("sha256").update(bytes).digest("hex");
  return Buffer.concat([Buffer.from(hash, "hex"), seal(bytes, uid, hash)]);
}
export function unpack(uid: number, data: unknown) {
  const b = Buffer.from(data as Uint8Array);
  return JSON.parse(
    unseal(
      {
        sealed: 1,
        hash: b.subarray(0, 32).toString("hex"),
        bytes: b.subarray(32),
      },
      uid,
    ).toString(),
  );
}
export const version = "local-5.1";
export function source(uid: number, doc: string, bytes = false) {
  const cols = bytes ? "bytes," : "";
  return one(
    "SELECT " +
      cols +
      "hash,mime,1 sealed,quality,name,kind FROM evidence WHERE uid=? AND id=? UNION ALL SELECT " +
      cols +
      "hash,mime,sealed,quality,coalesce(filename,kind) name,kind FROM property_documents WHERE uid=? AND id=?",
    uid,
    doc,
    uid,
    doc,
  );
}
export function queue(
  uid: number,
  doc: string,
  language = "tam+eng",
  task = "opencv",
  page = 0,
  restart = false,
) {
  const s = source(uid, doc);
  if (!s) throw Error("missing");
  const settings = JSON.stringify({
    language,
    task,
    version,
    model:
      task === "opencv"
        ? "opencv"
        : process.env.DOCRES_MODEL_SHA256 ||
          "1d6a89d754fe1e58ffd1865eab0ef3f03344798d39197b2d9a77ce4fbc8c02fd",
    device: process.env.AI_DEVICE || "auto",
    max: process.env.DOCRES_MAX || "640",
  });
  const total = Number(JSON.parse(String(s.quality))?.pages || 1);
  if (page > total || page < 0) throw Error("page");
  const running = one(
    "SELECT id FROM processing WHERE uid=? AND doc=? AND (state='QUEUED' OR lease IS NOT NULL)",
    uid,
    doc,
  );
  if (running) return String(running.id);
  const existing = one(
    "SELECT * FROM processing WHERE uid=? AND doc=? AND hash=? AND settings=?",
    uid,
    doc,
    s.hash,
    settings,
  );
  const id = existing ? String(existing.id) : randomUUID();
  if (existing && (!restart || existing.lease || existing.state === "QUEUED"))
    return id;
  if (existing) {
    if (page)
      run("DELETE FROM analysis_pages WHERE job=? AND page=?", id, page);
    else run("DELETE FROM analysis_pages WHERE job=?", id);
    run(
      "UPDATE processing SET cursor=?,state='QUEUED',attempt=0,updated=? WHERE id=?",
      page || 1,
      Date.now(),
      id,
    );
  } else
    run(
      "INSERT INTO processing VALUES(?,?,?,?,?,'QUEUED',?,1,0,?,NULL)",
      id,
      uid,
      doc,
      s.hash,
      settings,
      total,
      Date.now(),
    );
  run(
    "INSERT INTO processing_log VALUES(?,?,?,?)",
    id,
    page || 1,
    "QUEUED",
    Date.now(),
  );
  return id;
}
export const all = (sql: string, ...args: (string | number)[]) =>
  database()
    .prepare(sql)
    .all(...args);
export function latest(uid: number, doc: string) {
  return one(
    "SELECT * FROM processing WHERE uid=? AND doc=? ORDER BY updated DESC,rowid DESC LIMIT 1",
    uid,
    doc,
  );
}
