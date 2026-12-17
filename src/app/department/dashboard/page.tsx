import { requireRole } from "@/lib/session";
import { department } from "@/lib/investigation/office";
import DepartmentLayout from "@/components/department/Department";
export default async function Page() {
  const user = await requireRole("department");
  return (
    <DepartmentLayout user={user} initial={department(user)} view="overview" />
  );
}
