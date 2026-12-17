import AuthPage from "@/components/AuthPage";
export const metadata = { title: "Citizen Login" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ service?: string | string[] }>;
}) {
  return (
    <AuthPage mode="citizen/login" service={(await searchParams).service} />
  );
}
