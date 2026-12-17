import { current } from "@/lib/session";
import { redirect, notFound } from "next/navigation";
import { z } from "zod";
import Studio from "@/components/Studio";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ scope: string; doc: string; chat?: string }>;
}) {
  const user = await current();
  if (!user) redirect("/citizen/login");
  const { scope, doc, chat } = await searchParams;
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
      chat={chat === "1"}
    />
  );
}
