"use client";
import dynamic from "next/dynamic";
const Assignments = dynamic(() => import("../land9/Assignments"));
const Centre = dynamic(() => import("./Risk").then((m) => m.Centre));
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ShieldAlert,
  Activity,
  LayoutDashboard,
  ClipboardList,
  Workflow,
  TriangleAlert,
  MessagesSquare,
  Files,
  MapPinned,
  FileCheck2,
  Logs,
  LifeBuoy,
  Settings,
  UserRound,
  LogOut,
  Search,
  Bell,
  Menu,
  PanelLeftClose,
  X,
  ArrowRight,
  ChevronRight,
  ShieldCheck,
  Clock3,
  Inbox,
  CheckCircle2,
} from "lucide-react";
import { brand } from "@/config/brand";
import { useLanguage, Switcher } from "../shared";
import { post } from "../post";
import { when, words, service } from "../citizen/Layout";
import type { Department, Detail } from "@/lib/investigation/office";
import { live, localize } from "@/lib/investigation/catalog";
import { status, tr, type Entry } from "@/lib/requests";
import type { Account } from "@/lib/validation";
const Case = dynamic(() => import("./Case"));

type Row = Department["cases"][number];
const main = "/department/applications";
const routes = [
  "overview",
  "all",
  "investigations",
  "attention",
  "waiting",
  "documents",
  "inspections",
  "reports",
  "logs",
  "help",
  "settings",
  "profile",
  "alerts",
  "risk",
];
const titles = [
  "Department Overview|துறை மேலோட்டம்",
  "Applications|விண்ணப்பங்கள்",
  "AI Investigations|செயற்கை நுண்ணறிவு ஆய்வுகள்",
  "Needs Attention|கவனம் தேவை",
  "Pending Responses|பதில் நிலுவை",
  "Document Review|ஆவண ஆய்வு",
  "Inspection Requests|கள ஆய்வுக் கோரிக்கைகள்",
  "Reports|அறிக்கைகள்",
  "Activity Logs|செயல்பாட்டு வரலாறு",
  "Help|உதவி",
  "Settings|அமைப்புகள்",
  "Department Profile|துறை சுயவிவரம்",
  "Notifications|அறிவிப்புகள்",
  "Risk & Conflict Centre|இடர் மற்றும் முரண்பாட்டு மையம்",
];
const icons = [
  LayoutDashboard,
  ClipboardList,
  Workflow,
  TriangleAlert,
  MessagesSquare,
  Files,
  MapPinned,
  FileCheck2,
  Logs,
  LifeBuoy,
  Settings,
  UserRound,
  Bell,
  ShieldAlert,
];
const filters = [
  "all",
  "new",
  "review",
  "running",
  "waiting",
  "attention",
  "ready",
  "completed",
];
const filtersText = [
  "Total applications|மொத்த விண்ணப்பங்கள்",
  "New applications|புதிய விண்ணப்பங்கள்",
  "Under review|பரிசீலனையில்",
  "Active AI investigations|நடப்பு AI ஆய்வுகள்",
  "Awaiting citizen|குடிமக்கள் பதிலுக்காக",
  titles[3],
  "Ready for review|ஆய்வுக்குத் தயார்",
  "Completed applications|முடிந்த விண்ணப்பங்கள்",
];
function match(r: Row, key: string) {
  switch (key) {
    case "new":
      return r.status === "SUBMITTED";
    case "review":
      return r.status === "UNDER_REVIEW";
    case "running":
      return live.includes(r.state);
    case "investigations":
      return r.state !== "NOT_STARTED";
    case "attention":
      return r.attention;
    case "waiting":
      return r.pending > 0;
    case "documents":
      return !!r.count;
    case "ready":
      return (
        ["REVIEW_REQUIRED", "COMPLETED"].includes(r.state) &&
        r.status === "UNDER_REVIEW"
      );
    case "completed":
      return ["REPORT_READY", "CLOSED"].includes(r.status);
    case "reports":
      return r.draft || r.status === "REPORT_READY";
    case "inspections":
      return r.inspection;
    case "alerts":
      return r.unread;
    default:
      return true;
  }
}
const url = (k: string) =>
  k === "risk"
    ? "/department/risk"
    : k === "overview"
      ? "/department/dashboard"
      : main + "?view=" + k;
