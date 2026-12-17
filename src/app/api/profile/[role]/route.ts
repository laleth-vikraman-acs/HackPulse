import { current } from "@/lib/session";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ role: string }> },
) {
  const user = await current();
  const status = !user ? 401 : user.role !== (await params).role ? 403 : 200;
  return Response.json(status === 200 ? user : { error: "unauthorized" }, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
