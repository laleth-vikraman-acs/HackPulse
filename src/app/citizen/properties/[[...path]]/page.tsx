import { requireRole } from "@/lib/session";
import { owner, property, catalog, allProperties } from "@/lib/properties";
import { demoEnabled } from "@/lib/demo";
import { findService } from "@/config/services";
import { notFound } from "next/navigation";
import Workspace from "@/components/land/Workspace";
export const metadata = { title: "My Properties" };
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<{ service?: string }>;
}) {
  const s = findService((await searchParams).service ?? null),
    user = await requireRole("citizen", s?.id),
    uid = owner(user);
  const path = (await params).path || [],
    [id, stage] = path;
  const p = id && id !== "new" ? property(uid, id) : null;
  const step = !id
    ? 0
    : id === "new"
      ? 1
      : stage
        ? ["", "edit", "records", "relationship", "confirm"].indexOf(stage)
        : 5;
  if (
    path.length > 2 ||
    (id === "new" && stage) ||
    step < 0 ||
    (id &&
      id !== "new" &&
      (!p || p.state === "archived" || (p.state === "draft" && step > p.step)))
  )
    notFound();
  return (
    <Workspace
      key={path.join("/")}
      user={user}
      service={s?.id || p?.service || null}
      items={step === 0 ? allProperties(uid) : []}
      initial={p || undefined}
      step={step}
      places={catalog()}
      demo={demoEnabled()}
    />
  );
}
