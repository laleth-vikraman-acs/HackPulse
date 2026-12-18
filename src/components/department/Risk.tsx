"use client";
import { useState, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ShieldAlert,
  FileSearch,
  ArrowUpRight,
  ScanSearch,
  Scale,
  Files,
  ClipboardCheck,
} from "lucide-react";
import { useLanguage } from "../shared";
import { service, when } from "../citizen/Layout";
import { tr } from "@/lib/requests";
import { fieldNames } from "@/lib/intelligence";
import { localize, type File7, type Run7 } from "@/lib/investigation/catalog";
import { labels8, warning8, gaps8 } from "@/lib/investigation/labels8";
import type { Department, Detail } from "@/lib/investigation/office";
import type { Assessment } from "@/lib/investigation/risk";
type Pair = Assessment["pairs"][number];
type Call = (action: string, args?: object) => Promise<boolean>;
const fmt = (n: number | null, suffix = "") =>
  n === null ? "—" : Number(n.toFixed(2)) + suffix;
function useWords() {
  const { ta, t } = useLanguage();
  return { ta, t, w: (v: string) => localize(labels8[v] || v, ta) };
}
function Notice() {
  const { w } = useWords();
  return <p className="notice8">{w(warning8)}</p>;
}
export function Centre({ data }: { data: Department }) {
  const { t, w, ta } = useWords(),
    [query, search] = useState(""),
    [filters, set] = useState<Record<number, string>>({}),
    [page, go] = useState(0),
    [metric, pick] = useState(0),
    [order, sort] = useState("priority");
  const cases = data.cases.flatMap((c) =>
    c.risk ? [{ ...c, risk: c.risk }] : [],
  );
  type Row = (typeof cases)[number];
  const high = (r: Row) => r.risk.priority > 0 || Number(r.risk.score) > 40;
  const cards = [
    t("Applications assessed", "மதிப்பிட்டவை"),
    t("Priority review", "முன்னுரிமை"),
    t("Competing transfers", "முரண்பட்ட விற்பனை"),
    t("Conflicting copies", "முரண்பட்ட நகல்கள்"),
    t("Limited evidence", "குறைந்த ஆதாரம்"),
    t("Awaiting review", "ஆய்வு நிலுவை"),
  ];
  const tests = [
    () => true,
    high,
    (r: Row) => r.risk.competing,
    (r: Row) => r.risk.copies > 0,
    (r: Row) => Number(r.risk.coverage) < 50,
    (r: Row) => r.risk.waiting,
  ];
  const fields = (c: Row) => [
    [w(c.risk.classification)],
    [
      Number(c.risk.coverage) < 50
        ? t("Limited", "குறைவு")
        : Number(c.risk.coverage) < 80
          ? t("Partial", "பகுதி")
          : t("Substantial", "போதுமானது"),
    ],
    c.risk.types.map(w),
    [c.place?.district],
    [c.place?.village],
    [c.place?.survey],
    [service(c.service, ta)],
    [c.reviewer],
    [new Date(c.risk.at + 19800000).toISOString().slice(0, 10)],
    [
      c.risk.waiting
        ? t("Pending", "நிலுவை")
        : t("No open conflict", "திறந்த முரண்பாடு இல்லை"),
    ],
  ];
  const rows = cases
    .filter(
      (c) =>
        tests[metric](c) &&
        [c.ref, c.place?.ref, c.name, ...fields(c).flat()]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()) &&
        fields(c).every((v, i) => !filters[i] || v.includes(filters[i])),
    )
    .sort(
      (a, b) =>
        (order === "priority"
          ? Number(high(b)) - Number(high(a))
          : order === "score"
            ? (b.risk.score ?? -1) - (a.risk.score ?? -1)
            : 0) || b.risk.at - a.risk.at,
    );
  const current = Math.min(page, Math.max(0, Math.ceil(rows.length / 10) - 1));
  return (
    <div className="stack7 risk8">
      <div>
        <h1>{t("Risk & Conflict Centre", "இடர் மற்றும் முரண்பாட்டு மையம்")}</h1>
        <p>
          {t(
            "Review conflicting land records, competing transactions and evidence requiring attention.",
            "முரண்பட்ட பதிவுகள், பரிவர்த்தனைகள் மற்றும் ஆதாரங்களை ஆராயவும்.",
          )}
        </p>
      </div>
      <div className="metrics8">
        {[
          Scale,
          ShieldAlert,
          ScanSearch,
          Files,
          FileSearch,
          ClipboardCheck,
        ].map((Icon, i) => (
          <button
            key={i}
            aria-pressed={metric === i}
            onClick={() => {
              pick(i);
              go(0);
            }}
          >
            <Icon size={20} />
            <b>{cases.filter(tests[i]).length}</b>
            {cards[i]}
          </button>
        ))}
      </div>
      <section className="card7">
        <div className="bar7">
          <input
            aria-label={t("Search cases", "தேடுக")}
            type="search"
            placeholder={t("Reference, name or survey", "எண், பெயர் அல்லது புலம்")}
            value={query}
            onChange={(e) => {
              search(e.target.value);
              go(0);
            }}
          />
          <select
            aria-label={t("Sort", "வரிசை")}
            onChange={(e) => sort(e.target.value)}
          >
            <option value="priority">{t("Priority first", "முன்னுரிமை")}</option>
            <option value="score">{t("Highest points", "அதிக மதிப்பெண்")}</option>
            <option value="date">{t("Newest", "சமீபத்தியவை")}</option>
          </select>
          <button
            onClick={() => {
              set({});
              pick(0);
              search("");
              go(0);
            }}
          >
            {t("Clear filters", "வடிகட்டிகளை நீக்கு")}
          </button>
        </div>
        <div className="filters8">
          {[
            "Classification|வகை",
            "Coverage|முழுமை",
            "Conflict|முரண்பாடு",
            "District|மாவட்டம்",
            "Village|கிராமம்",
            "Survey|புல எண்",
            "Grievance|குறை",
            "Reviewer|அலுவலர்",
            "Date|தேதி",
            "Review status|ஆய்வு நிலை",
          ].map((k, i) => (
            <select
              key={k}
              aria-label={w(k)}
              value={filters[i] || ""}
              onChange={(e) => {
                set({ ...filters, [i]: e.target.value });
                go(0);
              }}
            >
              <option value="">{w(k)}</option>
              {[...new Set(cases.flatMap((c) => fields(c)[i]))]
                .filter(Boolean)
                .map((x) => (
                  <option key={x}>{x}</option>
                ))}
            </select>
          ))}
        </div>
        <h2>
          {cards[metric]} · {rows.length}
        </h2>
        {!rows.length && (
          <p>
            {t(
              "No matching assessments. Start an investigation in Applications.",
              "மதிப்பீடுகள் இல்லை. விண்ணப்பங்களில் ஆய்வைத் தொடங்கவும்.",
            )}
          </p>
        )}
        {rows.slice(current * 10, current * 10 + 10).map((c) => (
          <Link
            className="case8"
            href={"/department/applications/" + c.id + "?tab=10"}
            key={c.id}
          >
            <span>
              <strong>{c.ref}</strong>
              <small>
                {c.place?.ref} · {c.place?.survey}
              </small>
            </span>
            <span>
              {c.risk.types.map(w).join(", ") || w(c.risk.classification)}
              <small>
                {high(c)
                  ? t("Priority", "முன்னுரிமை")
                  : t("Standard", "வழக்கமானது")}
              </small>
            </span>
            <span>
              {fmt(c.risk.score)} / {c.risk.max}
              <small>
                {t("Coverage", "முழுமை")} · {fmt(c.risk.coverage, "%")}
              </small>
            </span>
            <span>
              {c.reviewer}
              <small>{when(c.risk.at, ta)}</small>
            </span>
            <strong>
              {c.risk.waiting ? t("Review", "ஆய்வு") : t("Open", "திற")} ↗
            </strong>
          </Link>
        ))}
        <div className="spread7">
          <button disabled={!current} onClick={() => go(current - 1)}>
            ←
          </button>
          {current + 1} / {Math.ceil(rows.length / 10) || 1}
          <button
            disabled={(current + 1) * 10 >= rows.length}
            onClick={() => go(current + 1)}
          >
            →
          </button>
        </div>
      </section>
      <Notice />
    </div>
  );
}
function Gauge({
  n,
  title,
  note,
  max = 100,
  unit = "%",
}: {
  n: number | null;
  title: string;
  note: string;
  max?: number;
  unit?: string;
}) {
  return (
    <div className="card7 gauge8">
      <b
        style={{
          background:
            "conic-gradient(var(--arc) " +
            ((n || 0) * 100) / (max || 100) +
            "%,#e7edf7 0)",
        }}
      >
        <span>{fmt(n, unit)}</span>
      </b>
      <div>
        <strong>{title}</strong>
        <small>{note}</small>
      </div>
    </div>
  );
}
function Sources({ files, aid }: { files: File7[]; aid: string }) {
  return (
    <div className="sources7">
      {files.map((d) => (
        <div className="inset7" key={d.id}>
          <strong>{d.name}</strong>
          {d.facts
            .filter((f) =>
              [
                "holder",
                "survey",
                "area",
                "interest",
                "date",
                "number",
                "buyer",
                "seller",
                "sro",
                "transaction",
                "schedule",
                "registered",
                "prior",
                "year",
              ].includes(f.key),
            )
            .map((f, i) => (
              <a
                key={i}
                target="_blank"
                rel="noopener"
                href={
                  "/intelligence?scope=" +
                  aid +
                  "&doc=" +
                  d.id +
                  "&page=" +
                  f.page +
                  "&job=" +
                  d.job +
                  "&reading=" +
                  f.reading +
                  "&enhanced=" +
                  Number(f.method === "enhanced")
                }
              >
                <small>
                  {f.quote} · p.{f.page} ↗
                </small>
              </a>
            ))}
        </div>
      ))}
    </div>
  );
}
function Compare({
  pair,
  files,
  aid,
}: {
  pair: Pair;
  files: File7[];
  aid: string;
}) {
  const { t, w } = useWords(),
    [zoom, set] = useState(100),
    [mode, show] = useState(0),
    [pages, page] = useState([1, 1]),
    [sync, link] = useState(false),
    ref = useRef<HTMLElement>(null);
  const [a, b] = [pair.a, pair.b].map((id) => files.find((d) => d.id === id)!);
  const canSync =
    a.prints?.length === b.prints?.length &&
    !!a.prints?.length &&
    (pair.pixel || pair.relation === "EXACT_DUPLICATE");
  const raw = (d: File7, k: string) =>
    d.facts
      .filter((f) => f.key === k)
      .map((f) => (f.value || "—") + " · p." + f.page + " · " + w(f.confidence))
      .join(", ") || "—";
  return (
    <section ref={ref} className="card7 compare8 stack7">
      <h2>{w(pair.relation)}</h2>
      <div className="chips8">
        {[
          "Visual|படம்",
          "OCR|உரை",
          "Registration|பதிவு",
          "Property|நிலம்",
          "Parties|நபர்கள்",
        ].map((v, i) => (
          <span key={v}>
            {w(v)} <b>{fmt(pair.signals[i], "%")}</b>
          </span>
        ))}
      </div>
      <p>
        {w(pair.match)} · {t("Comparable signal weight", "ஒப்பிடக்கூடிய எடை")}{" "}
        {pair.coverage}%
      </p>
      <div className="bar7">
        {["Fields|புலங்கள்", "Originals|அசல்", "OCR text|OCR உரை"].map((v, i) => (
          <button key={v} aria-pressed={mode === i} onClick={() => show(i)}>
            {w(v)}
          </button>
        ))}
        <button
          onClick={() =>
            document.fullscreenElement
              ? document.exitFullscreen()
              : ref.current?.requestFullscreen()
          }
        >
          {t("Fullscreen", "முழுத்திரை")}
        </button>
      </div>
      {mode === 1 && (
        <div className="bar7">
          <button onClick={() => set(Math.max(50, zoom - 20))}>−</button>
          {zoom}%
          <button onClick={() => set(Math.min(240, zoom + 20))}>+</button>
          {canSync && (
            <label>
              <input
                type="checkbox"
                checked={sync}
                onChange={(e) => {
                  link(e.target.checked);
                  page([pages[0], pages[0]]);
                }}
              />
              {t("Link identical pages", "ஒரே பக்கங்களை இணை")}
            </label>
          )}
        </div>
      )}
      <div className="sources7">
        {[a, b].map((d, i) => (
          <div key={d.id} className="inset7">
            <a
              href={
                "/intelligence?scope=" +
                aid +
                "&doc=" +
                d.id +
                "&page=" +
                pages[i]
              }
              target="_blank"
              rel="noopener"
            >
              <b>
                {i ? "B" : "A"} · {d.name}
              </b>{" "}
              <ArrowUpRight size={14} />
            </a>
            {mode === 1 && (
              <>
                <div className="bar7">
                  {[-1, 1].map((n) => (
                    <button
                      key={n}
                      disabled={
                        n < 0
                          ? pages[i] <= 1
                          : pages[i] >= (d.prints?.length || 1)
                      }
                      onClick={() =>
                        page(pages.map((p, j) => (sync || i === j ? p + n : p)))
                      }
                    >
                      {n < 0 ? "←" : "→"}
                    </button>
                  ))}
                  p.{pages[i]}
                </div>
                <div className="scan8">
                  <Image
                    unoptimized
                    alt={d.name}
                    width={900}
                    height={1200}
                    style={{
                      width: zoom + "%",
                      height: "auto",
                      maxWidth: "none",
                    }}
                    src={
                      "/api/intelligence?scope=" +
                      aid +
                      "&doc=" +
                      d.id +
                      "&page=" +
                      pages[i]
                    }
                  />
                </div>
              </>
            )}
            {mode === 2 && <pre>{d.text8 || "—"}</pre>}
          </div>
        ))}
      </div>
      {mode === 0 &&
        pair.differences.map((f) => (
          <div key={f.key} className="diff8" data-state={f.state}>
            <div>
              <strong>{w(fieldNames[f.key] || f.key)}</strong>
              <small>{w(f.state)}</small>
            </div>
            <span>A · {raw(a, f.key)}</span>
            <span>B · {raw(b, f.key)}</span>
          </div>
        ))}
      {!!pair.regions.length && (
        <small>
          {t(
            "Changed cells in 4 × 4 image grid, reading left to right. Check scan quality.",
            "4 × 4 படக் கட்டத்தில் மாறிய பகுதிகள். தெளிவைச் சரிபார்க்கவும்.",
          )}{" "}
          {pair.regions.map((x) => "p." + x.page + " #" + x.cell).join(", ")}
        </small>
      )}
    </section>
  );
}
function Transfers({
  run,
  aid,
  risk,
}: {
  run: Run7;
  aid: string;
  risk: Assessment;
}) {
  const { t, w } = useWords(),
    [zoom, set] = useState(1),
    [chosen, pick] = useState(0),
    pan = useRef<number[]>([]);
  const items = run.memory.transactions;
  return (
    <section className="card7 stack7">
      <h2>{t("Recorded transfers", "பதிவான பரிவர்த்தனைகள்")}</h2>
      <div className="bar7">
        <button onClick={() => set(Math.max(0.65, zoom - 0.15))}>−</button>
        <button onClick={() => set(1)}>{t("Fit", "பொருத்து")}</button>
        <button onClick={() => set(Math.min(2.5, zoom + 0.15))}>+</button>
      </div>
      <small>
        {t(
          "Drag or scroll to pan. Select an arrow for sources. Solid lines show recorded entries. Dashed lines need verification.",
          "நகர்த்த இழுக்கவும். ஆதாரத்திற்கு அம்பைத் தேர்ந்தெடுக்கவும். இடைக்கோட்டைச் சரிபார்க்கவும்.",
        )}
      </small>
      <div
        className="pan8"
        onPointerDown={(e) => {
          pan.current = [
            e.clientX,
            e.clientY,
            e.currentTarget.scrollLeft,
            e.currentTarget.scrollTop,
          ];
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1 && pan.current.length) {
            const [x, y, l, h] = pan.current;
            e.currentTarget.scrollTo(l + x - e.clientX, h + y - e.clientY);
          }
        }}
        onPointerUp={() => (pan.current = [])}
      >
        <div style={{ zoom }}>
          {items.map((v, i) => {
            const d = run.memory.files.find((f) => f.id === v.doc)!;
            const val = (key: string) =>
              d.facts.find((f) => f.key === key)?.value;
            const issue = risk.claims.some(
              (c) =>
                c.factor === "TRANSACTION_CONFLICT" &&
                c.points >= 15 &&
                !c.suppressed &&
                c.docs.includes(d.id),
            );
            const label = issue
              ? w("Competing · verify|முரண்பாடு · சரிபார்க்கவும்")
              : d.partial
                ? w("Partial|பகுதி")
                : val("interest") || w("Unverified|சரிபார்க்கப்படவில்லை");
            return (
              <button
                key={i}
                className="edge8"
                data-issue={issue || !val("interest")}
                aria-pressed={i === chosen}
                onClick={() => pick(i)}
              >
                <b>{val("seller") || val("executant") || "?"}</b>
                <span>
                  {v.date || val("year")} · {v.type} · {val("number")} →
                  <small>
                    {label} · {val("survey")} · {val("area")}
                  </small>
                </span>
                <b>{val("buyer") || val("claimant") || "?"}</b>
              </button>
            );
          })}
        </div>
      </div>
      {!items.length ? (
        <p>
          {t(
            "No supported transfers. Check transaction records.",
            "பரிவர்த்தனை ஆதாரம் இல்லை.",
          )}
        </p>
      ) : (
        <Sources
          aid={aid}
          files={run.memory.files.filter((d) => d.id === items[chosen]?.doc)}
        />
      )}
    </section>
  );
}
export function RiskPanel({
  detail,
  act,
  aid,
  review,
  run,
  open,
}: {
  detail: Detail;
  act: Call;
  aid: string;
  review: boolean;
  run: Run7;
  open: (n: number) => void;
}) {
  const { ta, t, w } = useWords(),
    [view, show] = useState(0),
    [factor, choose] = useState(0),
    [pairIndex, select] = useState(0),
    [reason, note] = useState(""),
    [category, change] = useState("EC");
  const r = run.memory.risk;
  if (!r)
    return (
      <section className="card7">
        <p>
          {t(
            "No assessment saved for this version. Run the investigation to calculate it.",
            "இந்தப் பதிப்பில் மதிப்பீடு இல்லை. ஆய்வை இயக்கவும்.",
          )}
        </p>
        <Notice />
      </section>
    );
  const f = r.factors[factor],
    pair = r.pairs[pairIndex],
    docs = run.memory.files;
  const status = (key: string) =>
    detail.history.find((a) => a.subject === key)?.decision || "PENDING";
  const btn = (key: string, options: string[]) => (
    <div className="bar7">
      <strong>{w(status(key))}</strong>
      {review &&
        options.map((v) => (
          <button
            key={v}
            disabled={!reason.trim()}
            onClick={async () => {
              if (await act("riskReview", { subject: key, value: v, reason }))
                note("");
            }}
          >
            {w(v)}
          </button>
        ))}
    </div>
  );
  const focus = r.claims.filter((c) => c.points > 0 && !c.suppressed);
  return (
    <div className="stack7 risk8">
      <section className="card7 stack7">
        <div className="spread7">
          <h2>
            <ShieldAlert />
            {t("Risk Assessment", "இடர் மதிப்பீடு")}
          </h2>
          <small>
            V{run.version} · {r.version} · {when(r.at, ta)}
          </small>
        </div>
        <Notice />
        <div className="three8">
          <Gauge
            title={t("Conflict points", "முரண்பாட்டுப் புள்ளிகள்")}
            n={r.score}
            unit={" / " + r.max}
            max={r.max}
            note={w(r.classification)}
          />
          <Gauge
            title={t("Evidence Coverage", "ஆதாரங்களின் முழுமை")}
            n={r.coverage}
            note={
              r.preliminary
                ? t("Partial · preliminary", "பகுதி · ஆரம்ப மதிப்பீடு")
                : Number(r.coverage) >= 80
                  ? t("Substantial", "போதுமானது")
                  : t("Limited evidence", "குறைந்த ஆதாரம்")
            }
          />
          <Gauge
            title={t("Document Similarity", "ஆவண ஒற்றுமை")}
            n={pair?.score ?? null}
            note={
              pair
                ? w(pair.relation)
                : t("Select two files", "இரு கோப்புகள் தேவை")
            }
          />
        </div>
        <div className="spread7">
          <b>
            {r.priority.length || Number(r.score) > 40
              ? t("Priority review", "முன்னுரிமை ஆய்வு")
              : t("Officer review", "அலுவலர் ஆய்வு")}
          </b>
          <small>
            {t(
              "Prototype weights · validation required",
              "மாதிரி எடைகள் · சரிபார்ப்பு தேவை",
            )}
          </small>
        </div>
        {r.claims
          .filter((c) => r.priority.includes(c.id))
          .map((c) => (
            <div className="alert8" key={c.id}>
              {w(c.reason)}
            </div>
          ))}
        {pair && (
          <select
            aria-label={t("Comparison pair", "ஒப்பீட்டு இணை")}
            value={pairIndex}
            onChange={(e) => select(+e.target.value)}
          >
            {r.pairs.map((p, i) => (
              <option key={p.id} value={i}>
                {[p.a, p.b]
                  .map((id) => docs.find((d) => d.id === id)?.name)
                  .join(" ↔ ")}
              </option>
            ))}
          </select>
        )}
        <div className="bar7 sub8">
          {[
            "Factors|காரணிகள்",
            "Compare documents|ஆவண ஒப்பீடு",
            "Transfer graph|பரிவர்த்தனை வரைபடம்",
            "Coverage|முழுமை",
            "History|வரலாறு",
            "Review|பரிசீலனை",
          ].map((k, i) => (
            <button key={k} onClick={() => show(i)} aria-pressed={view === i}>
              {w(k)}
            </button>
          ))}
        </div>
      </section>
      <div className="layout8">
        <div className="stack7">
          {view === 0 && (
            <section className="card7 stack7">
              <h2>{t("Factor breakdown", "காரணி விவரம்")}</h2>
              {r.factors.map((v, i) => (
                <button
                  key={v.id}
                  className="factor8"
                  aria-pressed={i === factor}
                  onClick={() => choose(i)}
                >
                  <span>
                    {w(v.id)}
                    <small>
                      {w(v.status)} · {v.docs.length} {t("sources", "ஆதாரங்கள்")}
                    </small>
                  </span>
                  <span className="track8">
                    <i
                      style={{ width: (100 * (v.points || 0)) / v.max + "%" }}
                    />
                  </span>
                  <strong>
                    {fmt(v.points)} / {v.max}
                  </strong>
                </button>
              ))}
              <h3>
                {w(f.id)} · {w(f.confidence)}
              </h3>
              {f.points !== null && (
                <p>
                  {f.max} × {fmt(f.severity)} = {fmt(f.points)}
                </p>
              )}
              {r.claims
                .filter((c) => c.factor === f.id)
                .map((c) => (
                  <div key={c.id} className="inset7">
                    <b>
                      #{c.incident.slice(0, 6)} · {c.points}{" "}
                      {t("points", "புள்ளிகள்")}
                    </b>
                    <p>{w(c.reason)}</p>
                    {c.suppressed && (
                      <strong>
                        {c.suppressed === "OVERLAP"
                          ? t(
                              "Excluded. A stronger or equal signal covers this incident.",
                              "அதே முரண்பாடு ஏற்கெனவே சேர்க்கப்பட்டுள்ளது.",
                            )
                          : t(
                              "Excluded after human review",
                              "ஆய்வின்படி நீக்கப்பட்டது",
                            )}
                      </strong>
                    )}
                    <small>{w(status(c.id))}</small>
                  </div>
                ))}
              <p>{w(gaps8[f.id])}</p>
              <Sources
                aid={aid}
                files={docs.filter((d) => f.docs.includes(d.id))}
              />
              <button onClick={() => open(3)}>
                {t("Open agent findings", "ஆய்வு முடிவுகள்")}
              </button>
            </section>
          )}
          {view === 1 &&
            (pair ? (
              <Compare key={pair.id} files={docs} aid={aid} pair={pair} />
            ) : (
              <p>{t("Two submitted files required.", "இரு கோப்புகள் தேவை.")}</p>
            ))}
          {view === 2 && <Transfers run={run} aid={aid} risk={r} />}
          {view === 3 && (
            <section className="card7 stack7">
              <h2>{t("Missing Evidence", "விடுபட்ட ஆதாரங்கள்")}</h2>
              <p>
                {t(
                  "Evaluated weight ÷ applicable weight",
                  "மதிப்பிட்ட எடை ÷ பொருந்தும் எடை",
                )}{" "}
                ·{" "}
                {r.factors.reduce(
                  (n, f) => n + (f.points === null ? 0 : f.max),
                  0,
                )}{" "}
                / {r.max}
              </p>
              {r.factors
                .filter((f) => f.points === null && f.applicable)
                .map((f) => (
                  <div key={f.id} className="inset7">
                    <b>
                      {w(f.id)} · {f.max}
                    </b>
                    <p>{w(gaps8[f.id])}</p>
                  </div>
                ))}
              {run.memory.findings
                .filter((f) => f.request && !f.held)
                .map((f) => (
                  <button key={f.id} onClick={() => open(3)}>
                    {w(f.title)} ↗
                  </button>
                ))}
            </section>
          )}
          {view === 4 && (
            <section className="card7 stack7">
              <h2>{t("Assessment history", "மதிப்பீட்டு வரலாறு")}</h2>
              {detail.assessments.map((a, i) => {
                const old = detail.assessments[i + 1];
                return (
                  <div key={a.rid} className="inset7">
                    <b>
                      V{a.version} · {when(a.at, ta)}
                    </b>
                    <small>{a.config}</small>
                    <p>
                      {t("Points", "புள்ளிகள்")} {fmt(old?.score ?? null)} →{" "}
                      {fmt(a.score)} · {t("Coverage", "முழுமை")}{" "}
                      {fmt(old?.coverage ?? null, "%")} → {fmt(a.coverage, "%")}
                    </p>
                    {a.changes.map(w).join(", ") ||
                      w("No recorded point changes|புள்ளிகளில் மாற்றமில்லை")}
                  </div>
                );
              })}
              <button onClick={() => open(2)}>
                {t("Inspect a previous run", "பழைய ஆய்வைப் பார்க்கவும்")}
              </button>
            </section>
          )}
          {view === 5 && (
            <section className="card7 stack7">
              <h2>{t("Review decisions", "ஆய்வு முடிவுகள்")}</h2>
              {focus.map((c) => (
                <div className="inset7" key={c.id}>
                  <b>{w(c.factor)}</b>
                  <p>{w(c.reason)}</p>
                  {btn(c.id, [
                    "CONFIRMED",
                    "NEEDS_RECHECK",
                    "DISMISSED",
                    "REFERRED_TO_SPECIALIST",
                    "INSPECTION",
                    "RESOLVED",
                  ])}
                </div>
              ))}
              {!focus.length && (
                <p>{w("No open scored incidents|திறந்த முரண்பாடுகள் இல்லை")}</p>
              )}
              {detail.history
                .filter((a) =>
                  /^(risk|parcel|copy|related|request)-/.test(a.subject),
                )
                .map((a) => (
                  <div key={a.seq}>
                    <b>
                      {a.officer} · {w(a.decision)}
                    </b>
                    <p>{a.reason}</p>
                    <small>{when(a.at, ta)}</small>
                  </div>
                ))}
            </section>
          )}
        </div>
        <aside className="card7 stack7">
          <h2>{t("Officer review", "அலுவலர் ஆய்வு")}</h2>
          {review && (
            <label>
              {t("Private reason for decision", "முடிவிற்கான தனிப்பட்ட காரணம்")}
              <textarea
                value={reason}
                maxLength={1200}
                onChange={(e) => note(e.target.value)}
              />
            </label>
          )}
          {view !== 5 && (
            <button className="primary7" onClick={() => show(5)}>
              {t("Review conflicts", "முரண்பாடுகளை ஆய்வு செய்")} · {focus.length}
            </button>
          )}
          {pair && (
            <>
              <b>{t("Selected parcel pair", "நில ஒப்பீடு")}</b>
              <small>{w(pair.match)}</small>
              {btn("parcel-" + pair.id, ["MATCHED", "REJECTED"])}
              <b>{t("Document classification", "ஆவண வகை")}</b>
              <small>{w(pair.relation)}</small>
              {btn("copy-" + pair.id, [
                "CONFIRMED",
                "DISMISSED",
                "NEEDS_RECHECK",
              ])}
            </>
          )}
          <b>
            {t("Related submissions", "தொடர்புடைய விண்ணப்பங்கள்")} ·{" "}
            {detail.related.length}
          </b>
          {detail.related.map((v, i) => (
            <div key={v.token}>
              #{i + 1} · {w(v.kind)}
              {btn(v.token, ["MATCHED", "REJECTED"])}
            </div>
          ))}
          {review && (
            <>
              <b>{t("Additional evidence", "கூடுதல் ஆதாரம்")}</b>
              <select
                aria-label={w("Evidence|ஆதாரம்")}
                onChange={(e) => change(e.target.value)}
                value={category}
              >
                <option>EC</option>
                <option>FMB</option>
                <option value="sale">{w("Sale deed|விற்பனை ஆவணம்")}</option>
              </select>
              <small>
                {t(
                  "Additional details are needed to clarify the submitted records. Please share the available record or explain an alternative.",
                  "சமர்ப்பித்த பதிவுகளுக்கு கூடுதல் விவரங்கள் தேவை. கிடைக்கும் பதிவை பகிரவும் அல்லது மாற்று ஆதாரத்தை விளக்கவும்.",
                )}
              </small>
              <button
                disabled={!reason.trim()}
                onClick={() => act("riskRequest", { reason, value: category })}
              >
                {t("Approve and send request", "ஒப்புதல் அளித்து அனுப்பு")}
              </button>
              <button onClick={() => act("start")}>
                {t("Recalculate", "மறுமதிப்பீடு")}
              </button>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
