import { requireRole } from "@/lib/session";
import { department, detail } from "@/lib/investigation/office";
import DepartmentLayout from "@/components/department/Department";
import { entry } from "@/lib/applications";
import { notFound } from "next/navigation";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<{ view?: string; q?: string; tab?: string }>;
}) {
  const user = await requireRole("department"),
    { path } = await params,
    s = await searchParams,
    app = path ? entry(user, path[0]) : null;
  if (path && (!app || path.length !== 1)) notFound();
  return (
    <DepartmentLayout
      key={app?.id || s.view || "all"}
      user={user}
      initial={department(user)}
      view={s.view || "all"}
      q={s.q}
      tab={Number(s.tab) || 0}
      app={app}
      detail={app ? structuredClone(detail(user, app.id)) : null}
    />
  );
}
