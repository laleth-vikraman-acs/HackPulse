import Home from "@/components/Home";
import { current } from "@/lib/session";
export default async function Page() {
  return (
    <Home
      demo={process.env.NODE_ENV === "development"}
      user={await current()}
    />
  );
}
