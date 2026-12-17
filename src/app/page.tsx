import Home from "@/components/Home";
import { current } from "@/lib/session";
export default async function Page() {
  return <Home user={await current()} />;
}
