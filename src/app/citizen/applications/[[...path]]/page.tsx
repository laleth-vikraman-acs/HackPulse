import { requireRole } from "@/lib/session";
import { entry, locationInfo } from "@/lib/applications";
import { owner, allProperties } from "@/lib/properties";
import { notFound } from "next/navigation";
import { Applications } from "@/components/citizen/Overview";

import Request from "@/components/requests/Request";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<{ sent?: string }>;
}) {
  const user = await requireRole("citizen"),
    path = (await params).path,
    dept = user.role === "department";
  const app = path ? entry(user, path[0]) : null;
  if (path && (!app || path.length > 1)) notFound();
  const places =
    app?.status === "DRAFT" && !dept
      ? allProperties(owner(user))
          .filter((p) => p.state === "saved")
          .map((p) => locationInfo(owner(user), p.id))
      : [];
  return (
    <>
      <main className="portal">
        <div className="land wrap cases">
          {app ? (
            <Request
              key={app.id + app.status}
              app={app}
              dept={dept}
              places={places}
              sent={(await searchParams).sent === "1"}
            />
          ) : (
            <Applications />
          )}
        </div>
      </main>
    </>
  );
}
