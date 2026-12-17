import AuthPage from "@/components/AuthPage";
export const metadata = { title: "Citizen Registration" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ service?: string | string[] }>;
}) {
  return (
    <AuthPage mode="citizen/register" service={(await searchParams).service} />
  );
}
