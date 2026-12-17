import { requireRole } from "@/lib/session";
import Frame from "@/components/citizen/Frame";
import { Overview } from "@/components/citizen/Overview";
import { demoEnabled } from "@/lib/demo";
export default async function Page() {
  await requireRole("citizen");
  return (
    <Frame section="dashboard">
      <Overview demo={demoEnabled()} />
    </Frame>
  );
}
