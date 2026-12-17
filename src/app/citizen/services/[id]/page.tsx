import Portal from "@/components/Portal";
import { requireRole } from "@/lib/session";
import { findService } from "@/config/services";
import { redirect } from "next/navigation";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const s = findService((await params).id);
  if (!s) redirect("/citizen/dashboard");
  return <Portal id={s.id} user={await requireRole("citizen", s.id)} />;
}
