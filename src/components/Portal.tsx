"use client";
import { Start, Dashboard } from "./requests/Common";
import type { Summary } from "@/lib/applications";

import Link from "next/link";
import { useState, useRef } from "react";
import {
  BadgeCheck,
  LogOut,
  ChevronDown,
  ArrowLeft,
  ClipboardList,
  Files,
} from "lucide-react";
import { Brand, Switcher, useLanguage } from "./shared";
import { Services } from "./Services";
import { findService } from "@/config/services";
import { translations } from "@/config/requirements";
import { districts, tamilDistricts, type Account } from "@/lib/validation";
import { useLand } from "./land/lang";
import { post } from "./post";
export function AccountBar({
  user,
  home = false,
}: {
  user: Account;
  home?: boolean;
}) {
  const { t, ta } = useLanguage(),
    [failed, set] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const citizen = user.role === "citizen";
  const title = citizen
    ? t("My Dashboard", "எனது முகப்பு")
    : t("Department Dashboard", "துறை முகப்பு");
  const dashboard = "/" + user.role + "/dashboard";
  return (
    <div className="account">
      <div className="wrap">
        {!home && <Brand />}
        <nav>
          {!home && <Link href="/">{t("Home", "முகப்பு")}</Link>}
          <Link href={dashboard}>{title}</Link>
          {citizen && (
            <Link href="/citizen/properties">
              {t("My Properties", "எனது சொத்துகள்")}
            </Link>
          )}
          {citizen && (
            <Link href={dashboard + "#services"}>
              {t("Citizen Services", "குடிமக்கள் சேவைகள்")}
            </Link>
          )}
        </nav>
        <Switcher />
        <button className="avatar" onClick={() => ref.current?.showModal()}>
          <span>{user.name[0]}</span>
          <span>
            {user.name}
            <small>{t("Profile", "சுயவிவரம்")}</small>
          </span>
          <ChevronDown size={16} />
        </button>
        <button
          className="btn outlineBtn logout"
          onClick={async () => {
            if ((await post({ action: "logout" })).ok) {
              for (const key of Object.keys(sessionStorage))
                if (key.startsWith("ent-request-"))
                  sessionStorage.removeItem(key);
              location.replace("/");
            } else set(true);
          }}
        >
          <LogOut size={17} />
          {t("Logout", "வெளியேறு")}
        </button>
        {failed && (
          <span role="alert">
            {t("Sign out failed. Retry.", "மீண்டும் முயலவும்.")}
          </span>
        )}
        <dialog ref={ref}>
          <div className="panel">
            <h2>{t("Profile", "சுயவிவரம்")}</h2>
            <strong>{user.name}</strong>
            <p>{user.reference}</p>
            {citizen ? (
              <>
                <p>{user.language === "ta" ? "தமிழ்" : "English"}</p>
                {user.district && (
                  <p>
                    {ta
                      ? tamilDistricts[districts.indexOf(user.district)]
                      : user.district}
                  </p>
                )}
              </>
            ) : (
              <p>{t(user.position || "Officer", "அலுவலர்")}</p>
            )}
            <button
              className="btn primary"
              onClick={() => ref.current?.close()}
            >
              {t("Close", "மூடு")}
            </button>
          </div>
        </dialog>
      </div>
    </div>
  );
}
export default function Portal({
  user,
  id,
  success = false,
  land,
  demo,
  total = 0,
  rows = [],
  pid,
}: {
  user: Account;
  id?: string;
  success?: boolean;
  demo?: boolean;
  total?: number;
  rows?: Summary[];
  pid?: string;
  land?: {
    ref: string;
    name: string;
    place: string;
    survey: string;
    role: string;
  };
}) {
  const { t, ta } = useLanguage(),
    s = findService(id ?? null),
    dept = user.role === "department";
  const { l } = useLand();
  const title = s && (ta ? s.ta : s.title);
  return (
    <>
      {(success || !s || dept) && <AccountBar user={user} />}
      <main className="portal">
        {demo && (
          <div className="caution wrap">
            {t(
              "Demo records — No live government connection",
              "கற்பனைப் பதிவுகள் — நேரடி அரசு இணைப்பு இல்லை",
            )}
          </div>
        )}
        {success ? (
          <section className="panel success">
            <small>
              {t(
                "Step 3 of 3 · Registration complete",
                "படி 3 / 3 · பதிவு நிறைவு",
              )}
            </small>
            <BadgeCheck size={68} />
            <h1>{t("Your account is ready!", "உங்கள் கணக்கு தயார்!")}</h1>
            <p>
              {t(
                "Welcome to " + brand + ", your digital land companion.",
                brand + " தளத்திற்கு வரவேற்கிறோம். " + tamilTagline,
              )}
            </p>
            <strong>{user.reference}</strong>
            <p>
              {t(
                "Internal account reference only. Mobile verification does not establish identity or land ownership.",
                "இது தளத்தின் கணக்கு எண் மட்டுமே. கைபேசி சரிபார்ப்பு அடையாளத்தையோ நில உரிமையையோ உறுதிப்படுத்தாது.",
              )}
            </p>
            <Link
              className="btn primary"
              href={s?.workflowRoute || "/citizen/dashboard"}
            >
              {title
                ? t("Continue with " + title, title + " சேவையைத் தொடர்க")
                : t("Go to my dashboard", "எனது முகப்புக்குச் செல்க")}
            </Link>
          </section>
        ) : s ? (
          <section className="wrap intro">
            <Link className="back" href="/citizen/dashboard">
              <ArrowLeft size={17} />
              {t("Back to dashboard", "முகப்புக்குத் திரும்பு")}
            </Link>
            <span className="tile" style={{ background: s.color }}>
              <s.icon />
            </span>
            <h1>{title}</h1>
            <p>{ta ? s.detail : s.description}</p>
            <div className="sheet handoff">
              {land ? (
                <>
                  <strong>
                    {land.name || land.ref} · {land.survey}
                  </strong>
                  <span>{land.place}</span>
                  <span>
                    {l("role")} · {l(land.role)}
                  </span>
                </>
              ) : (
                <span>
                  {t(
                    "Assisted entry without a property",
                    "சொத்து விவரமின்றி உதவி",
                  )}
                </span>
              )}
              <Link
                className="back"
                href={"/citizen/properties?service=" + s.id}
              >
                {t("Change property", "சொத்தை மாற்று")}
              </Link>
            </div>
            <Start service={s.id} pid={pid} rows={rows} />
            <div className="needs">
              {[
                s.fields,
                Array.from(
                  new Set([
                    ...s.documents,
                    ...(land &&
                    ["child", "grandchild", "heir", "spouse"].includes(
                      land.role,
                    )
                      ? ["Legal heir certificate", "Death certificate"]
                      : land?.role === "purchaser"
                        ? ["Relevant deed"]
                        : []),
                  ]),
                ),
              ].map((list, i) => (
                <article key={i}>
                  {i ? <Files /> : <ClipboardList />}
                  <h2>
                    {i
                      ? t("Suggested supporting documents", "உதவும் ஆவணங்கள்")
                      : t("Suggested information", "தேவைப்படக்கூடிய தகவல்கள்")}
                  </h2>
                  <ul>
                    {list.map((v) => (
                      <li key={v}>{ta ? translations[v] : v}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
            <p className="notice">
              {t(
                "Preparation guidance only. You decide which records to share.",
                "தயாரிப்புக்கான வழிகாட்டல் மட்டுமே. பகிரும் ஆவணங்களை நீங்களே தேர்வு செய்யலாம்.",
              )}
            </p>
          </section>
        ) : (
          <>
            <section className="welcome">
              <div className="wrap">
                <h1>
                  {dept
                    ? t("Department Dashboard", "துறை முகப்பு")
                    : t("Welcome, ", "வரவேற்கிறோம், ") + user.name}
                </h1>
                <p>
                  {dept
                    ? t("Welcome, ", "வரவேற்கிறோம், ") +
                      user.name +
                      " · " +
                      t(user.position || "Officer", "அலுவலர்")
                    : t(
                        "Choose a service to begin your land-record request.",
                        "நிலப் பதிவு கோரிக்கையைத் தொடங்கச் சேவையைத் தேர்ந்தெடுக்கவும்.",
                      )}
                </p>
                {!dept && (
                  <div>
                    <BadgeCheck size={19} />
                    {t("Mobile verified", "கைபேசி சரிபார்க்கப்பட்டது")} ·{" "}
                    {t("Internal reference", "கணக்கு எண்")} {user.reference}
                  </div>
                )}
              </div>
            </section>
            {!dept && (
              <div className="wrap sheet dashland">
                <h2>
                  {l("properties")} · {total}
                </h2>
                <Link className="btn outlineBtn" href="/citizen/properties">
                  {t("Manage properties", "சொத்துகளை நிர்வகிக்கவும்")}
                </Link>
                <Link className="btn primary" href="/citizen/properties/new">
                  + {l("add")}
                </Link>
              </div>
            )}
            <Dashboard rows={rows} dept={dept} />
            {!dept && (
              <Services
                choose={(service) => location.assign(service.workflowRoute)}
              />
            )}
          </>
        )}
      </main>
    </>
  );
}
import { brand, tamilTagline } from "@/config/brand";
