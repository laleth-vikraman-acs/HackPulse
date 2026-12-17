"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useLand } from "../land/lang";
import { status, tr, type Place } from "@/lib/requests";
import type { Summary } from "@/lib/applications";
import { findService, services } from "@/config/services";
import { ArrowRight, Inbox, MapPin } from "lucide-react";
export const api = "/api/applications";
export async function post(data: object, keepalive = false) {
  const r = await fetch(api, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    keepalive,
  });
  const j = await r.json();
  if (!r.ok) throw Error(j.error);
  return j;
}
export const base = "/citizen/applications";
export function Start({
  service,
  pid,
  rows,
}: {
  service: string;
  pid?: string;
  rows: Summary[];
}) {
  const { t } = useLand(),
    router = useRouter(),
    id = useRef(""),
    [busy, set] = useState(false),
    [error, fail] = useState(false);
  return (
    <div className="launch">
      {rows.map((r) => (
        <Link className="btn outlineBtn" key={r.id} href={base + "/" + r.id}>
          {t("Continue draft", "வரைவைத் தொடர்க")} ·{" "}
          {new Date(r.updated).toLocaleDateString("en-IN")}
        </Link>
      ))}
      <button
        className="btn primary"
        disabled={busy}
        onClick={async () => {
          set(true);
          fail(false);
          try {
            id.current ||= crypto.randomUUID();
            await post({ action: "start", id: id.current, pid, service });
            router.push(base + "/" + id.current);
          } catch {
            fail(true);
            set(false);
          }
        }}
      >
        {busy
          ? t("Opening…", "திறக்கிறது…")
          : service === "unified-land-dashboard"
            ? t("Organize privately", "தனிப்பட்ட தொகுப்பு")
            : rows.length
              ? t("Start a new request", "புதிய கோரிக்கை")
              : t("Start request", "கோரிக்கையைத் தொடங்கவும்")}{" "}
        <ArrowRight size={18} />
      </button>
      {error && (
        <p role="alert">
          {t(
            "Unable to start. Check your session and retry.",
            "தொடங்க முடியவில்லை. மீண்டும் உள்நுழையவும்.",
          )}
        </p>
      )}
    </div>
  );
}
export function PlaceCard({ p }: { p: Place }) {
  const { t, l } = useLand();
  return (
    <div className="ribbon">
      <MapPin size={19} />
      <strong>
        {[p.village, p.taluk, p.district].filter(Boolean).join(", ") || p.ref}
      </strong>
      <span>
        {l("number")} {p.survey || "—"}
      </span>
      <span>{p.area ? p.area + " " + l(p.unit) : "—"}</span>
      <span>{l(p.role)}</span>
      <small>
        {p.source === "demo"
          ? t("Fictional", "கற்பனை")
          : p.source === "manual"
            ? t("Citizen entry", "சுய பதிவு")
            : t("Citizen records", "குடிமக்கள் பதிவுகள்")}
      </small>
    </div>
  );
}
export function Dashboard({ rows, dept }: { rows: Summary[]; dept: boolean }) {
  const { t, ta } = useLand(),
    draft = rows.find((r) => r.status === "DRAFT");
  return (
    <div className="wrap sheet dashland">
      <Inbox />
      <h2>
        {dept
          ? t("Application queue", "விண்ணப்ப வரிசை")
          : t("My applications", "எனது விண்ணப்பங்கள்")}{" "}
        · {rows.length}
      </h2>
      {rows.find((r) => r.ref) && (
        <span>
          {t("Latest update", "சமீபத்திய தகவல்")} · {rows.find((r) => r.ref)?.ref}{" "}
          {tr(status[rows.find((r) => r.ref)!.status], ta)}
        </span>
      )}
      {draft && (
        <Link className="btn outlineBtn" href={base + "/" + draft.id}>
          {t("Continue draft", "வரைவைத் தொடர்க")}
        </Link>
      )}
      <Link
        className="btn primary"
        href={dept ? "/department/applications" : base}
      >
        {t("View applications", "விண்ணப்பங்களைப் பார்க்க")}
      </Link>
    </div>
  );
}
export function Queue({ rows, dept }: { rows: Summary[]; dept: boolean }) {
  const { ta, t } = useLand(),
    [page, set] = useState(0),
    [query, search] = useState(""),
    [state, filter] = useState(""),
    [service, choose] = useState(""),
    [district, area] = useState(""),
    [order, sort] = useState("new");
  const list = rows
    .filter(
      (r) =>
        (!state || r.status === state) &&
        (!service || service === r.service) &&
        (!district || district === r.place?.district) &&
        [r.ref, r.name, r.place?.village, r.place?.survey]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) =>
      order === "name"
        ? a.name.localeCompare(b.name)
        : order === "ref"
          ? (a.ref || "").localeCompare(b.ref || "")
          : (order === "new" ? 1 : -1) *
            ((b.submitted || b.updated) - (a.submitted || a.updated)),
    );
  const cols = [
    t("Reference", "குறிப்பு எண்"),
    t("Applicant", "விண்ணப்பதாரர்"),
    t("Grievance", "குறை"),
    t("District", "மாவட்டம்"),
    t("Village", "கிராமம்"),
    t("Survey", "புல எண்"),
    t("Submitted", "சமர்ப்பித்த தேதி"),
    t("Files", "கோப்புகள்"),
    t("Missing", "இல்லாதவை"),
    t("Status", "நிலை"),
    t("Updated", "மாற்றிய தேதி"),
    t("Action", "செயல்"),
  ];
  const when = (n: number) =>
    n
      ? new Date(n).toLocaleString(ta ? "ta-IN" : "en-IN", {
          timeZone: "Asia/Kolkata",
          dateStyle: "medium",
          timeStyle: "short",
        })
      : "—";
  return (
    <>
      <h1>
        {dept
          ? t("Application queue", "விண்ணப்ப வரிசை")
          : t("My applications", "எனது விண்ணப்பங்கள்")}
      </h1>
      <section className="sheet">
        <div className="filters4" onChange={() => set(0)}>
          <label>
            {t("Search", "தேடு")}
            <input
              type="search"
              placeholder={cols[0]}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <label>
            {cols[9]}
            <select value={state} onChange={(e) => filter(e.target.value)}>
              <option value="">{t("All statuses", "அனைத்து நிலைகள்")}</option>
              {Object.keys(status)
                .filter((k) => !dept || k !== "DRAFT")
                .map((k) => (
                  <option key={k} value={k}>
                    {tr(status[k], ta)}
                  </option>
                ))}
            </select>
          </label>
          <label>
            {cols[2]}
            <select value={service} onChange={(e) => choose(e.target.value)}>
              <option value="">{t("All services", "அனைத்து சேவைகள்")}</option>
              {services.map((s) => (
                <option value={s.id} key={s.id}>
                  {ta ? s.ta : s.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            {cols[3]}
            <select value={district} onChange={(e) => area(e.target.value)}>
              <option value="">{t("All districts", "அனைத்து மாவட்டங்கள்")}</option>
              {Array.from(
                new Set(rows.map((r) => r.place?.district).filter(Boolean)),
              ).map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label>
            {t("Sort", "வரிசை")}
            <select value={order} onChange={(e) => sort(e.target.value)}>
              <option value="new">{t("Newest", "புதியவை")}</option>
              <option value="old">{t("Oldest", "பழையவை")}</option>
              <option value="ref">{cols[0]}</option>
              <option value="name">{cols[1]}</option>
            </select>
          </label>
        </div>
        <table className="queue">
          <thead>
            <tr>
              {cols.map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.slice(page * 10, page * 10 + 10).map((r) => {
              const s = findService(r.service)!;
              return (
                <tr key={r.id}>
                  {[
                    r.ref || "—",
                    r.name || "—",
                    ta ? s.ta : s.title,
                    r.place?.district || "—",
                    r.place?.village || "—",
                    r.place?.survey || "—",
                    when(r.submitted),
                    r.count,
                    r.missing,
                    <strong key="s">
                      {tr(status[r.status], ta)}
                      {dept && r.responses > 0 && (
                        <small className="pill6">
                          {t("Responses", "பதில்கள்")} · {r.responses}
                        </small>
                      )}
                    </strong>,
                    when(r.updated),
                    <Link
                      key="l"
                      href={
                        (dept ? "/department/applications/" : base + "/") + r.id
                      }
                    >
                      {r.status === "DRAFT"
                        ? t("Continue draft", "வரைவைத் தொடர்க")
                        : t("View", "பார்க்க")}
                    </Link>,
                  ].map((v, i) => (
                    <td data-title={cols[i]} key={i}>
                      {v}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
        {!list.length && (
          <p>{t("No matching applications", "விண்ணப்பங்கள் இல்லை")}</p>
        )}
        <div className="row">
          <button disabled={!page} onClick={() => set(page - 1)}>
            ← {t("Previous", "முந்தைய")}
          </button>
          {page + 1} / {Math.ceil(list.length / 10) || 1} · {list.length}
          <button
            disabled={(page + 1) * 10 >= list.length}
            onClick={() => set(page + 1)}
          >
            {t("Next", "அடுத்து")} →
          </button>
        </div>
      </section>
    </>
  );
}
