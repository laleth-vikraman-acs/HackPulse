"use client";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Plus,
  LandPlot,
  MapPin,
  Archive,
  Search,
  Check,
  PenLine,
} from "lucide-react";
import { useHub } from "../citizen/Layout";
import { useLand } from "./lang";
import {
  type Property,
  type Land,
  blank,
  measurement,
  locationText,
  reference,
  validate,
} from "@/lib/property";
import { type Place } from "@/lib/locations";
import { findService, services } from "@/config/services";
import type { Account } from "@/lib/validation";
import { Find, Relationship, Verdict, Summary } from "./Steps";
import { Area } from "./Area";
import { Documents, Records, History } from "./Records";
const base = "/citizen/properties";
const stages = ["", "edit", "records", "relationship", "confirm"];
const status = (p: Property) =>
  p.state === "saved" && p.data.verdict !== "correct" ? "disputed" : p.state;
export function Banner({ id }: { id: string | null }) {
  const { t, ta } = useLand(),
    s = findService(id);
  return s ? (
    <div className="ribbon">
      <s.icon />
      {t("Selected service", "தேர்ந்தெடுத்த சேவை")}
      <strong>{ta ? s.ta : s.title}</strong>
    </div>
  ) : null;
}
type Props = {
  user: Account;
  places: Place[];
  demo: boolean;
  service: string | null;
  items: Property[];
  initial?: Property;
  step: number;
};
export default function Workspace({
  user,
  places,
  demo,
  service,
  items,
  initial,
  step,
}: Props) {
  const router = useRouter();
  const { l, t, ta, error } = useLand(),
    s = findService(service);
  const [p, set] = useState<Property | undefined>(initial),
    [d, update] = useState<Land>(initial?.data || blank());
  const [q, filter] = useState(""),
    [state, choose] = useState(""),
    [selected, select] = useState(""),
    [busy, wait] = useState(false),
    [message, warn] = useState(""),
    [progress, percent] = useState(0);
  const { data: hub } = useHub(),
    [district, byDistrict] = useState(""),
    [village, byVillage] = useState(""),
    [rows, asList] = useState(false),
    [old, oldest] = useState(false),
    [tab, selectTab] = useState(0);
  const [grievance, pick] = useState(service || "");
  const lock = useRef(false),
    request = useRef("");
  const view = step === 5,
    listing = step === 0,
    suffix = s ? "?service=" + s.id : "";
  const link = (id: string, n: number) =>
    base + "/" + id + (stages[n] ? "/" + stages[n] : "") + suffix;
  const fresh = p ? { ...p, data: d } : null,
    area = fresh ? measurement(fresh) : undefined;
  function patch(values: Partial<Land>) {
    warn("");
    const changed = [
      "district",
      "taluk",
      "village",
      "number",
      "sub",
      "unknown",
      "noSub",
    ].some((k) => Object.hasOwn(values, k));
    update((old) => ({
      ...old,
      ...(changed
        ? {
            holderName: "",
            area: "",
            unit: "",
            classification: "",
            transactions: [],
            regDistrict: "",
            office: "",
            start: "",
            end: "",
            patta: "",
            verdict: "" as const,
            affected: [],
            note: "",
          }
        : {}),
      ...values,
    }));
  }
  async function task(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    warn("");
    try {
      await fn();
    } catch (e) {
      warn(e instanceof Error ? e.message : "invalid");
    } finally {
      lock.current = false;
      wait(false);
      percent(0);
    }
  }
  async function send(body: object): Promise<Property> {
    const response = await fetch("/api/properties", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error);
    return result.property;
  }
  function apply(action: string, item?: Property, to = step, finish = false) {
    task(async () => {
      const current = item || p;
      request.current ||= crypto.randomUUID();
      const id = current?.id || request.current;
      const data = ["draft", "advance", "confirm"].includes(action)
        ? validate(
            { ...d },
            action === "draft" ? 1 : action === "confirm" ? 5 : to,
          )
        : undefined;
      const result = await send({
        action,
        id,
        service: action === "link" ? grievance : service,
        version: current?.version || 0,
        step: to || 1,
        data,
      });
      if (action === "link" || (action === "confirm" && !finish && s)) {
        location.assign(
          findService(grievance)!.workflowRoute + "?property=" + id,
        );
        return;
      }
      if (action === "advance") {
        location.assign(link(result.id, to));
        return;
      }
      const destination =
        base +
        (action === "draft" || action === "archive" || action === "restore"
          ? suffix
          : "");
      if (listing) {
        router.refresh();
        select("");
      } else {
        router.push(destination);
        router.refresh();
      }
    });
  }
  function file(item: File | string, kind: string) {
    if (!p) return;
    task(async () => {
      let result: Property;
      if (typeof item === "string") {
        result = await send({
          action: "remove",
          doc: item,
          id: p.id,
          service,
          version: p.version,
        });
      } else {
        if (item.size > 10485760) throw Error("size");
        const body = new FormData();
        body.append("file", item);
        body.append("kind", kind);
        body.append("id", p.id);
        body.append("version", String(p.version));
        result = await new Promise((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open("POST", "/api/properties");
          xhr.responseType = "json";
          xhr.upload.onprogress = (e) =>
            percent(Math.ceil((e.loaded / e.total) * 100));
          xhr.onerror = () => reject(Error("invalid"));
          xhr.onload = () =>
            xhr.response?.property
              ? resolve(xhr.response.property)
              : reject(Error(xhr.response?.error || "file"));
          xhr.send(body);
        });
      }
      set(result);
    });
  }
  const list = items.filter(
    (x) =>
      (!district || district === x.data.district) &&
      (!village || village === x.data.village) &&
      (state ? status(x) === state : x.state !== "archived") &&
      [
        x.data.nickname,
        locationText(x.data),
        reference(x.data),
        x.ref,
        ...places
          .filter((v) =>
            [x.data.district, x.data.taluk, x.data.village].includes(v.en),
          )
          .map((v) => v.ta),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  list.sort((a, b) => (old ? 1 : -1) * (a.updated - b.updated));
  const choice = items.find((x) => x.id === selected);
  const optional =
    s && ["document-assistant", "resolution-checklist"].includes(s.id);
  const alert = message && (
    <p
      ref={(node) => {
        node?.scrollIntoView({ block: "nearest" });
      }}
      className="caution"
      role="alert"
    >
      {error(message)}
    </p>
  );
  const edit = (n: number) =>
    p && (
      <Link className="pedit" href={link(p.id, n)}>
        <PenLine size={16} />
        {l("edit")}
      </Link>
    );
  return (
    <>
      <main className="land wrap intro">
        <div className="row">
          <Link className="back" href="/citizen/dashboard">
            <ArrowLeft size={17} />
            {t("Back to dashboard", "முகப்புக்குத் திரும்பு")}
          </Link>
          {!listing && <Link href={base + suffix}>{l("properties")}</Link>}
        </div>
        {demo && (
          <div className="caution">
            {t(
              "Demo records — No live government connection",
              "கற்பனைப் பதிவுகள் — நேரடி அரசு இணைப்பு இல்லை",
            )}{" "}
            · {t("Use fictional data only", "மாதிரி விவரங்கள் மட்டும்")}
          </div>
        )}
        <Banner id={service} />
        {optional && (
          <Link href={s.workflowRoute + "?assisted=1"}>
            {s.id === "document-assistant"
              ? t(
                  "Understand a document without adding land",
                  "சொத்தைச் சேர்க்காமல் ஆவணத்தைப் புரிந்துகொள்ளவும்",
                )
              : t(
                  "Continue without property details",
                  "சொத்து விவரமின்றித் தொடரவும்",
                )}{" "}
            <ArrowRight size={16} />
          </Link>
        )}
        {listing ? (
          <>
            <div className="row">
              <div>
                <h1>{l("properties")}</h1>
                <p>
                  {t(
                    "Add and manage the land records connected to your requests.",
                    "உங்கள் கோரிக்கைகளுடன் தொடர்புடைய நிலப் பதிவுகளைச் சேர்த்து நிர்வகிக்கவும்.",
                  )}
                </p>
              </div>
              <Link className="btn primary" href={base + "/new" + suffix}>
                <Plus size={18} />
                {l("add")}
              </Link>
            </div>
            {items.length > 0 && (
              <div className="filters">
                <Search />
                <input
                  aria-label={t("Search properties", "சொத்துகளைத் தேடவும்")}
                  placeholder={t(
                    "District, village, survey or nickname",
                    "மாவட்டம், கிராமம், புல எண் அல்லது பெயர்",
                  )}
                  value={q}
                  onChange={(e) => filter(e.target.value)}
                />
                <select
                  aria-label={l("status")}
                  value={state}
                  onChange={(e) => choose(e.target.value)}
                >
                  <option value="">{t("All active", "செயலில் உள்ளவை")}</option>
                  {["draft", "saved", "disputed", "archived"].map((k) => (
                    <option key={k} value={k}>
                      {l(k)}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {items.length > 0 && (
              <div className="ui6 row6">
                {(["district", "village"] as const).map((key, i) => (
                  <select
                    key={key}
                    aria-label={l(key)}
                    onChange={(e) =>
                      (i ? byVillage : byDistrict)(e.target.value)
                    }
                  >
                    <option value="">{l(key)}</option>
                    {Array.from(
                      new Set(items.map((p) => p.data[key]).filter(Boolean)),
                    ).map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                ))}
                <button className="btn6" onClick={() => oldest(!old)}>
                  {old ? t("Oldest", "பழையவை") : t("Latest first", "புதியவை")}
                </button>
                <button className="btn6" onClick={() => asList(!rows)}>
                  {rows
                    ? t("Card view", "அட்டை வடிவம்")
                    : t("List view", "பட்டியல்")}
                </button>
              </div>
            )}
            {!list.length && (
              <div className="sheet first">
                <Image
                  loading="eager"
                  src="/survey.svg"
                  width={235}
                  height={156}
                  alt=""
                />
                <h2>
                  {items.length
                    ? t("No matching properties", "பொருந்தும் சொத்து இல்லை")
                    : t(
                        "Let's add your first property",
                        "உங்கள் முதல் சொத்தைச் சேர்ப்போம்",
                      )}
                </h2>
                <p>
                  {t(
                    "Enter your land details to get started with personalized assistance.",
                    "உங்கள் தேவைக்கான உதவியைப் பெற நில விவரங்களை உள்ளிடுங்கள்.",
                  )}
                </p>
                <Link className="btn primary" href={base + "/new" + suffix}>
                  {l("add")}
                </Link>
              </div>
            )}
            <div className={"estates" + (rows ? " list6" : "")}>
              {list.map((x) => {
                const a = measurement(x),
                  data = x.data;
                return (
                  <article
                    key={x.id}
                    className={"sheet " + (selected === x.id ? "picked" : "")}
                  >
                    <div className="row">
                      <span className="tile">
                        <LandPlot />
                      </span>
                      <span className="tag">{l(status(x))}</span>
                    </div>
                    <h3>{data.nickname || x.ref}</h3>
                    <span>
                      <MapPin size={16} />
                      {locationText(data) || l("unknown")}
                    </span>
                    <dl>
                      {[
                        ["reference", reference(data)],
                        ["area", a?.area && a.area + " " + l(a.unit!)],
                        ["role", l(data.role)],
                        [
                          "source",
                          [
                            l("manual"),
                            x.demo.length ? l("demo") : "",
                            x.docs.length ? l("file") : "",
                          ]
                            .filter(Boolean)
                            .join(" · "),
                        ],
                        [
                          "updated",
                          new Date(x.updated).toLocaleDateString(
                            ta ? "ta-IN" : "en-IN",
                          ),
                        ],
                      ].map(([k, v]) => (
                        <div key={k}>
                          <dt>{l(k!)}</dt>
                          <dd>{v || "—"}</dd>
                        </div>
                      ))}
                      <div>
                        <dt>
                          {t("Linked applications", "இணைக்கப்பட்ட விண்ணப்பங்கள்")}
                        </dt>
                        <dd>
                          {
                            hub.apps.filter(
                              (a) =>
                                a.place?.id === x.id &&
                                a.submitted &&
                                !["CLOSED", "REPORT_READY"].includes(a.status),
                            ).length
                          }
                        </dd>
                      </div>
                      <div>
                        <dt>{t("Documents", "ஆவணங்கள்")}</dt>
                        <dd>{hub.docs.filter((d) => d.pid === x.id).length}</dd>
                      </div>
                    </dl>
                    {x.state === "archived" ? (
                      <button onClick={() => apply("restore", x)}>
                        {t("Restore", "மீட்டெடு")}
                      </button>
                    ) : (
                      <>
                        {x.state === "draft" ? (
                          <Link
                            className="btn primary"
                            href={
                              base +
                              "/" +
                              x.id +
                              "/" +
                              stages[x.step] +
                              (suffix ||
                                (x.service ? "?service=" + x.service : ""))
                            }
                          >
                            {t("Resume draft", "வரைவைத் தொடர்க")}
                          </Link>
                        ) : (
                          <>
                            <button
                              className="btn outlineBtn"
                              aria-pressed={selected === x.id}
                              onClick={() => select(x.id)}
                            >
                              {selected === x.id ? <Check /> : null}
                              {t(
                                "Use for a grievance",
                                "கோரிக்கைக்குப் பயன்படுத்தவும்",
                              )}
                            </button>
                            {selected === x.id && (
                              <>
                                <select
                                  aria-label={t(
                                    "Choose service",
                                    "சேவையைத் தேர்ந்தெடுக்கவும்",
                                  )}
                                  value={grievance}
                                  onChange={(e) => pick(e.target.value)}
                                >
                                  <option value="">
                                    {t(
                                      "Choose service",
                                      "சேவையைத் தேர்ந்தெடுக்கவும்",
                                    )}
                                  </option>
                                  {services.map((v) => (
                                    <option key={v.id} value={v.id}>
                                      {ta ? v.ta : v.title}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  className="btn primary"
                                  disabled={!grievance || busy}
                                  onClick={() => apply("link", choice)}
                                >
                                  {t(
                                    "Continue with selected property",
                                    "தேர்ந்தெடுத்த சொத்துடன் தொடரவும்",
                                  )}
                                </button>
                              </>
                            )}
                          </>
                        )}
                        <div className="row">
                          {x.state === "saved" && (
                            <Link href={link(x.id, 5)}>
                              {t("View details", "விவரங்கள்")}
                            </Link>
                          )}
                          <Link href={link(x.id, 1)}>{l("edit")}</Link>
                          <button
                            disabled={busy}
                            onClick={() => apply("archive", x)}
                          >
                            <Archive size={16} />
                            {t("Archive", "காப்பகப்படுத்து")}
                          </button>
                        </div>
                      </>
                    )}
                  </article>
                );
              })}
            </div>
            {alert}
          </>
        ) : (
          <>
            {!view && (
              <ol className="progress">
                {["find", "review", "relation", "confirm"].map((k, i) => (
                  <li
                    key={k}
                    aria-current={i + 1 === step ? "step" : undefined}
                  >
                    <b>{i + 1 < step ? <Check size={18} /> : i + 1}</b>
                    {l(k)}
                  </li>
                ))}
              </ol>
            )}
            {view && p && (
              <div className="ui6 box6">
                <div className="tabs6">
                  {[
                    "Overview|மேலோட்டம்",
                    "Documents|ஆவணங்கள்",
                    "Registration History|பதிவு வரலாறு",
                    "Applications|விண்ணப்பங்கள்",
                    "AI Observations|AI குறிப்புகள்",
                    "Activity|செயல்பாடுகள்",
                  ].map((v, i) => (
                    <button
                      key={i}
                      aria-pressed={tab === i}
                      onClick={() => selectTab(i)}
                    >
                      {v.split("|")[ta ? 1 : 0]}
                    </button>
                  ))}
                </div>
                {(tab === 1 || tab === 4) &&
                  hub.docs
                    .filter((v) => v.pid === p.id)
                    .map((d) => (
                      <Link
                        className="item6"
                        key={d.id}
                        href={
                          tab === 4
                            ? "/intelligence?scope=vault&doc=" + d.id
                            : "/citizen/documents?doc=" + d.id
                        }
                      >
                        {d.name} ·{" "}
                        {tab === 4
                          ? t("Review analysis", "ஆய்வு காண்க")
                          : t("View", "காண்க")}
                      </Link>
                    ))}
                {tab === 3 &&
                  hub.apps
                    .filter((a) => a.place?.id === p.id)
                    .map((a) => (
                      <Link
                        className="item6"
                        key={a.id}
                        href={"/citizen/applications/" + a.id}
                      >
                        {a.ref || l("draft")} ·{" "}
                        {findService(a.service)?.[ta ? "ta" : "title"]}
                      </Link>
                    ))}
                {tab === 5 &&
                  hub.activity
                    .filter((h) => h.pid === p.id)
                    .map((h, i) => (
                      <p key={i}>
                        {l(h.event)} ·{" "}
                        {new Date(h.at).toLocaleString(ta ? "ta-IN" : "en-IN", {
                          timeZone: "Asia/Kolkata",
                        })}
                      </p>
                    ))}
                {((tab === 3 && !hub.apps.some((a) => a.place?.id === p.id)) ||
                  (tab === 4 && !hub.docs.some((d) => d.pid === p.id))) &&
                  t("No records yet.", "பதிவுகள் இல்லை.")}
              </div>
            )}
            <div className="split">
              <div className="stack">
                {step === 1 && (
                  <section className="sheet">
                    <Find d={d} patch={patch} places={places} demo={demo} />
                    {p && (
                      <p className="caution">
                        {t(
                          "Editing the location or survey resets record details. Previous copies are separated when the reference changes.",
                          "இடம் அல்லது புல எண் மாறினால் விவரங்கள் நீக்கப்படும். முந்தைய நகல்கள் தனியே வைக்கப்படும்.",
                        )}
                      </p>
                    )}
                    <button
                      className="quick"
                      disabled={busy}
                      onClick={() => {
                        const copy = {
                          ...d,
                          unknown: !d.number,
                          noSub: !d.sub && !d.number.includes("/"),
                          manual: true,
                        };
                        if (
                          !copy.number ||
                          (copy.village && copy.taluk && copy.district)
                        ) {
                          update(copy);
                          task(async () => {
                            request.current ||= crypto.randomUUID();
                            const r = await send({
                              action: "advance",
                              id: p?.id || request.current,
                              version: p?.version || 0,
                              step: 2,
                              service,
                              data: copy,
                            });
                            location.assign(link(r.id, 2) + "#copies");
                          });
                        } else {
                          patch(copy);
                          warn("required");
                        }
                      }}
                    >
                      {t(
                        "I have an Encumbrance Certificate",
                        "என்னிடம் வில்லங்கச் சான்று உள்ளது",
                      )}
                    </button>
                  </section>
                )}
                {step === 3 && (
                  <section className="sheet">
                    <Relationship d={d} patch={patch} />
                  </section>
                )}
                {fresh && p && step !== 1 && step !== 3 && (
                  <>
                    <section hidden={view && tab !== 0} className="sheet">
                      <h2>
                        {view
                          ? d.nickname || l("properties")
                          : step === 2
                            ? t(
                                "Review your property details",
                                "சொத்து விவரங்களைப் பாருங்கள்",
                              )
                            : t(
                                "Confirm your property information",
                                "சொத்து விவரங்களை உறுதிப்படுத்துங்கள்",
                              )}
                      </h2>
                      <small>
                        {t("Internal reference", "தளக் குறிப்பு")} · {p.ref} ·{" "}
                        {l("updated")}{" "}
                        {new Date(p.updated).toLocaleDateString("en-IN")}
                      </small>
                      <div className="row">
                        <span className="tag">{l("manual")}</span>
                        {edit(1)}
                      </div>
                      <Summary d={d} />
                      <p className="notice">{l("unavailable")}</p>
                      <Records
                        p={fresh}
                        patch={step === 2 ? patch : undefined}
                      />
                      {step !== 2 && edit(2)}
                    </section>
                    <section
                      hidden={view && tab !== 0 && tab !== 1}
                      id="copies"
                      className="sheet"
                    >
                      <Documents
                        p={p}
                        busy={busy}
                        progress={progress}
                        change={step === 2 ? file : undefined}
                      />
                      {step !== 2 && edit(2)}
                    </section>
                    <section
                      hidden={view && tab !== 0 && tab !== 2}
                      className="sheet"
                    >
                      <History
                        p={fresh}
                        patch={step === 2 ? patch : undefined}
                      />
                      {step !== 2 && edit(2)}
                    </section>
                    {step >= 4 && (
                      <>
                        <section className="sheet">
                          <Relationship d={d} />
                          {d.assisted && (
                            <p>
                              {t("Assistance requested", "உதவி கோரப்பட்டுள்ளது")}
                            </p>
                          )}
                          {edit(3)}
                        </section>
                        <section className="sheet">
                          {view ? (
                            <>
                              <strong>
                                {l(status(p))} · {l(d.verdict)}
                              </strong>
                              <p>
                                {d.affected.map(l).join(", ")} {d.note}
                              </p>
                              {edit(4)}
                            </>
                          ) : (
                            <Verdict d={d} patch={patch} />
                          )}
                        </section>
                      </>
                    )}
                  </>
                )}
                {!view && (
                  <div className="sheet">
                    {alert}
                    {busy && (
                      <div className="skeleton" role="status">
                        {t("Working…", "செயல்படுகிறது…")}
                      </div>
                    )}
                    <button
                      className="btn primary"
                      disabled={busy}
                      onClick={() =>
                        apply(
                          step === 4 ? "confirm" : "advance",
                          undefined,
                          Math.min(4, step + 1),
                        )
                      }
                    >
                      {step === 1
                        ? t("Search Property", "சொத்து விவரங்களைத் தேடவும்")
                        : step === 4
                          ? t("Save and continue", "சேமித்துத் தொடர்க")
                          : l("continue")}
                      <ArrowRight size={18} />
                    </button>
                    <div className="row">
                      {step > 1 && (
                        <button
                          disabled={busy}
                          onClick={() => apply("advance", undefined, step - 1)}
                        >
                          <ArrowLeft size={16} />
                          {l("back")}
                        </button>
                      )}
                      <button
                        disabled={busy}
                        onClick={() =>
                          apply(
                            step === 4 && d.verdict ? "confirm" : "draft",
                            undefined,
                            step,
                            true,
                          )
                        }
                      >
                        {step === 4
                          ? t("Save and finish later", "சேமித்துப் பின்னர் தொடர்க")
                          : l("save")}
                      </button>
                    </div>
                  </div>
                )}
                {view && (
                  <Link className="btn primary" href={base + suffix}>
                    {t(
                      "Choose a service from My Properties",
                      "எனது சொத்துகளில் சேவையைத் தேர்ந்தெடுக்கவும்",
                    )}
                  </Link>
                )}
              </div>
              <aside className="stack">
                {step !== 1 && step !== 3 && (
                  <Area value={area?.area || ""} unit={area?.unit || ""} />
                )}
                <div className="sheet guide">
                  <Image src="/survey.svg" alt="" width={360} height={240} />
                  <h3>
                    {t("Where to look on your Patta", "பட்டாவில் எங்கு பார்க்கலாம்?")}
                  </h3>
                  <p>
                    {t(
                      "Find the survey column for the land parcel and the subdivision column for its smaller part. In 125/2A, 125 is the survey and 2A is the subdivision.",
                      "நிலத்தின் புல எண்ணையும் சிறு பகுதியின் உட்பிரிவையும் பட்டாவில் பார்க்கவும். 125/2A என்பதில் 125 புல எண், 2A உட்பிரிவு.",
                    )}
                  </p>
                  {s && <small>{ta ? s.detail : s.description}</small>}
                </div>
                <div className="sheet">
                  <strong>{t("Official portals", "அரசுத் தளங்கள்")}</strong>
                  <a
                    href="https://eservices.tn.gov.in/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t("Tamil Nadu land records", "தமிழ்நாடு நிலப் பதிவுகள்")} ↗
                  </a>
                  <a
                    href="https://tnreginet.gov.in/portal/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    TNREGINET ↗
                  </a>
                  <small>
                    {t(
                      "No live government connection. You can continue with missing documents.",
                      "நேரடி அரசு இணைப்பு இல்லை. ஆவணமின்றித் தொடரலாம்.",
                    )}
                  </small>
                </div>
              </aside>
            </div>
          </>
        )}
      </main>
    </>
  );
}
