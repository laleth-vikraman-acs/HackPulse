import Portal from "@/components/Portal";
import { requireRole } from "@/lib/session";
import { findService } from "@/config/services";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ service?: string }>;
}) {
  const s = findService((await searchParams).service ?? null);
  return (
    <Portal success id={s?.id} user={await requireRole("citizen", s?.id)} />
  );
}
