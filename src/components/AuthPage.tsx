import Entry from "./Entry";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { current, pendingName } from "@/lib/session";
import { restore } from "@/lib/auth";
import { simulator } from "@/lib/otp";
import { findService } from "@/config/services";
export default async function AuthPage({
  mode,
  service,
}: {
  mode: string;
  service?: string | string[];
}) {
  const s = findService(typeof service === "string" ? service : null);
  const user = await current();
  if (user)
    redirect(
      user.role === "citizen" && s
        ? s.workflowRoute
        : "/" + user.role + "/dashboard",
    );
  const id = s?.id ?? null;
  const binding = (await cookies()).get(pendingName)?.value;
  return (
    <Entry
      key={mode + id}
      mode={mode}
      id={id}
      dev={simulator()}
      initial={
        binding && !mode.startsWith("department")
          ? restore(binding, mode.split("/")[1], id)
          : null
      }
    />
  );
}
