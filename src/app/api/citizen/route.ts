import { current, sessionName } from "@/lib/session";
import { cookies } from "next/headers";
import { digest } from "@/lib/otp";
import { owner } from "@/lib/properties";
import { one } from "@/lib/db";
import { original } from "@/lib/applications";
import { pdfPages } from "@/lib/files";
import {
  communicate,
  communication,
  counters,
  inbox,
  update,
  hub,
  getReport,
} from "@/lib/hub";
import sharp from "sharp";
const headers = { "Cache-Control": "private, no-store" };
const json = (data: unknown, status = 200) =>
  Response.json(data, { headers, status });
export async function GET(req: Request) {
  const user = await current();
  if (!user) return json({}, 401);
  const q = new URL(req.url).searchParams,
    id = q.get("id") || "";
  try {
    if (q.has("communication")) return json(communication(user, id));
    const uid = owner(user);
    if (q.has("inbox"))
      return json(
        inbox(
          uid,
          Math.min(1000000, Math.max(0, Number(q.get("inbox")) | 0)),
          (q.get("kind") || "").slice(0, 100),
          q.has("only"),
        ),
      );
    if (q.has("receipt")) return json(getReport(user, id));
    if (q.has("file")) {
      if (
        !one(
          "SELECT 1 FROM evidence WHERE uid=? AND id=? UNION ALL SELECT 1 FROM property_documents WHERE uid=? AND id=? AND active=1",
          uid,
          id,
          uid,
          id,
        )
      )
        throw Error();
      let { bytes, mime } = original(uid, id);
      if (q.has("thumb")) {
        if (mime === "application/pdf")
          bytes = Buffer.from((await pdfPages(bytes, true, 1))[0], "base64");
        bytes = await sharp(bytes)
          .rotate()
          .resize(380, 240, { fit: "inside" })
          .jpeg()
          .toBuffer();
        mime = "image/jpeg";
      }
      return new Response(new Uint8Array(bytes), {
        headers: {
          ...headers,
          "Content-Type": mime,
          "Content-Disposition": q.has("download")
            ? "attachment; filename=record." + mime.split("/")[1]
            : "inline",
          "X-Content-Type-Options": "nosniff",
          "Cross-Origin-Resource-Policy": "same-origin",
          "Content-Security-Policy": "sandbox; default-src 'none'",
        },
      });
    }
    if (q.has("section")) return json(hub(user, q.get("section") || ""));
    return json(counters(uid));
  } catch {
    return json({}, 404);
  }
}
export async function POST(req: Request) {
  const user = await current(),
    origin = process.env.APP_ORIGIN;
  if (!user) return json({}, 401);
  if (
    !origin ||
    req.headers.get("origin") !== origin ||
    req.headers.get("host") !== new URL(origin).host ||
    !req.headers.get("content-type")?.startsWith("application/json") ||
    !(Number(req.headers.get("content-length")) <= 25000)
  )
    return json({}, 403);
  try {
    const x = await req.json();
    if (["request", "accept", "respond", "publish"].includes(x.action))
      return json(communicate(user, x));
    return json(
      update(user, x, digest((await cookies()).get(sessionName)?.value || "")),
    );
  } catch {
    return json({}, 403);
  }
}
