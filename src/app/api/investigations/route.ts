import { consult } from "@/lib/investigation/copilot";
import { current } from "@/lib/session";
import {
  department,
  detail,
  command,
  caseStamp,
} from "@/lib/investigation/office";
const reply = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function GET(req: Request) {
  const u = await current();
  if (!u || u.role !== "department") return reply({}, u ? 403 : 401);
  const p = new URL(req.url).searchParams;
  try {
    if (p.has("since") && p.get("since") === caseStamp(u, p.get("aid") || ""))
      return new Response(null, {
        status: 204,
        headers: { "Cache-Control": "private, no-store" },
      });
    if (p.has("tool")) return reply(consult(u, p));
    if (p.has("aid"))
      return reply(detail(u, p.get("aid")!, Number(p.get("version"))));
    const data = department(u);
    if (req.headers.get("x-queue-revision") === data.revision)
      return new Response(null, {
        status: 204,
        headers: { "Cache-Control": "private, no-store" },
      });
    return reply(data);
  } catch {
    return reply({}, 404);
  }
}
export async function POST(req: Request) {
  const u = await current(),
    origin = process.env.APP_ORIGIN;
  if (
    !u ||
    u.role !== "department" ||
    !origin ||
    req.headers.get("origin") !== origin ||
    req.headers.get("host") !== new URL(origin).host ||
    !req.headers.get("content-type")?.startsWith("application/json") ||
    !(Number(req.headers.get("content-length")) <= 410000)
  )
    return reply({}, 403);
  try {
    command(u, await req.json());
    return reply({ ok: true });
  } catch {
    return reply({}, 409);
  }
}
