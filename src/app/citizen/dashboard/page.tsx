import Portal from "@/components/Portal";
import { requireRole } from "@/lib/session";
export const metadata = { title: "Citizen Dashboard" };
export default async function Page() {
  return <Portal user={await requireRole("citizen")} />;
}
