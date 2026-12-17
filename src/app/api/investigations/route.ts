import { current } from "@/lib/session";
import { department, detail, command } from "@/lib/investigation/office";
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
    return reply(
      p.has("aid")
        ? detail(u, p.get("aid")!, Number(p.get("version")))
        : department(u),
    );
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
