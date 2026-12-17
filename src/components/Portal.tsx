"use client";
import Link from "next/link";
import { useState, useRef } from "react";
import {
  BadgeCheck,
  LogOut,
  ChevronDown,
  ArrowLeft,
  Inbox,
  ClipboardList,
  Files,
} from "lucide-react";
import { Brand, Switcher, useLanguage } from "./shared";
import { Services } from "./Services";
import { findService } from "@/config/services";
import { translations } from "@/config/requirements";
import { districts, tamilDistricts, type Account } from "@/lib/validation";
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
            if ((await post({ action: "logout" })).ok) location.replace("/");
            else set(true);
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
}: {
  user: Account;
  id?: string;
  success?: boolean;
}) {
  const { t, ta } = useLanguage(),
    s = findService(id ?? null),
    dept = user.role === "department";
  const title = s && (ta ? s.ta : s.title);
  return (
    <>
      <AccountBar user={user} />
      <main className="portal">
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
            <div className="needs">
              {[s.fields, s.documents].map((list, i) => (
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
                "These suggestions are optional. Detailed application submission will be available in the next phase.",
                "இவை பரிந்துரைகள் மட்டுமே. விரிவான விண்ணப்பம் அடுத்த கட்டத்தில் கிடைக்கும்.",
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
            <div className="empty wrap">
              <Inbox />
              {dept
                ? t(
                    "No applications have been submitted yet.",
                    "இதுவரை விண்ணப்பங்கள் சமர்ப்பிக்கப்படவில்லை.",
                  )
                : t(
                    "You haven't started any applications yet.",
                    "இதுவரை நீங்கள் விண்ணப்பம் தொடங்கவில்லை.",
                  )}
            </div>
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
