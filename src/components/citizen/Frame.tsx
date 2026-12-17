import { current } from "@/lib/session";
import { hub } from "@/lib/hub";
import CitizenLayout from "./Layout";
export default async function Frame({
  children,
  section,
}: {
  children: React.ReactNode;
  section: string;
}) {
  const user = await current();
  if (user?.role !== "citizen") return children;
  return (
    <CitizenLayout
      initial={structuredClone(hub(user, section))}
      section={section}
    >
      {children}
    </CitizenLayout>
  );
}
