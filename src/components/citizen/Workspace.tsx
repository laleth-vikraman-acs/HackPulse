"use client";
import dynamic from "next/dynamic";
const Kin = dynamic(() => import("../land9/Kin"), { ssr: false });
const Desk = dynamic(() => import("../land9/Desk"), { ssr: false });
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Upload,
  Grid2X2,
  List,
  FileText,
  Bell,
  Sparkles,
  UsersRound,
  Send,
  Volume2,
  Paperclip,
  Plus,
  Check,
} from "lucide-react";
import { useLanguage } from "../shared";
import { districts, tamilDistricts } from "@/lib/validation";
import { tr, labels, vault, status } from "@/lib/requests";
import type { Data, Member, Message } from "@/lib/hub";
import {
  Access,
  useHub,
  path,
  service,
  studio,
  words,
  when,
  send,
} from "./Layout";
import { Actions, target } from "./Overview";
import { uploadFile } from "./Tracking";

type Query = Record<string, string>;
const file = (id: string) => "/api/citizen?file&id=" + id;
const read = async (url: string) => {
  const r = await fetch(url);
  if (!r.ok) throw Error();
  return r.json();
};
function Options({ docs }: { docs: Data["docs"] }) {
  return (
    <>
      <option value="">—</option>
      {docs.map((d) => (
        <option key={d.id} value={d.id}>
          {d.name}
        </option>
      ))}
    </>
  );
}
function Properties() {
  const { data } = useHub();
  return (
    <>
      <option value="">—</option>
      {data.properties
        .filter((p) => p.state === "saved")
        .map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
    </>
  );
}
function Vault({ query }: { query: Query }) {
  const { ta, t } = useLanguage(),
    {
      data: { apps, docs, properties },
      act,
      refresh,
    } = useHub();
  const [q, set] = useState(""),
    [kind, filter] = useState(""),
    [grid, toggle] = useState(true),
    [order, sort] = useState("new"),
    [chosen, pick] = useState(query.doc || ""),
    [note, notify] = useState(""),
    [busy, lock] = useState(false),
    [max, more] = useState(12);

  const groups = [
    ["Patta", "Chitta", "land"],
    ["sale", "deed"],
    ["EC"],
    ["FMB"],
    ["A-Register"],
    ["heir", "death", "will"],
    ["partition"],
    ["tax"],
  ];
  const list = docs
    .filter(
      (d) =>
        (!chosen || d.id === chosen) &&
        (!kind ||
          (kind === "8"
            ? !groups.flat().includes(d.kind)
            : groups[+kind].includes(d.kind))) &&
        [d.name, labels[d.kind]]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .sort((a, b) =>
      order === "name"
        ? a.name.localeCompare(b.name)
        : order === "new"
          ? b.at - a.at
          : a.at - b.at,
    );
  return (
    <>
      <div className="between6">
        <div>
          <h1>{t("Document Vault", "ஆவணக் காப்பகம்")}</h1>
          <p>
            {t(
              "Keep your land records organized and accessible in one place.",
              "நில ஆவணங்களை ஒரே இடத்தில் பாதுகாப்பாக நிர்வகிக்கவும்.",
            )}
          </p>
        </div>
      </div>
      <form
        className="box6 row6"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = e.currentTarget,
            b = new FormData(f);
          lock(true);
          try {
            const r = await uploadFile(
              b.get("file") as File,
              String(b.get("kind")),
              String(b.get("previous")),
            );
            notify(
              r.duplicate
                ? t("Matching file already saved", "ஏற்கெனவே உள்ளது")
                : t("Saved privately", "தனிப்பட்ட முறையில் சேமிக்கப்பட்டது"),
            );
            pick(r.doc.id);
            set("");
            filter("");
            f.reset();
            refresh();
          } catch {
            notify(
              t(
                "Check file size and format.",
                "கோப்பு அளவு மற்றும் வகையைச் சரிபார்க்கவும்.",
              ),
            );
          } finally {
            lock(false);
          }
        }}
      >
        <label>
          {t("Category", "வகை")}
          <select name="kind">
            {vault.map((k) => (
              <option key={k} value={k}>
                {tr(labels[k], ta)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Previous version", "முந்தைய பதிப்பு")}
          <select name="previous">
            <Options docs={docs} />
          </select>
        </label>
        <input
          aria-label={t("Document", "ஆவணம்")}
          type="file"
          name="file"
          accept=".pdf,.jpg,.jpeg,.png"
          required
        />
        <button className="btn6 blue6" disabled={busy}>
          <Upload size={17} />
          {t("Upload Document", "ஆவணத்தைப் பதிவேற்றவும்")}
        </button>
        <span role="status">{note}</span>
      </form>
      <div className="row6">
        <input
          type="search"
          value={q}
          placeholder={t("Search documents", "ஆவணம் தேடுக")}
          onChange={(e) => {
            set(e.target.value);
            pick("");
          }}
        />
        <select
          aria-label={t("Category", "வகை")}
          value={kind}
          onChange={(e) => {
            filter(e.target.value);
            pick("");
          }}
        >
          {[
            "All Documents|அனைத்து ஆவணங்கள்",
            labels.land,
            labels.sale,
            labels.EC,
            labels.FMB,
            labels["A-Register"],
            "Inheritance|வாரிசு",
            labels.partition,
            labels.tax,
            labels.other,
          ].map((v, i) => (
            <option value={i ? String(i - 1) : ""} key={v}>
              {tr(v, ta)}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Sort", "வரிசை")}
          onChange={(e) => sort(e.target.value)}
        >
          <option value="new">{t("Latest", "புதியவை")}</option>
          <option value="old">{t("Oldest", "பழையவை")}</option>
          <option value="name">{t("Name", "பெயர்")}</option>
        </select>
        <button className="btn6" onClick={() => toggle(!grid)}>
          {grid ? <List /> : <Grid2X2 />}
          {grid ? t("List", "பட்டியல்") : t("Grid", "கட்டம்")}
        </button>
        {chosen && (
          <button className="btn6" onClick={() => pick("")}>
            {t("Show all", "அனைத்தும்")}
          </button>
        )}
      </div>
      <div className={grid ? "grid6" : "stack6"}>
        {list.slice(0, max).map((d) => (
          <article className="box6 doc6" key={d.id}>
            {grid && (
              <a className="thumb6" target="_blank" href={file(d.id)}>
                <Image
                  unoptimized
                  src={file(d.id) + "&thumb"}
                  width={380}
                  height={240}
                  alt={d.name}
                />
              </a>
            )}
            <div>
              <h3>{d.name}</h3>
              <p>
                {tr(labels[d.kind] || d.kind, ta)} · {Math.ceil(d.size / 1024)}{" "}
                KB
              </p>
              <small>
                {when(d.at, ta)} ·{" "}
                {properties.find((p) => p.id === d.pid)?.name ||
                  t("Private library", "தனிக் காப்பகம்")}
              </small>
            </div>
            <div className="row6">
              <span className="pill6">
                {tr(words[d.state] || status.ANALYSIS_IN_PROGRESS, ta)}
              </span>
              {t("Readability", "தெளிவு")} ·{" "}
              {tr(words[d.grade] || words.unknown, ta)}
            </div>
            {apps
              .filter((a) => d.apps.includes(a.id))
              .map((a) => (
                <Link key={a.id} href={path + "applications/" + a.id}>
                  {a.ref || service(a.service, ta)} · {tr(status[a.status], ta)}
                </Link>
              ))}
            <div className="row6">
              <a target="_blank" href={file(d.id)}>
                {t("Preview", "முன்னோட்டம்")}
              </a>
              <a href={file(d.id) + "&download"}>
                {t("Download", "பதிவிறக்கு")}
              </a>
              <Link href={studio(d.id)}>
                <Sparkles size={16} />
                {t("Analyze & compare", "ஆய்வு மற்றும் ஒப்பீடு")}
              </Link>
            </div>
            <details>
              <summary>
                {t("Manage & view versions", "பதிப்புகளை நிர்வகிக்க")}
              </summary>
              <form
                className="stack6"
                onSubmit={(e) => {
                  e.preventDefault();
                  act({
                    action: "label",
                    id: d.id,
                    ...Object.fromEntries(new FormData(e.currentTarget)),
                  });
                }}
              >
                <label>
                  {t("Display label", "காட்சிப் பெயர்")}
                  <input
                    name="label"
                    required
                    maxLength={180}
                    defaultValue={d.name}
                  />
                </label>
                <label>
                  {t("Property", "சொத்து")}
                  <select
                    name="pid"
                    defaultValue={d.pid}
                    disabled={!d.removable}
                  >
                    <Properties />
                  </select>
                </label>
                <button className="btn6">{t("Save", "சேமி")}</button>
              </form>
              {apps
                .filter((a) => !a.submitted && !d.apps.includes(a.id))
                .map((a) => (
                  <button
                    key={a.id}
                    onClick={() => act({ action: "link", id: d.id, aid: a.id })}
                  >
                    {t("Link to draft", "வரைவில் இணைக்க")} ·{" "}
                    {service(a.service, ta)}
                  </button>
                ))}
              <p>{t("Related versions", "தொடர்புடைய பதிப்புகள்")}</p>
              {docs
                .filter(
                  (v) =>
                    v.id === d.previous || v.previous === d.id || v.id === d.id,
                )
                .map((v) => (
                  <button
                    key={v.id}
                    onClick={() => {
                      pick(v.id);
                      filter("");
                      set("");
                    }}
                  >
                    {v.name} · {when(v.at, ta)}
                  </button>
                ))}
              {d.removable &&
                !d.apps.length &&
                !docs.some((v) => v.previous === d.id) && (
                  <button
                    className="danger6"
                    onClick={() =>
                      confirm(
                        t(
                          "Permanently remove this unused file and its analysis? Conversation excerpts remain. Linked records cannot be removed.",
                          "பயன்படுத்தாத ஆவணத்தையும் ஆய்வையும் நீக்கவா? உரையாடல் மேற்கோள்கள் இருக்கும்.",
                        ),
                      ) &&
                      act({ action: "remove", id: d.id }).then(
                        (ok) => ok && pick(""),
                      )
                    }
                  >
                    {t("Remove unused file", "பயன்படாத ஆவணத்தை நீக்கு")}
                  </button>
                )}
            </details>
          </article>
        ))}
      </div>
      {max < list.length && (
        <button onClick={() => more(max + 12)}>{t("More", "மேலும்")}</button>
      )}
      {!list.length && (
        <p className="box6">
          {t(
            "No matching files. Upload a PDF, JPG or PNG.",
            "ஆவணம் இல்லை. PDF, JPG அல்லது PNG பதிவேற்றவும்.",
          )}
        </p>
      )}
    </>
  );
}
function Inbox() {
  const { data, act } = useHub(),
    { t, ta } = useLanguage(),
    [only, toggle] = useState(false),
    [kind, choose] = useState("");

  const [page, go] = useState(0),
    [batch, put] = useState<{
      url: string;
      source: Data["notices"];
      rows: Data["notices"];
    } | null>(null);
  const url =
    page || kind || only
      ? "/api/citizen?inbox=" +
        page +
        "&kind=" +
        encodeURIComponent(kind) +
        (only ? "&only" : "")
      : "";
  const [error, fail] = useState("");
  useEffect(() => {
    if (!url) return;
    const ctrl = new AbortController();
    fetch(url, {
      signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(15000)]),
    })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((rows) => {
        if (!ctrl.signal.aborted) {
          put({ url, source: data.notices, rows });
          fail("");
        }
      })
      .catch(() => {
        if (!ctrl.signal.aborted) fail(url);
      });
    return () => ctrl.abort();
  }, [url, data.notices]);
  const list = !url
    ? data.notices
    : batch?.url === url && batch.source === data.notices
      ? batch.rows
      : [];
  const loading =
    url &&
    error !== url &&
    (batch?.url !== url || batch.source !== data.notices);

  return (
    <section className="box6">
      <div className="between6">
        <h1>
          {t("Notifications", "அறிவிப்புகள்")} · {data.unread}
        </h1>
        <button onClick={() => act({ action: "read" })}>
          <Check />
          {t("Mark all as read", "அனைத்தும் படித்ததாகக் குறி")}
        </button>
      </div>
      <div className="row6">
        <label>
          <input
            type="checkbox"
            checked={only}
            onChange={() => {
              go(0);
              toggle(!only);
            }}
          />{" "}
          {t("Unread only", "படிக்காதவை")}
        </label>
        <select
          aria-label={t("Filter", "வடிகட்டி")}
          onChange={(e) => {
            go(0);
            choose(e.target.value);
          }}
        >
          <option value="">{t("All updates", "அனைத்தும்")}</option>
          {data.noticeKinds.map((k) => (
            <option key={k} value={k}>
              {tr(words[k] || k, ta)}
            </option>
          ))}
        </select>
      </div>
      {list.map((n) => (
        <div className="item6" key={n.id}>
          <span className={"icon6 " + (n.seen ? "seen6" : "")}>
            <Bell size={19} />
          </span>
          <div>
            <Link
              href={target(n, data)}
              onClick={() => {
                if (!n.seen) send({ action: "read", id: String(n.id) });
              }}
            >
              {tr(words[n.event] || n.event, ta)}{" "}
              {data.apps.find((a) => a.id === n.aid)?.ref ||
                data.docs.find((d) => d.id === n.target)?.name}
            </Link>
            {n.detail && <p>{n.detail}</p>}
            <p>{when(n.at, ta)}</p>
          </div>
          {!n.seen && (
            <button onClick={() => act({ action: "read", id: String(n.id) })}>
              {t("Mark as read", "படித்ததாகக் குறி")}
            </button>
          )}
        </div>
      ))}
      {page > 0 && (
        <button onClick={() => go(page - 1)}>{t("Previous", "முந்தைய")}</button>
      )}
      {list.length === 25 && (
        <button onClick={() => go(page + 1)}>{t("Next", "அடுத்து")}</button>
      )}
      {loading ? (
        <progress />
      ) : url && url === error ? (
        <p role="alert">
          {t("Unable to load notifications", "அறிவிப்புகளை ஏற்ற முடியவில்லை")}
        </p>
      ) : (
        !list.length && <p>{t("No updates here.", "புதிய தகவல் இல்லை.")}</p>
      )}
    </section>
  );
}
function Settings({ query }: { query: Query }) {
  const { ta, t, change } = useLanguage(),
    {
      data: { profile, user, prefs },
      act,
      save,
    } = useHub(),
    [tab, select] = useState(query.tab || "profile"),
    [ok, done] = useState(false);
  return (
    <div className="box6 stack6">
      <h1>{t("Settings", "அமைப்புகள்")}</h1>
      <div className="tabs6">
        {["profile", "account", "access", "alerts", "privacy"].map((v, i) => (
          <button key={v} onClick={() => select(v)} aria-pressed={v === tab}>
            {tr(
              [
                "Personal Information|தனிப்பட்ட விவரங்கள்",
                "Account Security|கணக்குப் பாதுகாப்பு",
                "Language & Accessibility|மொழி மற்றும் அணுகல்",
                "Notifications|அறிவிப்புகள்",
                "Privacy & AI Consent|தனியுரிமை மற்றும் AI அனுமதி",
              ][i],
              ta,
            )}
          </button>
        ))}
      </div>
      <form
        hidden={tab !== "profile"}
        className="stack6"
        onChange={() => done(false)}
        onSubmit={async (e) => {
          e.preventDefault();
          const values = Object.fromEntries(new FormData(e.currentTarget));
          if (await act({ action: "profile", ...values })) {
            done(true);
            change(values.language === "ta");
          }
        }}
      >
        <strong>
          {user.reference} · {t("Verified mobile", "சரிபார்த்த கைபேசி")}{" "}
          {profile.mobile}
        </strong>
        <p>
          {t(
            "Changing your mobile requires verification. It is locked here.",
            "கைபேசி எண்ணை மாற்றச் சரிபார்ப்பு அவசியம்.",
          )}
        </p>
        <div className="pair6">
          <label>
            {t("Full name", "முழுப் பெயர்")}
            <input name="name" defaultValue={user.name} required />
          </label>
          <label>
            {t("Email", "மின்னஞ்சல்")}
            <input name="email" type="email" defaultValue={profile.email} />
          </label>
          <label>
            {t("Residential district", "வசிக்கும் மாவட்டம்")}
            <select name="district" defaultValue={user.district || ""}>
              <option value="">—</option>
              {districts.map((d, i) => (
                <option key={d} value={d}>
                  {ta ? tamilDistricts[i] : d}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("Preferred language", "விருப்ப மொழி")}
            <select name="language" defaultValue={user.language || "en"}>
              <option value="en">English</option>
              <option value="ta">தமிழ்</option>
            </select>
          </label>
        </div>
        <button className="btn6 blue6">{t("Save profile", "சேமி")}</button>
        {ok && <p role="status">{t("Profile saved", "சேமிக்கப்பட்டது")}</p>}
      </form>
      {tab === "account" && (
        <>
          <b>
            {user.name} · {t("Signed in", "உள்நுழைந்துள்ளீர்கள்")}
          </b>
          <p>
            {t("Last sign-in", "இறுதி உள்நுழைவு")} · {when(profile.login, ta)}
          </p>
          <Link href={path + "notifications"}>
            {t("Security activity", "பாதுகாப்பு நிகழ்வுகள்")}
          </Link>
          <button
            className="btn6"
            onClick={() => act({ action: "logoutOthers" }).then(done)}
          >
            {t("Log out other sessions", "மற்ற அமர்வுகளிலிருந்து வெளியேறு")}
          </button>
          {ok && <span>{t("Saved", "சேமிக்கப்பட்டது")}</span>}
        </>
      )}
      {tab === "access" && (
        <>
          <button className="btn6" onClick={() => change(!ta)}>
            {ta ? "English" : "தமிழ்"}
          </button>
          <Access />
        </>
      )}
      {tab === "alerts" && (
        <label>
          <input
            type="checkbox"
            checked={prefs.quiet}
            onChange={() => save({ quiet: !prefs.quiet })}
          />{" "}
          {t(
            "Mute routine property and successful analysis updates",
            "வழக்கமான சொத்து, வெற்றிகரமான ஆய்வு அறிவிப்புகளை நிறுத்து",
          )}
        </label>
      )}
      {tab === "privacy" && (
        <>
          <p>
            {t(
              "OCR and account lookup run locally. Submitted evidence remains available to authorized reviewers. Optional external questions share selected text and a page image with OpenAI after separate confirmation.",
              "ஆய்வும் தேடலும் உள்ளூரில் நடக்கும். சமர்ப்பித்த ஆதாரங்களை அனுமதி பெற்ற அலுவலர்கள் காணலாம். தனி ஒப்புதலுடன் தேர்ந்தெடுத்த உரையும் பக்கப் படமும் OpenAI உடன் பகிரப்படும்.",
            )}
          </p>
          <label>
            <input
              name="external"
              type="checkbox"
              checked={prefs.external}
              onChange={() => save({ external: !prefs.external })}
            />{" "}
            {t(
              "Allow external AI questions in document analysis",
              "வெளிப்புற AI கேள்விகளுக்கு அனுமதி",
            )}
          </label>
          <label>
            <input
              type="checkbox"
              name="investigationAI"
              checked={prefs.investigationAI}
              onChange={() => save({ investigationAI: !prefs.investigationAI })}
            />{" "}
            {t(
              "Allow department officers to use OpenAI for case planning and private draft summaries",
              "ஆய்வுத் திட்டம் மற்றும் தனிப்பட்ட வரைவு சுருக்கத்திற்கு அலுவலர்கள் OpenAI பயன்படுத்த அனுமதிக்கவும்",
            )}
          </label>
          <p>
            {t(
              "For submitted applications, officers can share service, document and finding categories, severity, counts and evidence availability. Names, field values, text and images stay local for this feature.",
              "சமர்ப்பித்த விண்ணப்பங்களின் சேவை, ஆவண வகை, கண்டறிந்த சிக்கல் வகை, தீவிரம், எண்ணிக்கை மற்றும் ஆதார இருப்பு விவரம் மட்டும் பகிரப்படும். பெயர், பதிவுகள், உரை, படங்கள் பகிரப்படாது.",
            )}
          </p>
          <p>
            {t(
              "Revocation blocks future sends. Previously shared data and submitted records remain.",
              "அனுமதியை நீக்குவது புதிய பகிர்வைத் தடுக்கும். ஏற்கெனவே பகிர்ந்தவை நீங்காது.",
            )}
          </p>
        </>
      )}
    </div>
  );
}
function Family() {
  const { ta, t } = useLanguage(),
    {
      data: { family, docs, properties, user, apps },
      act,
    } = useHub(),
    [person, set] = useState<Partial<Member>>();
  return (
    <>
      <div className="between6">
        <h1>{t("My Family", "எனது குடும்பம்")}</h1>
        <button
          className="btn6 blue6"
          onClick={() => set({ id: crypto.randomUUID() })}
        >
          <Plus />
          {t("Add member", "உறுப்பினர் சேர்க்க")}
        </button>
      </div>
      <p>
        {t(
          "Citizen-reported relationships only. This does not establish legal heirs or invite anyone.",
          "நீங்கள் தெரிவித்த உறவுகள் மட்டுமே. வாரிசு உரிமை தீர்மானிக்கப்படாது. அழைப்பு அனுப்பப்படாது.",
        )}
      </p>
      <Kin
        rows={family}
        edit={(p) => set(family.find((f) => f.id === p.id))}
        remove={async (f) => {
          if (
            confirm(
              t(
                "Remove this member? Disconnect linked relatives first.",
                "உறுப்பினரை நீக்கவா?",
              ),
            )
          )
            await act({ action: "family", member: { ...f, remove: true } });
        }}
      />
      {person && (
        <form
          className="box6 stack6"
          key={person.id}
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await act({
                action: "family",
                member: {
                  id: person.id,
                  ...Object.fromEntries(new FormData(e.currentTarget)),
                  parents: new FormData(e.currentTarget).getAll("parents"),
                  partners: new FormData(e.currentTarget).getAll("partners"),
                },
              })
            )
              set(undefined);
          }}
        >
          <div className="pair6">
            {(
              [
                "name",
                "relation",
                "living",
                "residence",
                "participation",
                "notes",
              ] as const
            ).map((k, i) => (
              <label key={k}>
                {tr(
                  [
                    "Full name|முழுப் பெயர்",
                    "Relationship|உறவு",
                    "Living or deceased|உயிருடன் அல்லது இறந்தவர்",
                    "Residence category|வசிப்பிடம்",
                    "Participation status|பங்கேற்பு நிலை",
                    "Disagreements and notes|கருத்து வேறுபாடுகளும் குறிப்புகளும்",
                  ][i],
                  ta,
                )}
                <input required={i < 2} name={k} defaultValue={person[k]} />
              </label>
            ))}
            <label>
              {t("Property", "சொத்து")}
              <select
                name="pid"
                defaultValue={person.pid}
                onChange={(e) => {
                  for (const v of e.currentTarget.form!.querySelectorAll<HTMLSelectElement>(
                    "select[multiple]",
                  ))
                    v.selectedIndex = -1;
                }}
              >
                <Properties />
              </select>
            </label>
            <label>
              {t("Evidence", "ஆதாரம்")}
              <select name="doc" defaultValue={person.doc}>
                <Options docs={docs} />
              </select>
            </label>
            {(["parents", "partners"] as const).map((k) => (
              <label key={k}>
                {k === "parents"
                  ? t("Parents · same property", "பெற்றோர்")
                  : t("Spouses", "வாழ்க்கைத் துணை")}
                <select name={k} multiple defaultValue={person[k]}>
                  {family
                    .filter(
                      (p) =>
                        p.id !== person.id &&
                        !p.id.match(/^[a-f0-9-]{36}-[0-9]+$/),
                    )
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ·{" "}
                        {properties.find((v) => v.id === p.pid)?.name}
                      </option>
                    ))}
                </select>
              </label>
            ))}
            <label>
              {t("Evidence status", "ஆதார நிலை")}
              <select name="evidence" defaultValue={person.evidence}>
                {["Reported", "Documented", "Disputed", "Unconfirmed"].map(
                  (k) => (
                    <option key={k}>{k}</option>
                  ),
                )}
              </select>
            </label>
            <label>
              {t("Objection", "ஆட்சேபனை")}
              <input name="objection" defaultValue={person.objection} />
            </label>
          </div>
          <div className="row6">
            <button className="btn6 blue6">{t("Save", "சேமி")}</button>
            <button type="button" onClick={() => set(undefined)}>
              {t("Cancel", "ரத்து")}
            </button>
          </div>
        </form>
      )}
      <Desk
        key={JSON.stringify(family)}
        apps={apps.filter((a) => a.submitted)}
        suggest={set}
      />
      <section className="box6">
        <h2>
          <UsersRound />
          {user.name}
        </h2>
        {family.map((f) => (
          <div className="item6" key={f.id}>
            <div>
              <strong>
                ↳ {f.relation} · {f.name}
              </strong>
              <p>
                {[
                  f.living,
                  f.residence,
                  f.participation,
                  properties.find((p) => p.id === f.pid)?.name,
                  f.notes,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {f.doc && (
                <Link href={path + "documents?doc=" + f.doc}>
                  {docs.find((d) => d.id === f.doc)?.name}
                </Link>
              )}
            </div>
            <button className="btn6" onClick={() => set(f)}>
              {t("Edit", "திருத்து")}
            </button>
          </div>
        ))}
        {!family.length && (
          <p>
            {t(
              "Add a relative or complete family details in a draft.",
              "உறவினரைச் சேர்க்கவும் அல்லது வரைவில் குடும்ப விவரங்களை நிரப்பவும்.",
            )}
          </p>
        )}
      </section>
    </>
  );
}
function Reports({ query }: { query: Query }) {
  const { ta, t } = useLanguage(),
    {
      data: { reports, apps, docs },
    } = useHub(),
    [q, search] = useState(""),
    [pid, filter] = useState(""),
    [kind, choose] = useState(""),
    [url, preview] = useState(""),
    [error, fail] = useState(false);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  const types = [
    "Acknowledgement|ஒப்புகை",
    "Published report|வெளியான அறிக்கை",
    "Document summary|ஆவணச் சுருக்கம்",
  ];
  const list = [
    ...apps
      .filter((a) => a.submitted)
      .map((a) => ({
        name: a.ref,
        id: a.id,
        at: a.submitted,
        pid: a.place?.id,
        k: 0,
      })),
    ...reports.map((r) => {
      const a = apps.find((a) => a.id === r.aid)!;
      return { name: a.ref, id: a.id, at: r.published, pid: a.place?.id, k: 1 };
    }),
    ...docs
      .filter((d) => ["COMPLETED", "PARTIALLY_COMPLETED"].includes(d.state))
      .map((d) => ({
        name: d.name,
        id: d.id,
        at: d.updated,
        pid: d.pid,
        k: 2,
      })),
  ].filter(
    (r) =>
      (!query.aid || r.id === query.aid) &&
      (!pid || pid === r.pid) &&
      (!kind || kind === String(r.k)) &&
      r.name.toLowerCase().includes(q.toLowerCase()),
  );
  async function pdf(r: (typeof list)[number], view: boolean) {
    try {
      fail(false);
      const lib = await import("../requests/receipt");
      let result;
      if (!r.k)
        result = await lib.download(
          await read("/api/citizen?receipt&id=" + r.id),
          ta,
          view,
        );
      else {
        let lines = [r.name, tr(types[r.k], ta), when(r.at, ta)];
        if (r.k === 1)
          lines.push(
            (await read("/api/citizen?communication&id=" + r.id)).report.text,
          );
        else {
          const res = await fetch("/api/intelligence", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "load",
              scope: "vault",
              ids: [r.id],
              ta,
            }),
          });
          if (!res.ok) throw Error();
          const { ask } = await import("@/lib/intelligence");
          lines = lines.concat(
            ask((await res.json()).records, "summary", ta).answer.split("\n"),
          );
        }
        result = await lib.pdfText(r.name, lines, view);
      }
      if (result) preview(result);
    } catch {
      fail(true);
    }
  }
  return (
    <div className="box6 stack6">
      <h1>{t("Reports", "அறிக்கைகள்")}</h1>
      {reports.length > 0 && (
        <Desk
          start="Reports"
          apps={apps.filter((a) => reports.some((r) => r.aid === a.id))}
        />
      )}
      {!reports.length && (
        <p>
          {t(
            "Your published review reports will appear here.",
            "வெளியான ஆய்வறிக்கைகள் இங்கு தோன்றும்.",
          )}
        </p>
      )}
      <div className="row6">
        <input
          type="search"
          placeholder={t("Search", "தேடுக")}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label={t("Property", "சொத்து")}
          onChange={(e) => filter(e.target.value)}
        >
          <Properties />
        </select>
        <select
          aria-label={t("Type", "வகை")}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">{t("All types", "அனைத்தும்")}</option>
          {types.map((v, i) => (
            <option key={v} value={i}>
              {tr(v, ta)}
            </option>
          ))}
        </select>
      </div>
      {error && <p role="alert">{t("PDF unavailable", "PDF கிடைக்கவில்லை")}</p>}
      {url && (
        <>
          <button onClick={() => preview("")}>
            {t("Close preview", "மூடு")}
          </button>
          <iframe title="PDF" src={url} width="100%" height="520" />
        </>
      )}
      {list.map((r) => (
        <div className="item6" key={r.id + r.k}>
          <FileText />
          <div>
            <Link
              href={r.k === 2 ? studio(r.id) : path + "applications/" + r.id}
            >
              {r.name}
            </Link>
            <p>
              {tr(types[r.k], ta)} · {when(r.at, ta)}
            </p>
          </div>
          <button onClick={() => pdf(r, true)}>
            {t("Preview", "முன்னோட்டம்")}
          </button>
          <button className="btn6" onClick={() => pdf(r, false)}>
            {t("Download PDF", "PDF பதிவிறக்கு")}
          </button>
        </div>
      ))}
    </div>
  );
}
function Assistant() {
  const { ta, t } = useLanguage(),
    {
      data: { apps, docs, properties, chats, prefs },
    } = useHub();
  const [messages, set] = useState(chats),
    [id, thread] = useState(""),
    [q, ask] = useState(""),
    [term, search] = useState(""),
    [pid, property] = useState(""),
    [aid, application] = useState(""),
    [ids, pick] = useState<string[]>([]),
    [busy, lock] = useState(false),
    [error, fail] = useState(false),
    input = useRef<HTMLSelectElement>(null);
  const selected = docs.filter((d) => ids.includes(d.id)),
    current = messages.filter((m) => m.id === id);
  function start(m?: Message) {
    thread(m?.id || "");
    property(m?.pid || "");
    application(m?.aid || "");
    pick(m?.docs || []);
    ask("");
  }
  async function submit(question: string) {
    if (!question.trim() || busy) return;
    lock(true);
    fail(false);
    try {
      const msg = await send({
        action: "chat",
        id: id || crypto.randomUUID(),
        question,
        ta,
        docs: ids,
        pid,
        aid,
      });
      set([...messages, msg]);
      thread(msg.id);
      ask("");
    } catch {
      fail(true);
    } finally {
      lock(false);
    }
  }
  return (
    <div className="assistant6">
      <aside className="box6 stack6">
        <button className="btn6 blue6" onClick={() => start()}>
          <Plus size={16} />
          {t("New conversation", "புதிய உரையாடல்")}
        </button>
        <label>
          {t("Property", "சொத்து")}
          <select
            value={pid}
            onChange={(e) => {
              property(e.target.value);
              application("");
              pick([]);
            }}
          >
            <Properties />
          </select>
        </label>
        <label>
          {t("Application", "விண்ணப்பம்")}
          <select
            value={aid}
            onChange={(e) => {
              application(e.target.value);
              pick([]);
            }}
          >
            <option value="">—</option>
            {apps
              .filter((a) => !pid || a.place?.id === pid)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.ref || service(a.service, ta)}
                </option>
              ))}
          </select>
        </label>
        <label>
          {t("Select documents (up to 4)", "ஆவணங்கள் (அதிகபட்சம் 4)")}
          <select
            ref={input}
            value=""
            disabled={ids.length >= 4}
            onChange={(e) => {
              if (e.target.value) pick([...ids, e.target.value]);
            }}
          >
            <Options
              docs={docs.filter(
                (d) =>
                  !ids.includes(d.id) &&
                  (!aid || d.apps.includes(aid)) &&
                  (!pid || aid || d.pid === pid),
              )}
            />
          </select>
        </label>
        {selected.map((d) => (
          <button
            key={d.id}
            onClick={() => pick(ids.filter((i) => i !== d.id))}
          >
            {d.name} ×
          </button>
        ))}
        <details open={messages.length > 0}>
          <summary>{t("History", "உரையாடல்கள்")}</summary>
          <input
            type="search"
            placeholder={t("Search history", "உரையாடல் தேடுக")}
            onChange={(e) => search(e.target.value)}
          />
          {Array.from(
            new Map(
              messages
                .filter((m) =>
                  m.question.toLowerCase().includes(term.toLowerCase()),
                )
                .map((m) => [m.id, m]),
            ).values(),
          )
            .reverse()
            .map((m) => (
              <button key={m.id} onClick={() => start(m)}>
                {m.question}
              </button>
            ))}
        </details>
      </aside>
      <section className="box6 stack6">
        <h1>
          <Sparkles /> Nizha AI
        </h1>
        <p>
          {t(
            "Private local lookup · Read-only",
            "தனிப்பட்ட உள்ளூர் தேடல் · படிக்க மட்டும்",
          )}
        </p>
        {current.map((m, i) => (
          <div key={i} className="chat6">
            <strong>{m.question}</strong>
            <p>{m.answer}</p>
            {m.links.map((l, j) => (
              <Link className="item6" key={j} href={l.href}>
                {l.text}
              </Link>
            ))}
            {prefs.voice && (
              <button
                onClick={() => {
                  if (!window.speechSynthesis) return fail(true);
                  const v = speechSynthesis
                    .getVoices()
                    .find(
                      (v) =>
                        v.localService && v.lang.startsWith(ta ? "ta" : "en"),
                    );
                  if (!v) return fail(true);
                  const u = new SpeechSynthesisUtterance(m.answer);
                  u.voice = v;
                  speechSynthesis.cancel();
                  speechSynthesis.speak(u);
                }}
              >
                <Volume2 size={16} />
                {t("Read aloud", "படித்துக் காட்டு")}
              </button>
            )}
          </div>
        ))}
        {!current.length && (
          <div className="stack6">
            {[
              "How many properties have I added?|எனது சொத்துகள் எத்தனை?",
              "What is my application status?|எனது விண்ணப்பத்தின் நிலை என்ன?",
              "Which documents are missing?|எந்த ஆவணங்கள் இன்னும் தேவை?",
              "How much land is in my Patta?|என்னுடைய பட்டாவில் எவ்வளவு பரப்பளவு உள்ளது?",
              "Compare my Patta and sale deed|பட்டா மற்றும் விற்பனைப் பத்திரத்தை ஒப்பிடு",
              "What should I do next?|அடுத்து நான் என்ன செய்ய வேண்டும்?",
            ].map((v) => (
              <button
                key={v}
                className="btn6"
                onClick={() => submit(tr(v, ta))}
              >
                {tr(v, ta)}
              </button>
            ))}
          </div>
        )}
        {error && (
          <p role="alert">
            {t(
              "Lookup or local voice unavailable.",
              "தேடல் அல்லது உள்ளூர் குரல் கிடைக்கவில்லை.",
            )}
          </p>
        )}
        <form
          className="row6"
          onSubmit={(e) => {
            e.preventDefault();
            submit(q);
          }}
        >
          <button
            type="button"
            title={t("Attach", "இணைக்க")}
            onClick={() => input.current?.focus()}
          >
            <Paperclip />
          </button>
          <input
            value={q}
            maxLength={1000}
            placeholder={t("Ask about your records", "பதிவுகள் பற்றி கேட்க")}
            onChange={(e) => ask(e.target.value)}
          />
          <button
            disabled={busy}
            className="btn6 blue6"
            aria-label={t("Send", "அனுப்பு")}
          >
            <Send size={17} />
          </button>
        </form>
      </section>
      <aside className="box6 stack6">
        <h2>{t("Evidence", "ஆதாரம்")}</h2>
        <p>{properties.find((p) => p.id === pid)?.location}</p>
        {selected.map((d) => (
          <Link className="stack6" key={d.id} href={studio(d.id)}>
            <Image
              unoptimized
              width={280}
              height={175}
              src={file(d.id) + "&thumb"}
              alt={d.name}
            />
            {d.name}
          </Link>
        ))}
        <Link href={path + "documents"}>
          {t("Open vault", "காப்பகத்தைத் திறக்க")}
        </Link>
        <Link href={path + "actions"}>{t("Next steps", "அடுத்த படிகள்")}</Link>
      </aside>
    </div>
  );
}
export default function Workspace({
  section,
  query,
}: {
  section: string;
  query: Query;
}) {
  const { t } = useLanguage();
  return (
    <main className="ui6 pad6 stack6">
      {section === "documents" ? (
        <Vault key={query.doc} query={query} />
      ) : section === "notifications" ? (
        <Inbox />
      ) : section === "assistant" ? (
        <Assistant />
      ) : section === "actions" ? (
        <Actions />
      ) : section === "reports" ? (
        <Reports query={query} />
      ) : section === "family" ? (
        <Family />
      ) : section === "settings" ? (
        <Settings key={query.tab} query={query} />
      ) : (
        <div className="box6 stack6">
          <h1>{t("Help and Support", "உதவி மற்றும் ஆதரவு")}</h1>
          <p>
            {t(
              "Start with your property location and survey reference. Add clear, complete copies. Choose a service to see its checklist. Only submit when you are ready to share your selected evidence.",
              "சொத்து இருப்பிடம் மற்றும் புல எண்ணைச் சேர்க்கவும். தெளிவான முழு நகல்களை இணைக்கவும். சேவையைத் தேர்ந்தெடுத்து பட்டியலைப் பார்க்கவும். பகிரத் தயாரானதும் சமர்ப்பிக்கவும்.",
            )}
          </p>
          <Link href={path + "dashboard#services"}>
            {t("Browse services", "சேவைகள்")}
          </Link>
          <Link href={path + "actions"}>
            {t("Respond or request assistance", "பதிலளிக்க அல்லது உதவி கோர")}
          </Link>
          <Link href={path + "assistant"}>Nizha AI</Link>
        </div>
      )}
    </main>
  );
}