function search(r: Row, q: string) {
  return [
    r.ref,
    r.name,
    r.place?.district,
    r.place?.taluk,
    r.place?.survey,
    r.place?.village,
    service(r.service, true),
    service(r.service, false),
  ]
    .join(" ")
    .toLowerCase()
    .includes(q.trim().toLowerCase());
}
export function Pill({ v }: { v: string }) {
  const { ta } = useLanguage();
  return (
    <span
      className="pill7"
      data-tone={
        [
          "COMPLETED",
          "CONFIRMED",
          "RESOLVED",
          "REUSED",
          "REPORT_READY",
          "CHECKED",
        ].includes(v)
          ? "green"
          : /WAIT|HIGH|REVIEW_REQUIRED|RECHECK|MORE_INFO|PARTIAL/.test(v)
            ? "amber"
            : /FAILED|UNREADABLE|URGENT|CRITICAL|CANCEL/.test(v)
              ? "red"
              : live.includes(v)
                ? "violet"
                : "blue"
      }
    >
      {words[v] ? tr(words[v], ta) : localize(v, ta)}
    </span>
  );
}
function Overview({ data }: { data: Department }) {
  const { t, ta } = useLanguage(),
    { cases: rows } = data;
  const stats = [
    ClipboardList,
    Inbox,
    Activity,
    Workflow,
    Clock3,
    TriangleAlert,
    ShieldCheck,
    CheckCircle2,
  ];
  function group(k: string, title: string, n = 4) {
    const items = rows
      .filter((r) => match(r, k))
      .sort((a, b) =>
        k === "all" ? b.submitted - a.submitted : b.latest - a.latest,
      );
    return (
      <section className="card7">
        <div className="spread7">
          <h2>{title}</h2>
          <Link href={url(k)}>
            {t("View all", "அனைத்தும்")}
            <ArrowRight size={16} />
          </Link>
        </div>
        {items.slice(0, n).map((r) => (
          <Link
            className="line7"
            key={r.id}
            href={main + "/" + r.id + (k === "running" ? "?tab=2" : "")}
          >
            <span>
              <strong>{r.ref}</strong> · {r.name}
              <small>
                {service(r.service, ta)} ·{" "}
                {r.place?.village || when(r.submitted, ta)}
              </small>
            </span>
            <Pill
              v={
                k === "all"
                  ? r.status
                  : r.state !== "NOT_STARTED"
                    ? r.state
                    : r.priority
              }
            />
            <ChevronRight size={15} />
          </Link>
        ))}
        {!items.length && (
          <p className="blank7">
            {t(
              "No matching cases at present.",
              "தற்போது பொருந்தும் விண்ணப்பங்கள் இல்லை.",
            )}
          </p>
        )}
      </section>
    );
  }
  return (
    <>
      <div className="spread7">
        <div>
          <h1>{tr(titles[0], ta)}</h1>
          <p>
            {t(
              "Monitor applications, investigate discrepancies and manage citizen requests.",
              "விண்ணப்பங்களைக் கண்காணித்து, முரண்பாடுகளை ஆய்வு செய்து, கோரிக்கைகளை நிர்வகிக்கவும்.",
            )}
          </p>
        </div>
        <Link className="primary7" href={main}>
          {t("View applications", "விண்ணப்பங்களைப் பார்க்க")}
          <ArrowRight size={18} />
        </Link>
      </div>
      <div className="stats7">
        {stats.map((I, i) =>
          i === 2 ? null : (
            <Link className="card7" key={i} href={url(filters[i])}>
              <I size={22} />
              <b>{rows.filter((r) => match(r, filters[i])).length}</b>
              <span>{tr(filtersText[i], ta)}</span>
            </Link>
          ),
        )}
      </div>
      <div className="pair7">
        {group("all", t("Recent Applications", "சமீபத்திய விண்ணப்பங்கள்"))}
        {group(
          "attention",
          t("High-priority Review Items", "முன்னுரிமை ஆய்வுகள்"),
        )}
        {group("running", tr(filtersText[3], ta))}
        {group("waiting", tr(titles[4], ta))}
      </div>
      <div className="pair7">
        <Log data={data} limit={5} />
        {rows.length > 0 && (
          <section className="card7">
            <h2>{t("Applications by grievance", "குறை வகை")}</h2>
            {Array.from(new Set(rows.map((r) => r.service))).map((s) => {
              const n = rows.filter((r) => r.service === s).length;
              return (
                <div className="line7" key={s}>
                  <span>{service(s, ta)}</span>
                  <progress value={n} max={rows.length} />
                  {n}
                </div>
              );
            })}
          </section>
        )}
      </div>
      <Trends data={data} />
    </>
  );
}
function Trends({ data }: { data: Department }) {
  const { t, ta } = useLanguage();
  const rows = data.cases;
  if (!rows.length) return null;
  const peak = Math.max(
    1,
    ...data.week.flatMap((day) => [day.submitted, day.closed]),
  );
  return (
    <div className="pair7">
      <section className="card7">
        <h2>{t("Applications by status", "நிலைப்படி விண்ணப்பங்கள்")}</h2>
        {Array.from(new Set(rows.map((r) => r.status)))
          .sort()
          .map((s) => {
            const n = rows.filter((r) => r.status === s).length;
            return (
              <div className="line7" key={s}>
                <span>
                  <Pill v={s} />
                </span>
                <progress
                  aria-label={tr(status[s] || s, ta)}
                  value={n}
                  max={rows.length}
                />
                <strong>{n}</strong>
              </div>
            );
          })}
      </section>
      <section className="card7">
        <h2>{t("Last seven days · IST", "கடந்த ஏழு நாட்கள் · இந்திய நேரம்")}</h2>
        <div className="trend7">
          <small>{t("Date", "தேதி")}</small>
          <small>{t("Submitted", "சமர்ப்பிப்பு")}</small>
          <small>{t("Reviews signed off", "முடித்த ஆய்வுகள்")}</small>
        </div>
        {data.week.map((day) => {
          const date = new Date(day.at).toLocaleDateString(
            ta ? "ta-IN" : "en-IN",
            { day: "numeric", month: "short", timeZone: "Asia/Kolkata" },
          );
          return (
            <div className="trend7" key={day.at}>
              <span>{date}</span>
              <div>
                <progress
                  aria-label={date + " " + t("Submitted", "சமர்ப்பிப்பு")}
                  max={peak}
                  value={day.submitted}
                />
                {day.submitted}
              </div>
              <div>
                <progress
                  aria-label={
                    date + " " + t("Reviews signed off", "முடித்த ஆய்வுகள்")
                  }
                  max={peak}
                  value={day.closed}
                />
                {day.closed}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}

function Log({ data, limit = 40 }: { data: Department; limit?: number }) {
  const { t, ta } = useLanguage();
  return (
    <section className="card7">
      <h2>{t("Recent Department Activity", "துறைச் செயல்பாடுகள்")}</h2>
      {data.logs.slice(0, limit).map((e, i) => (
        <Link className="line7" key={i} href={main + "/" + e.aid + "?tab=9"}>
          <Activity size={18} />
          <span>
            {e.ref} ·{" "}
            {words[e.summary]
              ? tr(words[e.summary], ta)
              : localize(e.summary, ta)}
            <small>{when(e.at, ta)}</small>
          </span>
        </Link>
      ))}
      {!data.logs.length && (
        <p>
          {t("New case activity will appear here.", "செயல்பாடுகள் இங்கே தோன்றும்.")}
        </p>
      )}
    </section>
  );
}
function Table({
  data,
  view,
  q,
}: {
  data: Department;
  view: string;
  q: string;
}) {
  const { ta, t } = useLanguage(),
    [query, set] = useState(q),
    [page, go] = useState(0),
    [sort, by] = useState("recent"),
    [values, filter] = useState<Record<string, string>>({});
  const fields = [
    "District|மாவட்டம்",
    "Taluk|வட்டம்",
    "Village|கிராமம்",
    "Grievance|குறை",
    "Reviewer|ஆய்வாளர்",
  ];
  const field = (r: Row, i: number) =>
    [
      r.place?.district,
      r.place?.taluk,
      r.place?.village,
      service(r.service, ta),
      r.reviewer,
    ][i] || "";
  const rows = data.cases
    .filter(
      (r) =>
        match(r, view) &&
        search(r, query) &&
        fields.every((_, i) => !values[i] || values[i] === field(r, i)) &&
        (!values.date ||
          new Date(r.submitted + 19800000)
            .toISOString()
            .startsWith(values.date)),
    )
    .sort((a, b) =>
      sort === "recent"
        ? b.submitted - a.submitted
        : sort === "old"
          ? a.submitted - b.submitted
          : sort === "name"
            ? a.name.localeCompare(b.name)
            : b.latest - a.latest,
    );
  const target = ["investigations", "running"].includes(view)
    ? 2
    : view === "documents"
      ? 1
      : view === "reports"
        ? 8
        : view === "attention"
          ? 3
          : view === "inspections"
            ? 7
            : 0;
  return (
    <>
      <h1>
        {tr(titles[routes.indexOf(view)] || titles[1], ta)} · {rows.length}
      </h1>
      <div className="bar7">
        {filters.map((k, i) => (
          <Link
            key={k}
            aria-current={view === k ? "page" : undefined}
            href={url(k)}
          >
            {tr(filtersText[i], ta)}
          </Link>
        ))}
      </div>
      <section className="card7">
        <div className="bar7" onChange={() => go(0)}>
          <input
            type="search"
            placeholder={t("Search cases", "விண்ணப்பம் தேடு")}
            value={query}
            onChange={(e) => set(e.target.value)}
          />
          {fields.map((v, i) => (
            <select
              key={v}
              aria-label={tr(v, ta)}
              onChange={(e) => filter({ ...values, [i]: e.target.value })}
            >
              <option value="">{tr(v, ta)}</option>
              {Array.from(
                new Set(data.cases.map((r) => field(r, i)).filter(Boolean)),
              ).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          ))}
          <input
            type="date"
            aria-label={t("Submitted", "சமர்ப்பித்த நாள்")}
            onChange={(e) => filter({ ...values, date: e.target.value })}
          />
          <select
            aria-label={t("Sort", "வரிசை")}
            onChange={(e) => by(e.target.value)}
          >
            {["recent", "old", "name", "updated"].map((v, i) => (
              <option key={v} value={v}>
                {tr(
                  [
                    "Newest|புதியவை",
                    "Oldest|பழையவை",
                    "Name|பெயர்",
                    "Last activity|கடைசி மாற்றம்",
                  ][i],
                  ta,
                )}
              </option>
            ))}
          </select>
        </div>
        <div className="queue caseRows7">
          <div className="caseRow7 heading7">
            {[
              "Application / Citizen|விண்ணப்பம் / குடிமக்கள்",
              "Grievance / Location|குறை / இடம்",
              "Survey / Submitted|புலம் / தேதி",
              "Status / AI|நிலை / AI",
              "Reviewer / Priority|ஆய்வாளர் / முன்னுரிமை",
              "Next action|அடுத்த படி",
            ].map((v) => (
              <b key={v}>{tr(v, ta)}</b>
            ))}
          </div>
          {rows.slice(page * 10, page * 10 + 10).map((r) => (
            <article key={r.id} className="caseRow7">
              <div>
                <strong>{r.ref}</strong>
                <small>{r.name}</small>
              </div>
              <div>
                {service(r.service, ta)}
                <small>
                  {[r.place?.village, r.place?.taluk, r.place?.district]
                    .filter(Boolean)
                    .join(", ") || "—"}
                </small>
              </div>
              <div>
                {r.place?.survey || "—"}
                <small>{when(r.submitted, ta)}</small>
              </div>
              <div>
                <Pill v={r.status} />
                <Pill v={r.state} />
              </div>
              <div>
                {r.reviewer || t("Unassigned", "ஒதுக்கவில்லை")}
                <small>
                  <Pill v={r.priority} />{" "}
                  {r.responses
                    ? t("Responses", "பதில்கள்") + " " + r.responses
                    : ""}
                </small>
              </div>
              <Link href={main + "/" + r.id + "?tab=" + target}>
                {!r.reviewer
                  ? t("Open case", "திறக்க")
                  : r.responses
                    ? t("Review reply", "பதிலை ஆய்வு செய்")
                    : r.pending
                      ? t("Track request", "கோரிக்கை நிலை")
                      : t("View case", "விவரம்")}
                <ChevronRight size={15} />
              </Link>
            </article>
          ))}
        </div>
        {!rows.length && (
          <p className="blank7">
            {t("No cases match these filters.", "பொருந்தும் பதிவுகள் இல்லை.")}
          </p>
        )}
        <div className="spread7">
          <button disabled={!page} onClick={() => go(page - 1)}>
            {t("Previous", "முந்தைய")}
          </button>
          {page + 1} / {Math.ceil(rows.length / 10) || 1}
          <button
            disabled={rows.length <= (page + 1) * 10}
            onClick={() => go(page + 1)}
          >
            {t("Next", "அடுத்து")}
          </button>
        </div>
      </section>
    </>
  );
}
export default function DepartmentLayout({
  user,
  initial,
  app,
  detail,
  view,
  q = "",
  tab = 0,
}: {
  user: Account;
  initial: Department;
  app?: Entry | null;
  detail?: Detail | null;
  view: string;
  q?: string;
  tab?: number;
}) {
  const { ta, t } = useLanguage(),
    [data, set] = useState(initial),
    [previous, remember] = useState(initial),
    [mobile, open] = useState(false),
    [mini, collapse] = useState(false),
    [term, find] = useState(""),
    router = useRouter(),
    sidebar = useRef<HTMLDivElement>(null);
  if (previous !== initial) {
    remember(initial);
    set(initial);
  }
  useEffect(() => {
    if (app) return;
    const ctrl = new AbortController();
    let pending = false;
    const check = async () => {
      if (document.hidden || pending) return;
      pending = true;
      try {
        const r = await fetch("/api/investigations", {
          headers: { "x-queue-revision": data.revision },
          signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(12000)]),
        });
        if (r.status === 401) return location.replace("/department/login");
        if (r.ok && r.status !== 204) {
          const next = await r.json();
          if (!ctrl.signal.aborted) set(next);
        }
      } catch {
      } finally {
        pending = false;
      }
    };
    document.addEventListener("visibilitychange", check);
    const timer = setInterval(
      check,
      data.cases.some((r) =>
        ["RUNNING", "VALIDATING", "QUEUED", "PLANNING"].includes(r.state),
      )
        ? 12000
        : 30000,
    );
    return () => {
      ctrl.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [app, data.cases, data.revision]);
  const current = app ? 1 : Math.max(0, routes.indexOf(view)),
    count = (i: number) => data.cases.filter((r) => match(r, routes[i])).length;
  const nav = (i: number) => {
    const I = icons[i];
    return (
      <Link
        key={i}
        prefetch={false}
        title={tr(titles[i], ta)}
        aria-label={tr(titles[i], ta)}
        aria-current={i === current ? "page" : undefined}
        onClick={() => open(false)}
        href={url(routes[i])}
      >
        <I size={19} />
        <span>{tr(titles[i], ta)}</span>
        {i > 0 && i < 8 && count(i) > 0 && <em>{count(i)}</em>}
      </Link>
    );
  };
  const row = data.cases.find((c) => c.id === app?.id);
  return (
    <div
      className={
        "office7 " + (mini ? "compact7 " : "") + (mobile ? "drawer7" : "")
      }
      onKeyDown={(e) => {
        if (e.key === "Escape") open(false);
      }}
    >
      {mobile && (
        <button
          aria-label={t("Close", "மூடு")}
          className="shade7"
          onClick={() => open(false)}
        />
      )}
      <aside className="rail7" ref={sidebar}>
        <Link href="/" className="brand7">
          <Image alt="" width={40} height={40} src="/logo.svg" />
          <span>
            {brand}
            <small>{t("Department Portal", "துறைத் தளம்")}</small>
          </span>
        </Link>
        <nav>{[0, 1, 2, 13, 3, 4, 5, 6, 7, 8].map(nav)}</nav>
        <nav>
          {[9, 10, 11].map(nav)}
          <button
            className="logout"
            title={t("Logout", "வெளியேறு")}
            onClick={async () => {
              if ((await post({ action: "logout" })).ok) location.replace("/");
            }}
          >
            <LogOut size={19} />
            <span>{t("Logout", "வெளியேறு")}</span>
          </button>
        </nav>
      </aside>
      <div className="head7">
        <button
          className="fold7"
          onClick={() => collapse(!mini)}
          aria-label={t("Collapse sidebar", "பட்டியைச் சுருக்கு")}
        >
          <PanelLeftClose size={20} />
        </button>
        <button
          className="mobile7"
          aria-label={t("Navigation", "பட்டி")}
          onClick={() => open(!mobile)}
        >
          {mobile ? <X /> : <Menu />}
        </button>
        <b>
          {app ? (
            <Link href={main}>
              {tr(titles[1], ta)} <ChevronRight size={14} />
              {app.ref}
            </Link>
          ) : (
            tr(titles[current], ta)
          )}
        </b>
        <form
          className="search7"
          onSubmit={(e) => {
            e.preventDefault();
            router.push(main + "?q=" + encodeURIComponent(term));
            find("");
          }}
        >
          <Search size={17} />
          <input
            value={term}
            type="search"
            placeholder={t(
              "Search applications, people or survey numbers",
              "விண்ணப்பம், பெயர், புல எண் தேடு",
            )}
            onChange={(e) => find(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") find("");
            }}
          />
          {term && (
            <div className="results7">
              {data.cases
                .filter((r) => search(r, term))
                .slice(0, 6)
                .map((r) => (
                  <Link key={r.id} href={main + "/" + r.id}>
                    {r.ref} · {r.name}
                  </Link>
                ))}
            </div>
          )}
        </form>
        <Switcher />
        <Link href={url("alerts")} title={tr(titles[12], ta)}>
          <Bell size={20} />
          {count(12) || ""}
        </Link>
        <Link href={url("profile")}>
          <span className="avatar7">{user.name[0]}</span>
          <span>
            {user.name}
            <small>{user.position}</small>
          </span>
        </Link>
      </div>
      <main className="workspace7">
        {view === "inspections" && !app && <Assignments />}
        {app && detail && row ? (
          <Case
            key={app.id + app.status}
            row={row}
            app={app}
            initial={detail}
            tab={tab}
            online={data.online}
          />
        ) : view === "risk" ? (
          <Centre data={data} />
        ) : view === "overview" ? (
          <Overview data={data} />
        ) : view === "logs" ? (
          <Log data={data} />
        ) : ["profile", "settings", "help"].includes(view) ? (
          <section className="card7">
            <h1>{tr(titles[current], ta)}</h1>
            {view === "profile" ? (
              <p>
                {user.name} · {user.position} · {user.reference}
              </p>
            ) : view === "settings" ? (
              <>
                <button onClick={() => collapse(!mini)}>
                  {t("Toggle sidebar", "பட்டியை மாற்று")}
                </button>
                <p>
                  {t(
                    "Use the header to switch language.",
                    "மேலே மொழியைத் தேர்ந்தெடுக்கவும்.",
                  )}
                </p>
              </>
            ) : (
              <p>
                {t(
                  "Open an application and start review to assign it to yourself. Run the investigation, check the cited pages and review each proposed request before sending.",
                  "விண்ணப்பத்தைத் திறந்து ஆய்வைத் தொடங்கவும். ஆதாரப் பக்கங்களையும் பரிந்துரைத்த கோரிக்கைகளையும் சரிபார்த்த பிறகே அனுப்பவும்.",
                )}
              </p>
            )}
            <Link href={main}>{tr(titles[1], ta)}</Link>
          </section>
        ) : (
          <Table key={view + q} data={data} view={view} q={q} />
        )}
      </main>
    </div>
  );
}
