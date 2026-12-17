import { NextRequest, NextResponse } from "next/server";
import { requestSchema } from "@/lib/validation";
import { begin, verify, department, Failure } from "@/lib/auth";
import {
  options,
  pendingName,
  sessionName,
  lifetime,
  audit,
  current,
} from "@/lib/session";
import { digest } from "@/lib/otp";
import { run, transaction } from "@/lib/db";
const reply = (value: object, status = 200) =>
  NextResponse.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function POST(req: NextRequest) {
  const origin = process.env.APP_ORIGIN;
  if (
    !origin ||
    req.headers.get("origin") !== origin ||
    req.headers.get("host") !== new URL(origin).host ||
    req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    Number(req.headers.get("content-length")) > 8192
  )
    return reply({ error: "forbidden" }, 403);
  const session = req.cookies.get(sessionName)?.value || "",
    binding = req.cookies.get(pendingName)?.value || "";
  try {
    const parsed = requestSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return reply({ error: "invalid" }, 400);
    const data = parsed.data;
    if (data.action === "logout") {
      transaction(() => {
        const row = run("DELETE FROM sessions WHERE token=?", digest(session));
        if (row.changes) audit("logout");
        run(
          "DELETE FROM verification_challenges WHERE binding=?",
          digest(binding),
        );
      });
      const res = reply({ ok: true });
      for (const key of [sessionName, pendingName])
        res.cookies.set(key, "", { ...options, maxAge: 0 });
      return res;
    }
    if (await current()) return reply({ error: "signed" }, 403);
    if (data.action === "department" || data.action === "verify") {
      const result =
        data.action === "department"
          ? await department(data, session)
          : await verify(data, binding, session);
      if (!result.session) return reply({ error: result.error }, 401);
      const res = reply({
        ok: true,
        created: "created" in result && result.created,
        service: "service" in result ? result.service : null,
      });
      res.cookies.set(sessionName, result.session, {
        ...options,
        maxAge: lifetime,
      });
      res.cookies.set(pendingName, "", { ...options, maxAge: 0 });
      return res;
    }
    const { pending, secret } = await begin(data, binding);
    const res = reply({ pending });
    res.cookies.set(pendingName, secret, { ...options, maxAge: 600 });
    return res;
  } catch (e) {
    const error = e instanceof Failure ? e.message : "provider";
    return reply(
      { error },
      ["rate", "cooldown", "locked"].includes(error)
        ? 429
        : error === "provider"
          ? 503
          : 400,
    );
  }
}
