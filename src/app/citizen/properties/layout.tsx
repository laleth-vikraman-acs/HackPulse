import Frame from "@/components/citizen/Frame";
export default function Layout({ children }: { children: React.ReactNode }) {
  return <Frame section="properties">{children}</Frame>;
}
