import { brand, tagline } from "@/config/brand";
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "@fontsource-variable/noto-sans-tamil";
import "./globals.css";
import "./portal.css";
import "./land.css";
import "./requests.css";
import "./ai.css";
import "./citizen.css";
import "./department.css";
import "./risk.css";
import "./land9.css";
import { Language } from "@/components/shared";
export const metadata = {
  title: { default: brand, template: "%s | " + brand },
  description:
    tagline + " for Tamil Nadu land records, family and citizen services.",
  openGraph: { title: brand, description: tagline, siteName: brand },
  icons: { icon: "/logo.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <Language>{children}</Language>
      </body>
    </html>
  );
}
