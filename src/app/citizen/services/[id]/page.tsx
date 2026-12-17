import { listing } from "@/lib/applications";
import Portal from "@/components/Portal";
import Workspace from "@/components/land/Workspace";
import { requireRole } from "@/lib/session";
import { owner, property, catalog, allProperties } from "@/lib/properties";
import { demoEnabled } from "@/lib/demo";
import { findService } from "@/config/services";
import { notFound, redirect } from "next/navigation";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ property?: string; assisted?: string }>;
}) {
  const s = findService((await params).id);
  if (!s) redirect("/citizen/dashboard");
  const user = await requireRole("citizen", s.id),
    uid = owner(user);
  const query = await searchParams;
  const rows = listing(user).filter(
    (r) =>
      r.status === "DRAFT" &&
      r.service === s.id &&
      (r.place?.id || null) === (query.property || null),
  );
  if (query.property) {
    if (typeof query.property !== "string") notFound();
    const p = property(uid, query.property);
    if (!p || p.state !== "saved") notFound();
    return (
      <Portal
        user={user}
        id={s.id}
        pid={p.id}
        rows={rows}
        land={{
          name: p.data.nickname,
          place: [p.data.village, p.data.taluk, p.data.district]
            .filter(Boolean)
            .join(", "),
          survey: [p.data.number, p.data.sub].filter(Boolean).join("/"),
          role: p.data.role,
          ref: p.ref,
        }}
        demo={demoEnabled()}
      />
    );
  }
  if (
    query.assisted === "1" &&
    ["document-assistant", "resolution-checklist"].includes(s.id)
  )
    return <Portal user={user} id={s.id} rows={rows} demo={demoEnabled()} />;
  const items = allProperties(uid);
  return (
    <Workspace
      user={user}
      service={s.id}
      items={items}
      step={items.some((p) => p.state !== "archived") ? 0 : 1}
      places={catalog()}
      demo={demoEnabled()}
    />
  );
}
