import { current } from "@/lib/session";
import { mutate, upload, authorized, original } from "@/lib/applications";
import { maximum, pdfPages } from "@/lib/files";
import { one, run } from "@/lib/db";
import { ZodError } from "zod";
function rate(key: string, max: number) {
  const n = Date.now();
  return (
    Number(
      one(
        "INSERT INTO limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN until<=? THEN 1 ELSE hits+1 END,until=CASE WHEN until<=? THEN excluded.until ELSE until END RETURNING hits",
        key,
        n + 60000,
        n,
        n,
      )?.hits,
    ) > max
  );
}
const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });
export async function POST(req: Request) {
  const user = await current(),
    origin = process.env.APP_ORIGIN;
  if (!user) return fail("expired", 401);
  if (
    !origin ||
    req.headers.get("origin") !== origin ||
    req.headers.get("host") !== new URL(origin).host
  )
    return fail("denied", 403);
  const type = req.headers.get("content-type") || "",
    file = type.startsWith("multipart/form-data"),
    length = Number(req.headers.get("content-length"));
  if (!length || length > (file ? maximum + 16384 : 250000))
    return fail("size", 413);
  try {
    if (rate("app:" + user.reference + file, file ? 30 : 180))
      return fail("rate", 429);
    if (file) return Response.json(await upload(user, await req.formData()));
    if (!type.startsWith("application/json")) return fail("invalid");
    return Response.json(mutate(user, await req.json()));
  } catch (e) {
    const code =
      e instanceof ZodError
        ? "invalid"
        : e instanceof Error
          ? e.message
          : "storage";
    return fail(
      "required area date number consent invalid denied property stale readable file password missing size limit"
        .split(" ")
        .includes(code)
        ? code
        : "storage",
      code === "denied" ? 403 : code === "stale" ? 409 : 400,
    );
  }
}
export async function GET(req: Request) {
  const user = await current(),
    q = new URL(req.url).searchParams,
    id = q.get("id") || "",
    doc = q.get("doc") || "";
  if (!user) return fail("expired", 401);
  const app = authorized(user, id);
  if (
    !app ||
    ((user.role === "department" || app.submitted) &&
      !one(
        "SELECT 1 FROM application_documents WHERE aid=? AND doc=?",
        id,
        doc,
      ))
  )
    return fail("denied", 404);
  if (rate("read:" + user.reference, 100)) return fail("rate", 429);
  try {
    const data = original(Number(app.uid), doc),
      inline = q.has("page");
    let bytes = data.bytes,
      mime = data.mime;
    if (inline && mime === "application/pdf") {
      const page = Number(q.get("page"));
      if (!Number.isInteger(page) || page < 1) return fail("invalid");
      bytes = Buffer.from((await pdfPages(bytes, true, page))[0], "base64");
      mime = "image/jpeg";
    }
    run(
      "INSERT INTO application_events VALUES(?,?,?,?,?)",
      id,
      inline ? "preview" : "download",
      user.reference,
      Date.now(),
      doc,
    );
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": mime,
        "Content-Disposition": inline
          ? "inline"
          : "attachment; filename=record." + mime.split("/")[1],
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Cross-Origin-Resource-Policy": "same-origin",
        "Content-Security-Policy": "sandbox; default-src 'none'",
      },
    });
  } catch {
    return fail("file", 404);
  }
}
