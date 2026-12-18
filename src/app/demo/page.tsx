import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { demoEnabled } from "@/lib/demo";
import { one } from "@/lib/db";
import VideoGuide from "@/components/VideoGuide";
import "./demo.css";

export const dynamic = "force-dynamic";
export default async function Page() {
  if (process.env.NODE_ENV !== "development") notFound();
  const origin = "http://127.0.0.1:3180";
  const isolated =
    demoEnabled() &&
    process.env.VIDEO_DEMO === "1" &&
    process.env.APP_ORIGIN === origin &&
    (await headers()).get("host") === "127.0.0.1:3180";
  const row = isolated
    ? one(
        "SELECT a.id,a.ref,d.doc FROM applications a JOIN application_documents d ON d.aid=a.id WHERE a.status='REPORT_READY' ORDER BY CASE WHEN lower(d.kind)='patta' THEN 0 ELSE 1 END LIMIT 1",
      )
    : null;
  return (
    <VideoGuide
      data={
        row && process.env.VIDEO_PASSWORD
          ? {
              aid: String(row.id),
              ref: String(row.ref),
              doc: String(row.doc),
              password: process.env.VIDEO_PASSWORD,
            }
          : null
      }
    />
  );
}
