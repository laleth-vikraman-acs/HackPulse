import AuthPage from "@/components/AuthPage";
export const metadata = { title: "Department Login" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ service?: string | string[] }>;
}) {
  return (
    <AuthPage mode="department/login" service={(await searchParams).service} />
  );
}
