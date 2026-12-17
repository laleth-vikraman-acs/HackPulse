"use client";
import Link from "next/link";
import { useState, useRef } from "react";
import Image from "next/image";
import {
  Eye,
  EyeOff,
  Landmark,
  UserRound,
  ArrowLeft,
  ArrowRight,
  CircleHelp,
} from "lucide-react";
import { Brand, Switcher, useLanguage } from "./shared";
import { brand, privacy, tamilTagline } from "@/config/brand";
import { findService, citizenPath } from "@/config/services";
import {
  requestSchema,
  districts,
  tamilDistricts,
  type Pending,
} from "@/lib/validation";
import { post } from "./post";
import { Otp } from "./Otp";
export default function Entry({
  mode,
  id,
  dev,
  initial,
}: {
  mode: string;
  id: string | null;
  dev: boolean;
  initial: Pending | null;
}) {
  const { t, ta } = useLanguage(),
    dept = mode === "department/login",
    reg = mode === "citizen/register",
    s = findService(id);
  const [pending, setPending] = useState(initial),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [show, toggle] = useState(false),
    [info, open] = useState("help");
  const dialog = useRef<HTMLDialogElement>(null),
    lock = useRef(false);
  const [lang, setLang] = useState(""),
    [district, setDistrict] = useState("");
  const messages: Record<string, string> = {
    mobile: t(
      "Enter a valid 10-digit Indian mobile number.",
      "சரியான 10 இலக்க இந்திய கைபேசி எண்ணை உள்ளிடவும்.",
    ),
    name: t("Enter your full name.", "முழுப் பெயரை உள்ளிடவும்."),
    email: t("Check your email address.", "மின்னஞ்சலைச் சரிபார்க்கவும்."),
    district: t(
      "Choose a listed district or leave it blank.",
      "பட்டியலில் தேர்ந்தெடுக்கவும் அல்லது காலியாக விடவும்.",
    ),
    consent: t("Consent is required to register.", "பதிவு செய்ய ஒப்புதல் தேவை."),
    test: t(
      "Use an approved test mobile number.",
      "அனுமதிக்கப்பட்ட சோதனை எண்ணைப் பயன்படுத்தவும்.",
    ),
    credentials: t(
      "Unable to sign in. Check your credentials.",
      "உள்நுழைய முடியவில்லை. விவரங்களைச் சரிபார்க்கவும்.",
    ),
    code: t("Incorrect code. Try again.", "குறியீடு தவறு. மீண்டும் முயலவும்."),
    expired: t(
      "This code has expired or was replaced. Request another.",
      "குறியீடு காலாவதியானது. புதிய குறியீட்டைக் கோரவும்.",
    ),
    locked: t(
      "Attempt limit reached. Request a new code.",
      "முயற்சி வரம்பை அடைந்துவிட்டீர்கள். புதிய குறியீட்டைக் கோரவும்.",
    ),
    cooldown: t(
      "Please wait one minute between codes.",
      "ஒரு நிமிடம் காத்திருந்து முயலவும்.",
    ),
    rate: t(
      "Too many attempts. Please try later.",
      "அதிக முயற்சிகள். பின்னர் முயலவும்.",
    ),
    register: t(
      "Number verified. Create an account to continue.",
      "எண் சரிபார்க்கப்பட்டது. தொடரக் கணக்கு உருவாக்கவும்.",
    ),
    signed: t(
      "You are already signed in. Return home.",
      "ஏற்கெனவே உள்நுழைந்துள்ளீர்கள். முகப்புக்குத் திரும்பவும்.",
    ),
    provider: t(
      "Verification unavailable. Please try later.",
      "இப்போது சரிபார்க்க இயலவில்லை. பின்னர் முயலவும்.",
    ),
    invalid: t("Check the required details.", "தேவையான விவரங்களைச் சரிபார்க்கவும்."),
  };
  const feedback = error
    ? messages[error] ||
      t(
        "Unable to continue. Please try again.",
        "தொடர இயலவில்லை. மீண்டும் முயலவும்.",
      )
    : "";
  async function submit(body: object) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    const result = await post(body);
    if (result.ok) {
      const service = findService(result.service);
      location.replace(
        dept
          ? "/department/dashboard"
          : result.created
            ? "/citizen/ready" + (service ? "?service=" + service.id : "")
            : service?.workflowRoute || "/citizen/dashboard",
      );
      return;
    }
    if (result.pending) setPending(result.pending);
    if (result.error) setError(result.error);
    lock.current = false;
    setBusy(false);
  }
  const help = t(
    dept ? "Access assistance" : "Help",
    dept ? "அணுகல் உதவி" : "உதவி",
  );
  const terms = t("Terms", "விதிமுறைகள்"),
    policy = t("Privacy", "தனியுரிமை");
  function showInfo(key: string) {
    open(key);
    dialog.current?.showModal();
  }
  const purpose = reg ? "register" : "login";
  const districtIndex = districts.indexOf(district);
  return (
    <main className={"auth " + (dept ? "official" : "")}>
      <section className="story">
        <Brand />
        <div>
          <Image
            src={dept ? "/survey.svg" : "/family.png"}
            alt=""
            width={1536}
            height={1024}
            sizes="45vw"
            preload
          />
          <h2>
            {dept
              ? t("Department Access", "துறை அணுகல்")
              : t(
                  "Your land journey starts here.",
                  "உங்கள் நிலப் பயணம் இங்கே தொடங்குகிறது.",
                )}
          </h2>
          <p>
            {dept
              ? t(
                  "Manage citizen requests and coordinate land-record reviews through a secure workspace.",
                  "குடிமக்கள் கோரிக்கைகளையும் நிலப் பதிவு ஆய்வுகளையும் பாதுகாப்பாக ஒருங்கிணைக்கவும்.",
                )
              : t(
                  "Access your land records, continue your applications and receive guidance in one secure place.",
                  "நிலப் பதிவுகளை அணுகவும், விண்ணப்பங்களைத் தொடரவும், ஒரே இடத்தில் வழிகாட்டுதல் பெறவும்.",
                )}
          </p>
        </div>
        <small lang="ta">{tamilTagline}</small>
      </section>
      <section className="workspace">
        <div className="between">
          <Link href="/">
            <ArrowLeft size={17} />
            {t("Back to homepage", "முகப்புக்குத் திரும்பு")}
          </Link>
          <Switcher />
        </div>
        <div className="panel authbox">
          {dev && !dept && (
            <small className="dev">
              {t(
                "Development mode · Test numbers only",
                "சோதனை முறை · சோதனை எண்கள் மட்டும்",
              )}
            </small>
          )}
          {reg && (
            <ol className="steps">
              {[
                t("Personal details", "விவரங்கள்"),
                t("Verify mobile", "சரிபார்ப்பு"),
                t("Complete", "நிறைவு"),
              ].map((label, i) => (
                <li
                  key={i}
                  aria-current={i === Number(!!pending) ? "step" : undefined}
                >
                  <b>{i + 1}</b>
                  {label}
                </li>
              ))}
            </ol>
          )}
          {s && !dept && (
            <div className="chosen">
              <s.icon />
              <div>
                <small>{t("Selected service", "தேர்ந்தெடுத்த சேவை")}</small>
                <strong>{ta ? s.ta : s.title}</strong>
              </div>
              <Link href="/#services">{t("Change", "மாற்று")}</Link>
            </div>
          )}
          <div hidden={!!pending} className="fields">
            {!reg && (
              <span className="tile">
                {dept ? <Landmark /> : <UserRound />}
              </span>
            )}
            <h1>
              {dept
                ? t("Department Login", "துறை உள்நுழைவு")
                : reg
                  ? t("Create your citizen account", "புதிய குடிமக்கள் பதிவு")
                  : t("Welcome back", "மீண்டும் வரவேற்கிறோம்")}
            </h1>
            <p>
              {dept
                ? t(
                    "Use your assigned department credentials.",
                    "துறை வழங்கிய உள்நுழைவு விவரங்களைப் பயன்படுத்தவும்.",
                  )
                : reg
                  ? t(
                      "Enter your details to get started with " + brand + ".",
                      brand + " தளத்தில் தொடங்க விவரங்களை உள்ளிடுங்கள்.",
                    )
                  : t(
                      "Sign in with your registered mobile number.",
                      "பதிவு செய்த கைபேசி எண்ணுடன் உள்நுழையவும்.",
                    )}
            </p>
            <form
              method="post"
              noValidate
              onInput={() => setError("")}
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget,
                  values = Object.fromEntries(new FormData(form));
                const data = dept
                  ? { action: "department", ...values }
                  : {
                      action: purpose,
                      mobile: values.mobile,
                      service: id,
                      ...(reg
                        ? {
                            profile: {
                              name: values.name,
                              email: values.email,
                              consent: !!values.consent,
                              language: values.language,
                              district,
                            },
                          }
                        : {}),
                    };
                const check = requestSchema.safeParse(data);
                if (!check.success) {
                  const field = String(check.error.issues[0].path.at(-1));
                  setError(messages[field] ? field : "invalid");
                  (form.elements.namedItem(field) as HTMLElement)?.focus();
                  return;
                }
                submit(data);
              }}
            >
              {dept ? (
                <>
                  <label>
                    {t(
                      "Department ID or registered email",
                      "துறை அடையாள எண் அல்லது மின்னஞ்சல்",
                    )}
                    <input name="login" autoComplete="username" required />
                  </label>
                  <label>
                    {t("Password", "கடவுச்சொல்")}
                    <span className="relative block">
                      <input
                        name="password"
                        id="password"
                        type={show ? "text" : "password"}
                        autoComplete="current-password"
                        required
                      />
                      <button
                        type="button"
                        className="eye"
                        aria-label={
                          show
                            ? t("Hide password", "மறை")
                            : t("Show password", "காட்டு")
                        }
                        onClick={() => toggle(!show)}
                      >
                        {show ? <EyeOff /> : <Eye />}
                      </button>
                    </span>
                  </label>
                </>
              ) : (
                <>
                  {reg && (
                    <label>
                      {t("Full name", "முழுப் பெயர்")}
                      <input name="name" autoComplete="name" required />
                    </label>
                  )}
                  <label>
                    {t("Mobile number", "கைபேசி எண்")}
                    <span className="phone">
                      <span>+91</span>
                      <input
                        required
                        name="mobile"
                        type="tel"
                        autoComplete="tel-national"
                        placeholder="00000 00000"
                      />
                    </span>
                  </label>
                  {reg && (
                    <>
                      <label>
                        {t("Email address (optional)", "மின்னஞ்சல் (விருப்பம்)")}
                        <input name="email" type="email" autoComplete="email" />
                      </label>
                      <div className="pair">
                        <label>
                          {t("Preferred language", "விருப்ப மொழி")}
                          <select
                            name="language"
                            value={lang || (ta ? "ta" : "en")}
                            onChange={(e) => setLang(e.target.value)}
                          >
                            <option value="en">English</option>
                            <option value="ta">தமிழ்</option>
                          </select>
                        </label>
                        <label>
                          {t("District (optional)", "மாவட்டம் (விருப்பம்)")}
                          <input
                            list="districts"
                            name="district"
                            placeholder={t("Search district", "தேடுக")}
                            value={
                              ta && districtIndex >= 0
                                ? tamilDistricts[districtIndex]
                                : district
                            }
                            onChange={(e) =>
                              setDistrict(
                                districts[
                                  tamilDistricts.indexOf(e.target.value)
                                ] ?? e.target.value,
                              )
                            }
                          />
                          <datalist id="districts">
                            {(ta ? tamilDistricts : districts).map((d) => (
                              <option value={d} key={d} />
                            ))}
                          </datalist>
                        </label>
                      </div>
                      <label className="agree">
                        <input required name="consent" type="checkbox" />
                        {t(
                          "I agree to the processing of my information for account creation and land-record assistance.",
                          "கணக்கு உருவாக்கவும் நிலப் பதிவு உதவிக்கும் என் தகவல்களைப் பயன்படுத்த ஒப்புக்கொள்கிறேன்.",
                        )}
                      </label>
                      <div className="policies">
                        <button
                          type="button"
                          onClick={() => showInfo("privacy")}
                        >
                          {policy}
                        </button>{" "}
                        ·{" "}
                        <button type="button" onClick={() => showInfo("terms")}>
                          {terms}
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}
              {feedback && !pending && <p role="alert">{feedback}</p>}
              <button className="btn primary" disabled={busy}>
                {busy
                  ? t("Please wait…", "காத்திருக்கவும்…")
                  : dept
                    ? t("Sign in securely", "பாதுகாப்பாக உள்நுழைக")
                    : reg
                      ? t("Continue to verification", "சரிபார்ப்புக்குத் தொடர்க")
                      : t("Send OTP", "ஒருமுறை கடவுச்சொல்லை அனுப்பவும்")}
                <ArrowRight size={18} />
              </button>
            </form>
            {!dept && (
              <p className="alternate">
                {reg
                  ? t("Already have an account? ", "ஏற்கெனவே கணக்கு உள்ளதா? ")
                  : t(
                      "New to " + brand + "? ",
                      brand + " தளத்திற்குப் புதியவரா? ",
                    )}
                <Link href={citizenPath(!reg, s)}>
                  {reg
                    ? t("Sign in", "உள்நுழைக")
                    : t("Create a citizen account", "கணக்கை உருவாக்கவும்")}
                </Link>
              </p>
            )}
          </div>
          {pending && (
            <Otp
              key={pending.id}
              busy={busy}
              pending={pending}
              error={feedback}
              back={() => {
                setPending(null);
                setError("");
              }}
              send={(code) =>
                submit(
                  code
                    ? { action: "verify", id: pending.id, purpose, code }
                    : { action: "resend", id: pending.id },
                )
              }
            />
          )}
          {error === "register" && (
            <Link href={citizenPath(true, s)}>
              {t("Create a citizen account", "புதிய பதிவு")}
            </Link>
          )}
        </div>
        <button className="assist" onClick={() => showInfo("help")}>
          <CircleHelp size={18} />
          {help}
        </button>
        <dialog ref={dialog} aria-labelledby="info">
          <div className="panel">
            <h2 id="info">
              {info === "privacy" ? policy : info === "terms" ? terms : help}
            </h2>
            <p>
              {info === "privacy"
                ? t(...privacy)
                : info === "terms"
                  ? t(
                      "Use your own number and accurate details. This independent platform offers guidance. Mobile verification does not prove identity or land ownership.",
                      "உங்கள் சொந்த எண்ணையும் சரியான விவரங்களையும் பயன்படுத்தவும். இந்தச் சுயாதீனத் தளம் வழிகாட்டுகிறது. கைபேசி சரிபார்ப்பு அடையாளம் அல்லது நில உரிமைக்கான சான்றல்ல.",
                    )
                  : dept
                    ? t(
                        "Contact your department administrator to obtain or restore access.",
                        "அணுகலைப் பெற உங்கள் துறை நிர்வாகியை அணுகவும்.",
                      )
                    : t(
                        "Enter your mobile number and the six-digit code within five minutes. Wait one minute to resend. Never share the code.",
                        "கைபேசி எண்ணையும் ஆறு இலக்கக் குறியீட்டையும் ஐந்து நிமிடங்களுக்குள் உள்ளிடுங்கள். மீண்டும் அனுப்ப ஒரு நிமிடம் காத்திருக்கவும். குறியீட்டைப் பகிர வேண்டாம்.",
                      )}
            </p>
            <button
              className="btn primary"
              onClick={() => dialog.current?.close()}
            >
              {t("Close", "மூடு")}
            </button>
          </div>
        </dialog>
      </section>
    </main>
  );
}
