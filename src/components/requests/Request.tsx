"use client";
import { Tracking } from "../citizen/Tracking";
import Analyze from "../Analyze";
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import {
  Check,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
} from "lucide-react";
import { useLand } from "../land/lang";
import {
  flows,
  labels,
  tr,
  status,
  checkAnswers,
  ready,
  formSchema,
  checklist,
  type Entry,
  type Doc,
  type Form,
  type Place,
} from "@/lib/requests";
import { findService } from "@/config/services";
import { base, post, PlaceCard } from "./Common";
import { Questions } from "./Questions";
import { Upload } from "./Upload";
import { Info, Viewer } from "./Viewer";
const errors: Record<string, string> = {
  missing:
    "Record why a certificate is missing.|சான்று இல்லாத காரணத்தைப் பதிவு செய்யவும்.",
  required: "Complete the fields marked *.|* குறித்த புலங்களை நிரப்பவும்.",
  number: "Enter a positive whole number.|நேர்ம முழு எண்ணை உள்ளிடவும்.",
  area: "Check area values and units.|பரப்பு மற்றும் அலகைச் சரிபார்க்கவும்.",
  date: "Check the date or registration year.|தேதி அல்லது பதிவு ஆண்டைச் சரிபார்க்கவும்.",
  stale:
    "Another edit was saved. Reload and compare before continuing.|மற்றொரு மாற்றம் உள்ளது. மீண்டும் திறந்து சரிபார்க்கவும்.",
  property:
    "Property changed. Select the current property again and check answers.|சொத்து மாறியுள்ளது. மீண்டும் தேர்ந்து பதில்களைச் சரிபார்க்கவும்.",
  expired:
    "Session ended. Sign in in another tab, then retry here.|அமர்வு முடிந்தது. வேறு தாவலில் உள்நுழைந்து இங்கே மீண்டும் முயலவும்.",
  readable:
    "Attach a land document and confirm it is at least partly readable. Without one, try Resolution Checklist.|ஒரு ஆவணத்தை இணைத்து ஓரளவு படிக்க முடிவதை உறுதிசெய்க. இல்லையென்றால் தீர்வுப் பட்டியலைப் பார்க்கவும்.",
  limit:
    "Too much evidence. Remove a file and retry.|கோப்பின் அளவு அதிகம். சிலவற்றை நீக்கவும்.",
  consent: "Confirm the declaration to submit.|சமர்ப்பிக்க ஒப்புதலை உறுதிசெய்க.",
  invalid:
    "Please check your entries and email.|உள்ளீடுகளையும் மின்னஞ்சலையும் சரிபார்க்கவும்.",
};
export default function Request({
  app,
  dept,
  places,
  sent,
}: {
  app: Entry;
  dept: boolean;
  places: Place[];
  sent: boolean;
}) {
  const { t, ta } = useLand(),
    { id, service, place, profile } = app,
    s = findService(service)!,
    f = flows[service],
    draft = app.status === "DRAFT",
    success = sent && !draft && !dept;
  const [tab, selectTab] = useState(0);
  const [form, change] = useState(app.form),
    [docs, records] = useState(app.docs),
    [busy, lock] = useState(false),
    [saving, saveState] = useState("saved"),
    [error, fail] = useState(""),
    [consent, agree] = useState(false),
    [view, preview] = useState<{ d: Doc; kind: string }>(),
    [choosing, choose] = useState(false),
    [editing, edit] = useState(false);
  const version = useRef(app.version),
    latest = useRef(app.form),
    saved = useRef(app.form),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    pending = useRef(Promise.resolve(true));
  const key = "ent-request-" + id;
  function patch(delta: Partial<Form>) {
    const next = { ...latest.current, ...delta };
    latest.current = next;
    change(next);
    agree(false);
    saveState("saving");
    fail("");
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({ version: version.current, form: next }),
      );
    } catch {}
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flush(), 550);
  }
  function flush() {
    clearTimeout(timer.current);
    pending.current = pending.current.then(async () => {
      const data = latest.current;
      if (saved.current === data) return true;
      try {
        const result = await post({
          action: "save",
          id,
          form: data,
          version: version.current,
        });
        version.current = result.version;
        saved.current = data;
        if (latest.current === data) {
          saveState("saved");
          fail("");
          try {
            sessionStorage.removeItem(key);
          } catch {}
        } else
          sessionStorage.setItem(
            key,
            JSON.stringify({ version: result.version, form: latest.current }),
          );
        return true;
      } catch (e) {
        saveState("failed");
        fail((e as Error).message);
        return false;
      }
    });
    return pending.current;
  }
  useEffect(() => {
    if (!draft) return;
    try {
      const raw = sessionStorage.getItem(key);
      if (raw) {
        const cache = JSON.parse(raw);
        if (
          !formSchema.safeParse(cache.form).success ||
          cache.form.links.some(
            (l: { id: string }) => !app.docs.some((d) => d.id === l.id),
          )
        ) {
          queueMicrotask(() => fail("stale"));
          return;
        }
        if (cache.version === app.version)
          queueMicrotask(() => patch(cache.form));
        else if (JSON.stringify(cache.form) !== JSON.stringify(app.form))
          queueMicrotask(() => fail("stale"));
        else sessionStorage.removeItem(key);
      }
    } catch {}
    function warn(e: BeforeUnloadEvent) {
      if (latest.current !== saved.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    function hide() {
      if (document.hidden && latest.current !== saved.current) void flush();
    }
    window.addEventListener("beforeunload", warn);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("visibilitychange", hide);
      clearTimeout(timer.current);
    };
    // Restore only when opening the authenticated draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  const step = draft ? form.step : 5;
  function next(n: number) {
    try {
      if (n >= 3 && n > step) checkAnswers(service, form);
      if (n === 4) {
        ready(service, form);
        if (!formSchema.safeParse(form).success) throw Error("invalid");
      }
      if (n === 1) {
        choose(true);
        window.scrollTo(0, 0);
        return;
      }
      choose(false);
      patch({ step: n });
      window.scrollTo(0, 0);
    } catch (e) {
      fail((e as Error).message);
    }
  }
  async function action(type: string, pid?: string) {
    if (busy) return;
    lock(true);
    fail("");
    try {
      if (type === "download") {
        await (await import("./receipt")).download(app, ta);
        return;
      }
      if (type === "submit") {
        if (!consent) throw Error("consent");
        ready(service, form);
        if (!formSchema.safeParse(form).success) throw Error("invalid");
      }
      if (draft && !(await flush())) return;
      if (type === "save") {
        location.assign(base);
        return;
      }
      await post({
        action: type,
        id,
        pid: pid || null,
        form: type === "submit" ? form : undefined,
        version: version.current,
        consent,
      });
      if (type === "submit") location.replace(base + "/" + id + "?sent=1");
      else location.reload();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      lock(false);
    }
  }
  const steps = [
    t("Property", "சொத்து"),
    t("Grievance details", "குறை விவரம்"),
    t("Supporting documents", "ஆதார ஆவணங்கள்"),
    t("Review", "சரிபார்ப்பு"),
    t("Submitted", "சமர்ப்பித்தது"),
  ];
  const warning = t(
    "This request is for e-Nizha_Thozhan review only. It does not constitute official government filing or approval.",
    "இது e-Nizha_Thozhan பரிசீலனைக்கு மட்டுமே. அரசு விண்ணப்பமோ ஒப்புதலோ அல்ல.",
  );
  const title = ta ? s.ta : s.title;
  const editButton = (n: number) =>
    draft && <button onClick={() => next(n)}>{t("Edit", "திருத்து")}</button>;
  const receipt = (
    <button
      className="btn outlineBtn"
      disabled={busy}
      onClick={() => action("download")}
    >
      {t("Download acknowledgement", "ஒப்புகையைப் பதிவிறக்கு")}
    </button>
  );
  const pendingItems = checklist(service, form, place, docs).filter(
    (r) => !r.links.length && !form.missing[r.kind],
  );
  const when = (n: number) =>
    new Date(n).toLocaleString(ta ? "ta-IN" : "en-IN", {
      timeZone: "Asia/Kolkata",
    });
  const alert = error && (
    <div role="alert" className="caution">
      {tr(
        errors[error] ||
          "Unable to complete. Retry.|முடிக்க முடியவில்லை. மீண்டும் முயலவும்.",
        ta,
      )}{" "}
      {error === "expired" && (
        <a target="_blank" href="/citizen/login">
          {t("Sign in", "உள்நுழைக")}
        </a>
      )}{" "}
      {error === "stale" && (
        <button onClick={() => location.reload()}>
          {t("Reload", "மீண்டும் திற")}
        </button>
      )}
    </div>
  );
  return (
    <>
      <div className="row">
        <Link href={dept ? "/department/applications" : base}>
          ← {t("Applications", "விண்ணப்பங்கள்")}
        </Link>
        <strong className="service4">
          <s.icon size={20} />
          {title}
        </strong>
        {draft ? (
          <small aria-live="polite">
            {saving === "saved" ? (
              t("All changes saved", "சேமிக்கப்பட்டது")
            ) : saving === "saving" ? (
              t("Saving…", "சேமிக்கிறது…")
            ) : (
              <button onClick={() => flush()}>
                {t(
                  "Unable to save — Retry",
                  "சேமிக்க முடியவில்லை — மீண்டும் முயலவும்",
                )}
              </button>
            )}
          </small>
        ) : (
          <span className="pill4">{tr(status[app.status], ta)}</span>
        )}
      </div>
      {(draft || success) && (
        <div className="steps4">
          {steps.map((label, i) =>
            !place && i === 0 ? null : (
              <button
                key={i}
                aria-current={step === i + 1 ? "step" : undefined}
                disabled={busy || !draft || i + 1 >= step}
                onClick={() => next(i + 1)}
              >
                <b>
                  {step > i + 1 || success ? (
                    <Check size={17} />
                  ) : (
                    i + (place ? 1 : 0)
                  )}
                </b>
                {label}
              </button>
            ),
          )}
        </div>
      )}
      {!draft && (
        <section className="sheet">
          <div className="row">
            {success && <CheckCircle2 className="tick4" size={54} />}
            <h1>
              {success
                ? t(
                    "Your request has been submitted successfully!",
                    "கோரிக்கை வெற்றிகரமாகச் சமர்ப்பிக்கப்பட்டது!",
                  )
                : app.ref}
            </h1>
          </div>
          {success && <h2>{app.ref}</h2>}
          <strong>
            {title} · {when(app.submitted)}
          </strong>
          {place && <PlaceCard p={place} />}
          <p>
            {app.docs.length} {t("files", "கோப்புகள்")} ·{" "}
            {Object.keys(form.missing).length} {t("missing", "இல்லாதவை")}
          </p>
          <p>{warning}</p>
          <div className="launch">
            {dept ? (
              app.status === "SUBMITTED" && (
                <button
                  className="btn primary"
                  disabled={busy}
                  onClick={() => action("review")}
                >
                  {t("Start review", "பரிசீலனையைத் தொடங்கு")}
                </button>
              )
            ) : (
              <>
                {success && (
                  <Link className="btn primary" href={base + "/" + id}>
                    {t("View application", "விண்ணப்பத்தைப் பார்க்க")}
                  </Link>
                )}
                {receipt}
                <Link href="/citizen/dashboard">
                  {t("Go to dashboard", "முகப்புக்குச் செல்")}
                </Link>
                <Link href="/citizen/dashboard#services">
                  {t("Start another request", "மற்றொரு கோரிக்கை")}
                </Link>
              </>
            )}
          </div>
        </section>
      )}
      {!draft && !success && (
        <Tracking app={app} dept={dept} tab={tab} select={selectTab} />
      )}
      {draft && choosing && (
        <section className="sheet">
          <h2>{steps[0]}</h2>
          <p>
            {t(
              "Changing property keeps existing answers and attachments. Check them before submission.",
              "சொத்தை மாற்றினாலும் பதில்களும் இணைப்புகளும் இருக்கும். சரிபார்க்கவும்.",
            )}
          </p>
          {places.map((p) => (
            <button
              className="btn outlineBtn"
              key={p.id}
              disabled={busy}
              onClick={() => action("change", p.id)}
            >
              {p.ref} · {p.village} {p.survey}
            </button>
          ))}
          {!f.property && (
            <button onClick={() => action("change")}>
              {t("Continue without property", "சொத்து இல்லாமல் தொடர்க")}
            </button>
          )}
          <Link target="_blank" href="/citizen/properties/new">
            {t(
              "Add property in new tab, then reload",
              "புதிய தாவலில் சொத்தைச் சேர்த்து மீண்டும் திறக்கவும்",
            )}
          </Link>
          <button onClick={() => choose(false)}>{t("Cancel", "ரத்து")}</button>
        </section>
      )}
      {step === 2 && (
        <>
          <h1>{tr(f.heading, ta)}</h1>
          {place && <PlaceCard p={place} />}
          <section className="sheet">
            <div className="row">
              <h2>
                {f.mode === "private"
                  ? t("Collection details", "தொகுப்பு விவரம்")
                  : steps[1]}
              </h2>
              {f.fields.some((x) => x.required) && (
                <small>* {t("Required", "அவசியம்")}</small>
              )}
            </div>
            <Questions service={service} form={form} patch={patch} />
          </section>
        </>
      )}
      {step === 3 && (
        <Upload
          app={{ ...app, form, docs }}
          patch={patch}
          add={(d) =>
            records((old) =>
              old.some((o) => o.id === d.id) ? old : [d, ...old],
            )
          }
          busy={lock}
        />
      )}
      {!success && (draft || tab < 2) && step >= 4 && (
        <>
          {draft && (
            <div>
              <h1>{t("Review your application", "விண்ணப்பத்தைச் சரிபார்க்கவும்")}</h1>
              <p>
                {t(
                  "Check your information before submitting it for department review.",
                  "துறை பரிசீலனைக்கு முன் விவரங்களைச் சரிபார்க்கவும்.",
                )}
              </p>
            </div>
          )}
          <section hidden={tab === 1} className="sheet">
            <div className="row">
              <h3>{t("Citizen details", "குடிமக்கள் விவரம்")}</h3>
              {draft && (
                <button onClick={() => edit(!editing)}>
                  {t("Edit contact preferences", "தொடர்பு விருப்பம் மாற்று")}
                </button>
              )}
            </div>
            <div className="row">
              <strong>{profile.name}</strong>
              <span>✓ {profile.mobile}</span>
              <span>{form.email || "—"}</span>
              {form.language === "ta" ? "தமிழ்" : "English"}
            </div>
            {editing && (
              <div className="pair">
                <label>
                  {t("Email", "மின்னஞ்சல்")}
                  <input
                    type="email"
                    maxLength={254}
                    value={form.email}
                    onChange={(e) => patch({ email: e.target.value })}
                  />
                </label>
                <label>
                  {t("Preferred language", "விருப்ப மொழி")}
                  <select
                    value={form.language}
                    onChange={(e) =>
                      patch({ language: e.target.value as "ta" | "en" })
                    }
                  >
                    <option value="en">English</option>
                    <option value="ta">தமிழ்</option>
                  </select>
                </label>
              </div>
            )}
            <div className="row">
              <h3>{steps[0]}</h3>
              {editButton(1)}
            </div>
            {place ? (
              <PlaceCard p={place} />
            ) : (
              <p>{t("Without property", "சொத்து விவரம் இல்லை")}</p>
            )}
          </section>
          <section hidden={tab === 1} className="sheet">
            <div className="row">
              <h3>{title}</h3>
              {editButton(2)}
            </div>
            <Questions service={service} form={form} />
          </section>
          <section className="sheet">
            <div className="row">
              <h3>{steps[2]}</h3>
              {editButton(3)}
            </div>
            {form.links.map((l) => {
              const d = docs.find((d) => d.id === l.id)!;
              return (
                <div key={l.id + l.kind} className="record">
                  <strong>
                    {tr(labels[l.kind], ta)} ·{" "}
                    {d.origin === id
                      ? t("Uploaded", "பதிவேற்றம்")
                      : t("Reused", "மீண்டும் பயன்படுத்தியது")}
                  </strong>
                  <span>
                    {[l.label, l.year, l.date, l.survey, l.description]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  <Info d={d} />
                  <Analyze scope={id} doc={d.id} />
                  <button onClick={() => preview({ d, kind: l.kind })}>
                    {t("Preview", "முன்னோட்டம்")}
                  </button>
                </div>
              );
            })}
            {Object.entries(form.missing).map(([k, m]) => (
              <p className="caution" key={k}>
                {tr(labels[k], ta)} · {tr(m.reason, ta)} {m.note}
              </p>
            ))}
            <h3>{t("Preliminary checklist", "முதற்கட்டப் பட்டியல்")}</h3>
            <p>
              {form.links.length} {t("attachments", "இணைப்புகள்")} ·{" "}
              {Object.keys(form.missing).length} {t("unavailable", "இல்லை")}
            </p>
            <p>
              {t("Not supplied", "அளிக்கப்படாதவை")} ·{" "}
              {pendingItems.map((r) => tr(labels[r.kind], ta)).join(", ") ||
                "—"}
            </p>
            <small>
              {t(
                "All claims and documents need verification. Suggestions are general preparation guidance.",
                "அனைத்து தகவல்களையும் சரிபார்க்க வேண்டும். இவை பொதுவான பரிந்துரைகள்.",
              )}
            </small>
          </section>
          {draft && (
            <section className="sheet">
              <p className="notice">
                <ShieldCheck />
                {warning}
              </p>
              <label className="check">
                <input
                  name="consent"
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => agree(e.target.checked)}
                />
                {t(
                  "I confirm that the information provided is accurate to the best of my knowledge and authorize the submitted documents to be reviewed for this request.",
                  "எனக்குத் தெரிந்தவரை தகவல் சரியானது என உறுதிப்படுத்தி, இந்தக் கோரிக்கைக்காக இணைத்த ஆவணங்களைப் பரிசீலிக்க அனுமதிக்கிறேன்.",
                )}
              </label>
            </section>
          )}
        </>
      )}
      {view && (
        <Viewer
          id={id}
          d={view.d}
          kind={view.kind}
          close={() => preview(undefined)}
        />
      )}
      {form.links.length > 0 && saving === "saved" && (
        <Analyze chat scope={id} doc={form.links[0].id} />
      )}
      {draft ? (
        <div className="bar4">
          {alert}
          <div className="row">
            {(step > 2 || place) && (
              <button disabled={busy} onClick={() => next(step - 1)}>
                <ArrowLeft size={16} />
                {step === 2 ? steps[0] : t("Back", "பின்")}
              </button>
            )}
            <button
              disabled={busy}
              className="btn outlineBtn"
              onClick={() => action("save")}
            >
              {f.mode === "private"
                ? t("Save privately", "தனியாகச் சேமி")
                : t("Save as draft", "வரைவாகச் சேமிக்கவும்")}
            </button>
            <button
              disabled={busy}
              className="btn primary"
              onClick={() => (step === 4 ? action("submit") : next(step + 1))}
            >
              {step === 4
                ? t("Submit for review", "பரிசீலனைக்குச் சமர்ப்பிக்கவும்")
                : step === 3 && f.mode === "private"
                  ? t("Request department review", "துறை பரிசீலனை கோருக")
                  : t("Save and continue", "சேமித்துத் தொடர்க")}
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      ) : (
        alert
      )}
    </>
  );
}
