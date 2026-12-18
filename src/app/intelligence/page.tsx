import { current } from "@/lib/session";
import { redirect, notFound } from "next/navigation";
import { z } from "zod";
import Studio from "@/components/Studio";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    scope: string;
    doc: string;
    chat?: string;
    page?: string;
    job?: string;
    reading?: string;
    enhanced?: string;
  }>;
}) {
  const user = await current();
  if (!user) redirect("/citizen/login");
  const { scope, doc, chat, page, job, reading, enhanced } = await searchParams;
  if (
    typeof scope !== "string" ||
    (scope !== "vault" &&
      !z.uuid().safeParse(scope.replace(/^p:/, "")).success) ||
    !z.uuid().safeParse(doc).success
  )
    notFound();
  return (
    <Studio
      scope={scope}
      id={doc}
      dept={user.role === "department"}
      startPage={z.coerce.number().int().min(1).max(1000).catch(1).parse(page)}
      sourceJob={z.uuid().catch("").parse(job)}
      reading={z.coerce
        .number()
        .int()
        .min(0)
        .max(10000)
        .catch(-1)
        .parse(reading)}
      enhanced={enhanced === "1"}
      chat={chat === "1"}
    />
  );
}
