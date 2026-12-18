"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { brand, privacy } from "@/config/brand";
import type { Account } from "@/lib/validation";
import { AccountBar } from "./Portal";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowUp, ArrowLeft, X } from "lucide-react";
import { Header, Brand, useLanguage } from "@/components/shared";
import { Hero, PortalBar } from "@/components/Hero";
import { Services } from "@/components/Services";
import { citizenPath, type Service } from "@/config/services";
const links = ["about", "help", "privacy", "access"] as const;
type Panel = (typeof links)[number] | "steps" | Service;
export default function Home({
  user,
  demo,
}: {
  demo?: boolean;
  user: Account | null;
}) {
  const router = useRouter();
  const [panel, set] = useState<Panel | null>(null);
  const { t } = useLanguage();
  const labels = {
    about: t("About", "அறிமுகம்"),
    help: t("Help", "உதவி"),
    privacy: t("Privacy", "தனியுரிமை"),
    access: t("Accessibility", "அணுகல்தன்மை"),
    steps: t("How it works", "செயல்படும் முறை"),
  };
  return (
    <>
      <Header />
      {demo && (
        <Link
          href="/demo"
          className="block bg-teal-800 py-2 text-center text-sm font-semibold text-white"
        >
          {t("Explore the 3-minute demo", "3 நிமிட செயல்விளக்கம்")} ↗
        </Link>
      )}
      <main>
        <Hero open={() => set("steps")} />
        {user ? (
          <AccountBar user={user} home />
        ) : (
          <PortalBar open={() => set("help")} />
        )}
        <Services
          choose={(s) =>
            user?.role === "citizen"
              ? router.push(s.workflowRoute)
              : user
                ? router.push("/department/dashboard")
                : set(s)
          }
        />
      </main>
      <footer>
        <div className="wrap">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Brand />
            <nav>
              {links.map((k) => (
                <button key={k} onClick={() => set(k)}>
                  {labels[k]}
                </button>
              ))}
              <Link href="/#top">
                {t("Back to top", "மேலே செல்ல")}
                <ArrowUp size={16} />
              </Link>
            </nav>
          </div>
          <p>
            {t(
              "" +
                brand +
                " is an independent land-record assistance platform. Official ownership and record changes remain subject to the relevant authorities.",
              "" +
                brand +
                " ஒரு சுயாதீன நிலப் பதிவு உதவித் தளம். உரிமை மற்றும் பதிவு மாற்றங்கள் உரிய அதிகாரிகளின் முடிவுக்கு உட்பட்டவை.",
            )}
          </p>
        </div>
      </footer>
      {panel && (
        <PanelDialog
          panel={panel}
          title={
            typeof panel === "string"
              ? labels[panel]
              : t("Let's get started", "தொடங்கலாம்")
          }
          close={() => set(null)}
        />
      )}
    </>
  );
}
function PanelDialog({
  panel,
  title,
  close,
}: {
  panel: Panel;
  title: string;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t, ta } = useLanguage();
  useLayoutEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const future = t(
    "Document submission and request tracking are coming in a future phase.",
    "ஆவணச் சமர்ப்பிப்பு மற்றும் விண்ணப்ப நிலையைக் கண்காணிக்கும் வசதி பின்னர் கிடைக்கும்.",
  );
  return (
    <dialog
      ref={ref}
      aria-labelledby="title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="panel">
        <button
          className="close"
          aria-label={t("Close", "மூடு")}
          onClick={close}
        >
          <X />
        </button>
        {typeof panel !== "string" && (
          <span className="tile" style={{ background: panel.color }}>
            <panel.icon />
          </span>
        )}
        <h2 id="title">{title}</h2>
        {typeof panel !== "string" ? (
          <>
            <strong>{ta ? panel.ta : panel.title}</strong>
            <p>
              {t(
                "Create a citizen account or sign in to continue with " +
                  panel.title +
                  ".",
                panel.ta +
                  " சேவையைத் தொடர புதிய கணக்கை உருவாக்கவும் அல்லது உள்நுழையவும்.",
              )}
            </p>
            <Link className="btn primary" href={citizenPath(true, panel)}>
              {t("Register as a New Citizen", "புதிய குடிமக்கள் பதிவு")}
            </Link>
            <Link className="btn outlineBtn" href={citizenPath(false, panel)}>
              {t("Existing Citizen Login", "ஏற்கெனவே பதிவு செய்தவர் உள்நுழைவு")}
            </Link>
          </>
        ) : (
          {
            about: t(
              "" +
                brand +
                " helps Tamil Nadu families understand land records and find guidance for inheritance, boundaries and record corrections.",
              "தமிழ்நாட்டுக் குடும்பங்கள் நிலப் பதிவுகளைப் புரிந்துகொள்ளவும் வாரிசுரிமை, எல்லை மற்றும் பதிவுத் திருத்தம் குறித்து வழிகாட்டுதல் பெறவும் " +
                brand +
                " உதவுகிறது.",
            ),
            privacy: t(...privacy),
            access: t(
              "Use Tab to move between controls, Enter to select and Escape to close dialogs. Choose Tamil from the language menu. Reduced motion follows your device settings.",
              "நகர Tab, தேர்வு செய்ய Enter, சாளரத்தை மூட Escape விசைகளைப் பயன்படுத்துங்கள். மொழிப் பட்டியலில் தமிழைத் தேர்ந்தெடுக்கலாம். சாதன அமைப்பின்படி அசைவுகள் குறையும்.",
            ),
            help: (
              <>
                <strong>
                  {t("How do I find a service?", "சேவையை எப்படித் தேடுவது?")}
                </strong>
                <p>
                  {t(
                    "Search in English or Tamil, for example “FMB” or “பட்டா”. Select a card to see account options.",
                    "“FMB” அல்லது “பட்டா” எனத் தேடி ஒரு சேவையைத் தேர்வு செய்யுங்கள்.",
                  )}
                </p>
                <strong>
                  {t("Can I submit a request now?", "இப்போது விண்ணப்பிக்கலாமா?")}
                </strong>
                <p>{future}</p>
                <strong>
                  {t("What if I am missing documents?", "சில ஆவணங்கள் இல்லையா?")}
                </strong>
                <p>
                  {t(
                    "You can explore every service without documents.",
                    "ஆவணங்கள் இல்லாமலே எல்லாச் சேவைகளையும் பார்க்கலாம்.",
                  )}
                </p>
              </>
            ),
            steps: (
              <>
                <ol className="list-decimal pl-6">
                  {[
                    t("Choose your grievance.", "குறையைத் தேர்ந்தெடுங்கள்."),
                    t("Register as a citizen.", "குடிமகனாகப் பதிவு செய்யுங்கள்."),
                    t(
                      "Provide the relevant documents.",
                      "உரிய ஆவணங்களைச் சமர்ப்பியுங்கள்.",
                    ),
                    t(
                      "Receive guidance and track your request.",
                      "வழிகாட்டுதல் பெற்று விண்ணப்ப நிலையைக் கண்காணியுங்கள்.",
                    ),
                  ].map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ol>
                <p>{future}</p>
              </>
            ),
          }[panel]
        )}
        <button className="back" onClick={close}>
          <ArrowLeft size={17} />
          {t("Back", "திரும்பு")}
        </button>
      </div>
    </dialog>
  );
}
