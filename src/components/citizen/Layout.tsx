"use client";
import {
  useState,
  useEffect,
  useRef,
  createContext,
  useContext,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  LayoutDashboard,
  LandPlot,
  ClipboardList,
  FolderOpen,
  Sparkles,
  UsersRound,
  CircleAlert,
  Bell,
  FileCheck2,
  LifeBuoy,
  Settings,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  Accessibility,
  ChevronDown,
  Search,
  X,
  Ellipsis,
  ArrowUpRight,
} from "lucide-react";
import { Switcher, useLanguage } from "../shared";
import { post } from "../post";
import type { Data } from "@/lib/hub";
import { tr, status, labels } from "@/lib/requests";
import { findService } from "@/config/services";
import { brand } from "@/config/brand";

export const path = "/citizen/";
export const routes = [
  "dashboard",
  "properties",
  "applications",
  "documents",
  "assistant",
  "family",
  "actions",
  "notifications",
  "reports",
  "help",
  "settings",
  "services",
];
const titles = [
  "Overview|மேலோட்டம்",
  "My Properties|எனது சொத்துகள்",
  "My Applications|எனது விண்ணப்பங்கள்",
  "Document Vault|ஆவணக் காப்பகம்",
  "Nizha AI|நிழா AI",
  "My Family|எனது குடும்பம்",
  "Action Required|நடவடிக்கை தேவை",
  "Notifications|அறிவிப்புகள்",
  "Reports|அறிக்கைகள்",
  "Help and Support|உதவி மற்றும் ஆதரவு",
  "Settings|அமைப்புகள்",
  "New Request|புதிய கோரிக்கை",
];
const icons = [
  LayoutDashboard,
  LandPlot,
  ClipboardList,
  FolderOpen,
  Sparkles,
  UsersRound,
  CircleAlert,
  Bell,
  FileCheck2,
  LifeBuoy,
  Settings,
];
export const words: Record<string, string> = {
  ...status,
  RESPONDED: "Response received|பதில் பெறப்பட்டது",
  ACCEPTED: "Response accepted|பதில் ஏற்கப்பட்டது",
  PROPERTY: "Property updated|சொத்து மாற்றம்",
  SECURITY: "Account sign-in|கணக்கு உள்நுழைவு",
  COMPLETED: "Analysis complete|ஆய்வு முடிந்தது",
  PARTIALLY_COMPLETED: "Partially readable|பகுதி மட்டும் படிக்க முடிந்தது",
  FAILED: "Analysis failed|ஆய்வு தோல்வி",
  NEW: "Awaiting analysis|ஆய்வுக்குக் காத்திருக்கிறது",
  clearer_copy: "Clearer copy requested|தெளிவான நகல் தேவை",
  upload: "Document uploaded|ஆவணம் பதிவேற்றப்பட்டது",
  HIGH: "High|அதிகம்",
  URGENT: "Urgent|அவசரம்",
  NORMAL: "Normal|வழக்கமானது",
  INFORMATION: "Information|தகவல்",
  good: "Good|நன்று",
  low: "Low|குறைவு",
  fair: "Fair|சுமார்",
  unknown: "Unknown|தெரியவில்லை",
};
export function when(at: number, ta = false) {
  return at
    ? new Date(at).toLocaleString(ta ? "ta-IN" : "en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";
}
export const service = (id: string, ta: boolean) => {
  const s = findService(id);
  return s ? (ta ? s.ta : s.title) : id;
};
export const propURL = (p: Data["properties"][number]) =>
  path +
  "properties/" +
  p.id +
  (p.state === "draft"
    ? "/" + ["", "edit", "records", "relationship", "confirm"][p.step]
    : "");
export const studio = (id: string) => "/intelligence?scope=vault&doc=" + id;
export async function send(body: object) {
  const r = await fetch("/api/citizen", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (r.status === 401) location.replace("/citizen/login");
  if (!r.ok) throw Error();
  return r.json();
}
type Prefs = Data["prefs"];
const Context = createContext<{
  data: Data;
  save: (p: Partial<Prefs>) => void;
  refresh: () => void;
  act: (x: object) => Promise<boolean>;
} | null>(null);
export const useHub = () => useContext(Context)!;
export function Access() {
  const {
      data: { prefs },
      save,
    } = useHub(),
    { ta } = useLanguage();
  return (
    <div className="stack6">
      {(["large", "contrast", "motion", "voice"] as const).map((k, i) => (
        <label key={k} className="row6">
          <input
            type="checkbox"
            checked={prefs[k]}
            onChange={() => save({ [k]: !prefs[k] })}
          />
          {tr(
            [
              "Large text|பெரிய எழுத்து",
              "High contrast|அதிக நிற வேறுபாடு",
              "Reduce motion|அசைவைக் குறை",
              "Enable read aloud|படித்துக் காட்ட அனுமதி",
            ][i],
            ta,
          )}
        </label>
      ))}
    </div>
  );
}
function Finder({ data }: { data: Data }) {
  const { ta, t } = useLanguage(),
    [query, set] = useState(""),
    [term, filter] = useState(""),
    ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const timer = setTimeout(() => filter(query.trim().toLowerCase()), 180);
    return () => clearTimeout(timer);
  }, [query]);
  const close = () => {
    set("");
    filter("");
  };
  const groups = !term
    ? []
    : [
        data.properties.map((p) => [
          p.name + " · " + p.survey,
          propURL(p),
          p.location,
        ]),
        data.apps.map((a) => [
          a.ref + " " + service(a.service, ta),
          path + "applications/" + a.id,
          [
            service(a.service, !ta),
            a.place?.survey,
            a.place?.village,
            data.properties.find((p) => p.id === a.place?.id)?.name,
          ].join(" "),
        ]),
        data.docs.map((d) => [
          d.name,
          path + "documents?doc=" + d.id,
          labels[d.kind] || d.kind,
        ]),
        data.reports.map((r) => {
          const a = data.apps.find((a) => a.id === r.aid)!;
          return [
            a.ref + " " + service(a.service, ta),
            path + "reports?aid=" + r.aid,
            words.REPORT_READY,
          ];
        }),
      ].map((list) =>
        list
          .filter((v) => [v[0], v[2]].join(" ").toLowerCase().includes(term))
          .slice(0, 6),
      );
  return (
    <div
      className="finder6"
      ref={ref}
      onBlur={(e) => {
        if (!ref.current?.contains(e.relatedTarget)) close();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
        if (["ArrowDown", "ArrowUp"].includes(e.key)) {
          e.preventDefault();
          const list = Array.from(
            ref.current!.querySelectorAll<HTMLElement>("input,a"),
          );
          list[
            (list.indexOf(document.activeElement as HTMLElement) +
              (e.key === "ArrowUp" ? -1 : 1) +
              list.length) %
              list.length
          ]?.focus();
        }
      }}
    >
      <Search size={18} />
      <input
        aria-label={t("Global search", "அனைத்தையும் தேடு")}
        placeholder={t(
          "Search properties, documents or applications...",
          "சொத்துகள், ஆவணங்கள், விண்ணப்பங்கள் தேடுக",
        )}
        value={query}
        onChange={(e) => set(e.target.value)}
      />
      {query && (
        <button aria-label={t("Clear", "அழி")} onClick={close}>
          <X size={17} />
        </button>
      )}
      {term && (
        <div className="results6 box6">
          {groups.map(
            (g, i) =>
              g.length > 0 && (
                <div key={i}>
                  <b>{tr(titles[[1, 2, 3, 8][i]], ta)}</b>
                  {g.map(([name, url]) => (
                    <Link key={url} href={url} onClick={close}>
                      {name}
                      <ArrowUpRight size={15} />
                    </Link>
                  ))}
                </div>
              ),
          )}
          {!groups.flat().length && t("No matches", "முடிவுகள் இல்லை")}
        </div>
      )}
    </div>
  );
}
export default function CitizenLayout({
  initial,
  section,
  children,
}: {
  initial: Data;
  section: string;
  children: ReactNode;
}) {
  const [data, set] = useState(initial),
    { user, prefs } = data,
    { ta, t } = useLanguage(),
    [panel, show] = useState(""),
    [error, fail] = useState(false),
    dialog = useRef<HTMLDialogElement>(null),
    router = useRouter();
  const refresh = () => router.refresh();
  const [last, remember] = useState(initial);
  if (last !== initial) {
    remember(initial);
    set(initial);
  }
  useEffect(() => {
    let alive = true,
      pending = false;
    const ctrl = new AbortController();
    const check = async () => {
      if (document.hidden || pending) return;
      pending = true;
      try {
        const r = await fetch("/api/citizen", {
          cache: "no-store",
          signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(12000)]),
        });
        if (r.status === 401) return location.replace(path + "login");
        if (!r.ok) return;
        const n = await r.json();
        if (
          alive &&
          (n.tasks !== initial.tasks ||
            n.unread !== initial.unread ||
            initial.docs.some(
              (d) =>
                ![
                  "NEW",
                  "COMPLETED",
                  "FAILED",
                  "PARTIALLY_COMPLETED",
                  "CANCELLED",
                ].includes(d.state),
            ))
        )
          router.refresh();
      } catch {
      } finally {
        pending = false;
      }
    };
    const timer = setInterval(check, 30000);
    window.addEventListener("focus", check);
    return () => {
      alive = false;
      ctrl.abort();
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, [initial, router]);
  async function act(body: object) {
    try {
      fail(false);
      await send(body);
      refresh();
      return true;
    } catch {
      fail(true);
      return false;
    }
  }
  function save(p: Partial<Prefs>) {
    set({ ...data, prefs: { ...prefs, ...p } });
    send({ action: "prefs", prefs: p }).catch(() => {
      fail(true);
      refresh();
    });
  }
  function open(v: string) {
    show(v);
    dialog.current?.showModal();
  }
  async function logout() {
    if ((await post({ action: "logout" })).ok) {
      for (const k of Object.keys(sessionStorage))
        if (k.startsWith("ent-request-")) sessionStorage.removeItem(k);
      location.replace("/");
    } else fail(true);
  }
  const label = (i: number) => tr(titles[i], ta),
    badge = (n: number) => (n > 0 ? <em>{n}</em> : null);
  const nav = (i: number) => {
    const Icon = icons[i];
    return (
      <Link
        prefetch={false}
        key={i}
        aria-current={section === routes[i] ? "page" : undefined}
        title={label(i)}
        aria-label={label(i)}
        href={path + routes[i]}
        onClick={() => dialog.current?.close()}
      >
        <Icon size={20} />
        <span>{label(i)}</span>
        {badge(i === 6 ? data.tasks : i === 7 ? data.unread : 0)}
      </Link>
    );
  };
  const out = (
    <button
      className="logout"
      onClick={logout}
      title={t("Logout", "வெளியேறு")}
      aria-label={t("Logout", "வெளியேறு")}
    >
      <LogOut size={19} />
      <span>{t("Logout", "வெளியேறு")}</span>
    </button>
  );
  return (
    <Context.Provider value={{ data, save, act, refresh }}>
      <div
        className={
          "cit6 " +
          (prefs.mini ? "mini6 " : "") +
          (prefs.large ? "large6 " : "") +
          (prefs.contrast ? "contrast6 " : "") +
          (prefs.motion ? "still6" : "")
        }
      >
        <aside className="side6">
          <Link className="logo6" href="/" aria-label={brand}>
            <Image src="/logo.svg" alt="" width={42} height={42} />
            <span>
              {brand}
              <small>{t("Citizen Portal", "குடிமக்கள் தளம்")}</small>
            </span>
          </Link>
          <nav>{icons.slice(0, 9).map((_, i) => nav(i))}</nav>
          <nav>
            {nav(9)}
            {nav(10)}
            {out}
          </nav>
        </aside>
        <div className="body6">
          <div className="top6">
            <button
              className="collapse6"
              aria-label={t("Toggle sidebar", "பக்கப்பட்டி")}
              onClick={() => save({ mini: !prefs.mini })}
            >
              {prefs.mini ? <PanelLeftOpen /> : <PanelLeftClose />}
            </button>
            <button
              className="menu6"
              aria-label={t("Menu", "பட்டி")}
              onClick={() => open("menu")}
            >
              <Menu />
            </button>
            <strong>{label(routes.indexOf(section))}</strong>
            <Finder data={data} />
            <Switcher />
            <button aria-label={label(10)} onClick={() => open("access")}>
              <Accessibility size={21} />
            </button>
            <Link
              className="bell6"
              aria-label={label(7) + " " + data.unread}
              href={path + "notifications"}
            >
              <Bell size={21} />
              {badge(data.unread)}
            </Link>
            <button
              className="avatar"
              aria-label={user.name}
              onClick={() => open("profile")}
            >
              <b>{user.name[0]}</b>
              <span>{user.name.split(" ")[0]}</span>
              <ChevronDown size={15} />
            </button>
          </div>
          {error && (
            <button role="alert" className="error6" onClick={() => fail(false)}>
              {t(
                "Could not save. Check the details and retry.",
                "சேமிக்க முடியவில்லை. சரிபார்த்து மீண்டும் முயலவும்.",
              )}
              <X />
            </button>
          )}
          {children}
        </div>
        <nav className="bottom6">
          {[0, 1, 2, 4].map((i, j) => {
            const I = icons[i];
            return (
              <Link
                prefetch={false}
                key={i}
                aria-current={section === routes[i] ? "page" : undefined}
                href={path + routes[i]}
              >
                <I size={20} />
                {tr(
                  [
                    "Home|முகப்பு",
                    "Properties|சொத்துகள்",
                    "Applications|விண்ணப்பங்கள்",
                    "Nizha AI|நிழா AI",
                  ][j],
                  ta,
                )}
              </Link>
            );
          })}
          <button onClick={() => open("menu")}>
            <Ellipsis />
            {t("More", "மேலும்")}
          </button>
        </nav>
        <dialog
          onClose={() => show("")}
          ref={dialog}
          className="popup6 ui6"
          aria-label={label(10)}
        >
          <div className="between6">
            <b>{user.name}</b>
            <button
              aria-label={t("Close", "மூடு")}
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          {!panel ? null : panel === "access" ? (
            <Access />
          ) : panel === "profile" ? (
            <nav>
              {["profile", "account", "privacy"].map((key, i) => (
                <Link
                  key={key}
                  href={path + "settings?tab=" + key}
                  onClick={() => dialog.current?.close()}
                >
                  {tr(
                    [
                      "My profile|என் சுயவிவரம்",
                      "Account settings|கணக்கு அமைப்புகள்",
                      "Privacy settings|தனியுரிமை அமைப்புகள்",
                    ][i],
                    ta,
                  )}
                </Link>
              ))}
              {out}
            </nav>
          ) : (
            <nav>
              {icons.map((_, i) => nav(i))}
              {out}
            </nav>
          )}
        </dialog>
      </div>
    </Context.Provider>
  );
}
