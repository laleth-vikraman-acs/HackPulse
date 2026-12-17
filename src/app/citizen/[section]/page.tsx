import { requireRole } from "@/lib/session";
import Frame from "@/components/citizen/Frame";
import Workspace from "@/components/citizen/Workspace";
import { notFound } from "next/navigation";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  await requireRole("citizen");
  const { section } = await params;
  if (
    ![
      "documents",
      "assistant",
      "family",
      "actions",
      "notifications",
      "reports",
      "help",
      "settings",
    ].includes(section)
  )
    notFound();
  return (
    <Frame section={section}>
      <Workspace section={section} query={await searchParams} />
    </Frame>
  );
}
