import { unseal } from "@/lib/seal";
import { pdfPages } from "@/lib/files";
import { current } from "@/lib/session";
import { owner, log } from "@/lib/properties";
import { one } from "@/lib/db";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ doc: string }> },
) {
  const user = await current();
  if (user?.role !== "citizen") return new Response(null, { status: 403 });
  const row = one(
    "SELECT pid,bytes,mime,hash,sealed FROM property_documents WHERE id=? AND uid=? AND active=1",
    (await params).doc,
    owner(user),
  );
  if (!row) return new Response(null, { status: 404 });
  log(String(row.pid), "view");
  const preview = new URL(request.url).searchParams.has("preview");
  let bytes = new Uint8Array(unseal(row, owner(user)));
  let mime = String(row.mime);
  if (preview && mime === "application/pdf") {
    const uid = owner(user);
    const count = one(
      "SELECT count(*) n FROM property_events e JOIN properties p ON p.id=e.pid WHERE p.uid=? AND event='view' AND at>?",
      uid,
      Date.now() - 60000,
    );
    if (Number(count?.n) > 40) return new Response(null, { status: 429 });
    try {
      bytes = new Uint8Array(
        Buffer.from((await pdfPages(Buffer.from(bytes), true))[0], "base64"),
      );
      mime = "image/jpeg";
    } catch {
      return new Response(null, { status: 422 });
    }
  }
  return new Response(bytes, {
    headers: {
      "Content-Type": mime,
      "Content-Disposition": preview
        ? "inline"
        : "attachment; filename=record." +
          (mime === "application/pdf"
            ? "pdf"
            : mime === "image/jpeg"
              ? "jpg"
              : "png"),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Content-Security-Policy":
        "sandbox; default-src 'none'; frame-ancestors 'self'",
    },
  });
}
