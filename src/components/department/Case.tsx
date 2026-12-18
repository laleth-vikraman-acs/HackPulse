"use client";
import dynamic from "next/dynamic";
const Desk = dynamic(() => import("../land9/Desk"), { ssr: false });
const RiskPanel = dynamic(() => import("./Risk").then((m) => m.RiskPanel));
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Play,
  Pause,
  Square,
  Sparkles,
  FileSearch,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  GitBranch,
  History,
  ClipboardCheck,
  Maximize2,
  Send,
  Workflow,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";
import { useLanguage } from "../shared";
import { when, service } from "../citizen/Layout";
import { post } from "../requests/Common";
import Request from "../requests/Request";
import { labels, tr, type Entry } from "@/lib/requests";
import { fieldNames } from "@/lib/intelligence";
import {
  agents,
  live,
  localize,
  decisions,
  type Fact,
  type Agent,
  type Finding,
  type Run7,
} from "@/lib/investigation/catalog";
import type { Department, Detail } from "@/lib/investigation/office";
import { Pill } from "./Department";
const tabs = [
  "Overview|மேலோட்டம்",
  "Documents|ஆவணங்கள்",
  "AI Investigation|செயற்கை நுண்ணறிவு ஆய்வு",
  "Agent Findings|ஆய்வு முடிவுகள்",
  "Ownership Timeline|பரிமாற்ற வரலாறு",
  "Family|குடும்பம்",
  "Survey|நில அளவை",
  "Review Decisions|ஆய்வுத் தீர்மானங்கள்",
  "Recommendations|பரிந்துரைகள்",
  "Activity Log|செயல்பாட்டு வரலாறு",
  "Risk Assessment|இடர் மதிப்பீடு",
];
const endpoint = "/api/investigations";
const studio = (aid: string, id: string) =>
  "/intelligence?scope=" + aid + "&doc=" + id;
const file = (aid: string, id: string, page = 1) =>
  "/api/applications?id=" + aid + "&doc=" + id + "&page=" + page;
type Props = {
  app: Entry;
  row: Department["cases"][number];
  initial: Detail;
  tab: number;
  online: boolean;
};
type Call = (action: string, args?: object) => Promise<boolean>;
function Graph({ run }: { run: Run7 }) {
  const { ta, t } = useLanguage(),
    [node, pick] = useState<Agent>(run.stage),
    m = run.memory,
    selected = m.tasks.find((k) => k.agent === node);
  const grid = useRef<HTMLDivElement>(null);
  const [links, draw] = useState<
    { id: string; path: string; to: Agent; from: Agent }[]
  >([]);
  useEffect(() => {
    const el = grid.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      const nodes = Array.from(el.querySelectorAll("button"));
      draw(
        m.tasks.flatMap((task, i) =>
          task.deps.flatMap((from) => {
            const a = nodes[m.tasks.findIndex((v) => v.agent === from)],
              b = nodes[i];
            if (!a || !b) return [];
            const x = a.offsetLeft + a.offsetWidth,
              y = a.offsetTop + a.offsetHeight / 2,
              u = b.offsetLeft,
              v = b.offsetTop + b.offsetHeight / 2;
            const lane = a.offsetTop + a.offsetHeight + 10;
            const path =
              a.offsetTop === b.offsetTop
                ? u - x <= 24
                  ? "M" + x + " " + y + " H" + u
                  : "M" +
                    x +
                    " " +
                    y +
                    " h8 V" +
                    lane +
                    " H" +
                    (u - 8) +
                    " V" +
                    v +
                    " H" +
                    u
                : "M" +
                  (x - a.offsetWidth / 2) +
                  " " +
                  (a.offsetTop + a.offsetHeight) +
                  " V" +
                  lane +
                  " H" +
                  (u + b.offsetWidth / 2) +
                  " V" +
                  b.offsetTop;
            return [{ id: from + task.agent, path, to: task.agent, from }];
          }),
        ),
      );
    });
    observer.observe(el);
    el.querySelectorAll("button").forEach((b) => observer.observe(b));
    return () => observer.disconnect();
  }, [m.tasks, ta]);
  return (
    <section className="card7">
      <div className="spread7">
        <h2>
          <GitBranch />
          {t("Investigation workflow", "ஆய்வு ஓட்டம்")}
        </h2>
        <Pill v={run.state} />
      </div>
      <div className="graph7" ref={grid}>
        <svg className="edges7" aria-hidden="true">
          {links.map((e) => (
            <path
              key={e.id}
              d={e.path}
              className={
                e.to === run.stage && live.includes(run.state)
                  ? "moving7"
                  : e.to === node || e.from === node
                    ? "selected7"
                    : ""
              }
            />
          ))}
        </svg>
        {m.tasks.map((k, i) => (
          <button
            key={k.agent}
            aria-pressed={node === k.agent}
            className={
              k.state === "RUNNING" && live.includes(run.state) ? "flow7" : ""
            }
            onClick={() => pick(k.agent)}
          >
            <span>{String(i + 1).padStart(2, "0")}</span>
            <strong>{tr(agents[k.agent][0], ta)}</strong>
            <Pill
              v={
                run.stage === k.agent && !live.includes(run.state)
                  ? run.state
                  : k.state
              }
            />
            <small>
              {k.deps.map((d) => tr(agents[d][0], ta)).join(" + ") ||
                t("Case", "விண்ணப்பம்")}
            </small>
          </button>
        ))}
      </div>
      {selected && (
        <div className="inset7">
          <div className="spread7">
            <strong>{tr(agents[node][1], ta)}</strong>
            <span>
              {selected.ms} ms · {selected.tool}
            </span>
          </div>
          <p>
            {localize(selected.summary, ta)} ·{" "}
            {selected.input
              .map((id) => m.files.find((d) => d.id === id)?.name)
              .join(", ")}
          </p>
          {m.findings
            .filter((f) => f.agent === node)
            .map((f) => (
              <p key={f.id}>{tr(f.title, ta)}</p>
            ))}
        </div>
      )}
    </section>
  );
}
function Log({ run }: { run: Run7 }) {
  const [limit, more] = useState(15);
  const { t, ta } = useLanguage();
  return (
    <section className="card7">
      <h2>
        <History />
        {t("Execution history", "செயல்பாட்டு வரலாறு")}
      </h2>
      {run.logs
        .slice(-limit)
        .reverse()
        .map((l) => (
          <div className="line7" key={l.seq}>
            <span>
              <strong>{tr(agents[l.agent][0], ta)}</strong> ·{" "}
              {localize(l.summary, ta)}
              <small>
                {when(l.at, ta)} · {l.tool} · {l.elapsed} ms
              </small>
            </span>
            <Pill v={l.outcome} />
          </div>
        ))}
      {run.logs.length > limit && (
        <button onClick={() => more(limit + 15)}>
          {t("Show older steps", "முந்தைய படிகள்")}
        </button>
      )}
    </section>
  );
}
function Citation({
  aid,
  f,
  files,
}: {
  aid: string;
  f: Fact;
  files: Detail["files"];
}) {
  const { ta, t } = useLanguage();
  const name = files.find((d) => d.id === f.doc)?.name;
  const content = (
    <>
      <b>
        {name || t("Application statement", "விண்ணப்பத் தகவல்")}{" "}
        {f.page ? " · " + t("Page ", "பக்கம் ") + f.page : ""}
      </b>
      <strong>
        {tr(fieldNames[f.key] || f.key, ta)} ·{" "}
        {f.value || localize("UNKNOWN", ta)}
      </strong>
      <q>{f.quote}</q>
      <small>
        {localize(f.confidence, ta)} · {f.method}
      </small>
    </>
  );
  return f.doc ? (
    <a
      target="_blank"
      rel="noopener"
      className="cite7"
      href={
        studio(aid, f.doc) +
        "&page=" +
        Math.max(1, f.page) +
        (f.sourceJob && f.reading !== undefined
          ? "&job=" +
            encodeURIComponent(f.sourceJob) +
            "&reading=" +
            f.reading +
            "&enhanced=" +
            Number(f.method === "enhanced")
          : "")
      }
    >
      {content}
      <ArrowUpRight size={15} />
    </a>
  ) : (
    <div className="cite7">{content}</div>
  );
}
function Copilot({ detail, app }: { detail: Detail; app: Entry }) {
  const { t, ta } = useLanguage(),
    [question, set] = useState(""),
    [conversation, reply] = useState<
      { q: string; answer: string; refs: Fact[] }[]
    >([]),
    [large, expand] = useState(false),
    ref = useRef<HTMLDialogElement>(null);
  const [asking, working] = useState(false);
  async function ask(q: string) {
    if (asking || !q.trim()) return;
    const prompts = [
      [/risk.*chang|latest submission|இடர் மாற்ற/i, "compare_risk_versions"],
      [/duplicate|similarity|நகல்|ஒற்றுமை/i, "get_document_similarity"],
      [/competing|double sale|இரட்டை/i, "get_transaction_conflicts"],
      [/coverage|முழுமை/i, "get_risk_coverage"],
      [
        /additional documents|missing risk|கூடுதல் ஆவண/i,
        "get_missing_risk_evidence",
      ],
      [/contributed|conflict evidence|முரண்பாடு ஆதார/i, "get_conflict_evidence"],
      [/risk clarification|இடர் விளக்க/i, "prepare_risk_clarification"],
      [/factor|records conflict|காரணி/i, "get_risk_factor_breakdown"],
      [/risk|priority|assessment|இடர்|முன்னுரிமை/i, "get_risk_assessment"],
      [/changed|version|மாற்ற|பதிப்பு/i, "compare_investigation_versions"],
      [/history|transaction|வரலா|பரிமாற்ற/i, "get_transaction_timeline"],
      [/report|preliminary|அறிக்கை/i, "prepare_report_draft"],
      [/missing|தேவை|விடுபட்ட|இல்லாத/i, "get_missing_evidence"],
      [/clarification|கோரிக்கை|விளக்க/i, "prepare_clarification_draft"],
      [
        /pending|require.*review|human review|நிலுவை|மனித ஆய்வு/i,
        "get_pending_review_decisions",
      ],
      [/summary|summarize|சுருக்க/i, "get_case_summary"],
      [
        /compare|patta|sale|extracted|ஒப்பிட|பட்டா|விற்பனை|வாசிப்பு/i,
        "get_extracted_evidence",
      ],
      [/document|ஆவண/i, "get_submitted_documents"],
      [
        /finding|review|discrep|survey|inspection|முரண்|ஆய்வு|அளவை|புல எண்/i,
        "get_investigation_findings",
      ],
    ] as const;
    const tool = prompts.find(([pattern]) => pattern.test(q))?.[1];
    working(true);
    let answer = t(
        "Choose a supported case question above.",
        "மேலே உள்ள கேள்விகளில் ஒன்றைத் தேர்வு செய்யவும்.",
      ),
      refs: Fact[] = [];
    try {
      if (tool) {
        const params = new URLSearchParams({
          aid: app.id,
          tool,
          lang: ta || /in tamil/i.test(q) ? "ta" : "en",
          version: String(detail.current?.version || 0),
          pair: /patta|sale|பட்டா|விற்பனை/i.test(q) ? "1" : "0",
          survey: /survey|inspection|அளவை|புல எண்/i.test(q) ? "1" : "0",
        });
        const response = await fetch(endpoint + "?" + params, {
          cache: "no-store",
        });
        if (!response.ok) throw Error();
        const data = await response.json();
        answer = data.answer;
        refs = data.refs;
        if (data.total > refs.length)
          answer +=
            "\n" +
            t(
              "Showing the first 40 sources. Open Documents for all readings.",
              "முதல் 40 ஆதாரங்கள் காட்டப்பட்டுள்ளன. அனைத்து வாசிப்புகளுக்கும் ஆவணங்களைப் பார்க்கவும்.",
            );
      }
    } catch {
      answer = t(
        "Case unavailable. Check your session and assignment.",
        "விண்ணப்பம் கிடைக்கவில்லை. அனுமதியைச் சரிபார்க்கவும்.",
      );
    }
    reply((old) => [...old, { q, answer, refs }]);
    working(false);
    set("");
    requestAnimationFrame(() =>
      ref.current
        ?.querySelector("article:last-of-type")
        ?.scrollIntoView({ block: "start" }),
    );
  }
  return (
    <>
      <button className="outline7" onClick={() => ref.current?.showModal()}>
        <Sparkles size={17} />
        {t("Ask Nizha AI", "நிழா AI உதவி")}
      </button>
      <dialog className={"pilot7 " + (large ? "wide7" : "")} ref={ref}>
        <div className="spread7">
          <h2>
            {t("Nizha AI — Investigation Copilot", "நிழா AI — ஆய்வு உதவி")}
          </h2>
          <button
            title={t("Expand", "விரிவாக்கு")}
            onClick={() => expand(!large)}
          >
            <Maximize2 />
          </button>
          <button onClick={() => ref.current?.close()}>
            {t("Close", "மூடு")}
          </button>
        </div>
        <p>
          {app.ref} ·{" "}
          {t(
            "Local, read-only · Current case",
            "உள்ளூர் தேடல் · இந்த விண்ணப்பம் மட்டும்",
          )}
        </p>
        <div className="stack7">
          {[
            "Summarize this application|விண்ணப்பச் சுருக்கம்",
            "What are the discrepancies?|முரண்பாடுகள் என்ன?",
            "Prepare a clarification request|விளக்கக் கோரிக்கை",
            "What changed?|மாற்றங்கள் என்ன?",
            "Transaction history|பரிமாற்ற வரலாறு",
          ].map((v) => (
            <button className="outline7" key={v} onClick={() => ask(tr(v, ta))}>
              {tr(v, ta)}
            </button>
          ))}
        </div>
        {conversation.map((msg, i) => (
          <article className="inset7" key={i}>
            <strong>{msg.q}</strong>
            <p style={{ whiteSpace: "pre-line" }}>{msg.answer}</p>
            {msg.refs.map((f, j) => (
              <Citation key={j} f={f} files={detail.files} aid={app.id} />
            ))}
          </article>
        ))}
        {asking && (
          <p role="status">
            {t("Checking case records…", "ஆவணங்களைச் சரிபார்க்கிறது…")}
          </p>
        )}
        <form
          className="bar7"
          onSubmit={(e) => {
            e.preventDefault();
            ask(question);
          }}
        >
          <input
            value={question}
            placeholder={t(
              "Ask about this case",
              "இந்த விண்ணப்பத்தைப் பற்றி கேளுங்கள்",
            )}
            onChange={(e) => set(e.target.value)}
          />
          <button className="primary7" aria-label={t("Ask", "கேள்")}>
            <Send />
          </button>
        </form>
      </dialog>
    </>
  );
}
function Review({
  f,
  app,
  detail,
  act,
  can,
}: {
  f: Finding;
  app: Entry;
  detail: Detail;
  act: Call;
  can: boolean;
}) {
  const { ta, t } = useLanguage(),
    history = detail.history.filter((a) => a.subject === f.id),
    last = history[0]?.decision || "PENDING";
  const [reason, set] = useState("");
  return (
    <div className="review7">
      <section className="card7">
        <Pill v={f.level} />
        <h2>{tr(f.title, ta)}</h2>
        <p>{tr(f.why, ta)}</p>
        <h3>{t("Supporting evidence", "ஆதார ஆவணங்கள்")}</h3>
        <div className="sources7">
          {f.refs.map((r, i) => (
            <Citation key={i} f={r} aid={app.id} files={detail.files} />
          ))}
        </div>
        <p>{tr(f.next, ta)}</p>
        {can &&
          f.request &&
          !f.held &&
          !["DISMISSED", "RESOLVED", "EVIDENCE_REQUESTED"].includes(last) && (
            <form
              className="inset7 stack7"
              onSubmit={(e) => {
                e.preventDefault();
                act("approve", {
                  subject: f.id,
                  ...Object.fromEntries(new FormData(e.currentTarget)),
                });
              }}
            >
              <h3>
                {t("Proposed evidence request", "பரிந்துரைத்த ஆதாரக் கோரிக்கை")} ·{" "}
                {tr(labels[f.request], ta)}
              </h3>
              <label>
                {t("Public reason", "குடிமக்களுக்கான காரணம்")}
                <input name="reason" required defaultValue={tr(f.title, ta)} />
              </label>
              <label>
                {t("Instructions for citizen", "குடிமக்களுக்கான வழிமுறைகள்")}
                <textarea
                  required
                  name="value"
                  maxLength={1200}
                  defaultValue={tr(f.reason || f.next, ta)}
                />
              </label>
              <div className="bar7">
                <select aria-label={t("Priority", "முன்னுரிமை")} name="priority">
                  {["NORMAL", "HIGH", "URGENT"].map((k) => (
                    <option value={k} key={k}>
                      {localize(k, ta)}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  name="deadline"
                  aria-label={t("Optional deadline", "இறுதி நாள் விருப்பம்")}
                />
              </div>
              <button className="primary7">
                {t("Approve and send", "ஒப்புதல் அளித்து அனுப்பு")}
              </button>
            </form>
          )}
      </section>
      <section className="card7 stack7">
        <h3>{t("Reviewer decision", "ஆய்வாளர் முடிவு")}</h3>
        <Pill v={last} />
        {can && (
          <>
            <label>
              {t("Private reason or note", "தனிப்பட்ட காரணம் அல்லது குறிப்பு")}
              <textarea
                required
                value={reason}
                onChange={(e) => set(e.target.value)}
              />
            </label>
            {decisions
              .filter((k) => k !== "EVIDENCE_REQUESTED")
              .map((k) => (
                <button
                  disabled={!reason.trim()}
                  className="outline7"
                  key={k}
                  onClick={() =>
                    act("decision", { subject: f.id, value: k, reason })
                  }
                >
                  {localize(k, ta)}
                </button>
              ))}
            {f.category === "survey" && (
              <button
                disabled={!reason.trim()}
                onClick={() => act("inspect", { subject: f.id, reason })}
              >
                {localize("INSPECTION", ta)}
              </button>
            )}
          </>
        )}
        {history.map((a) => (
          <p key={a.seq}>
            {a.officer} · {localize(a.decision, ta)}
            <small>
              {when(a.at, ta)} · {a.reason}
            </small>
          </p>
        ))}
      </section>
    </div>
  );
}
function Transactions({ run, aid }: { run: Run7; aid: string }) {
  const { t, ta } = useLanguage(),
    [q, set] = useState(""),
    [kind, filter] = useState(""),
    [date, day] = useState("");
  const list = run.memory.transactions.filter(
    (v) =>
      (!kind || v.type === kind) &&
      (!date || v.date.includes(date)) &&
      v.refs.some((f) => f.value.toLowerCase().includes(q.toLowerCase())),
  );
  return (
    <section className="card7">
      <h2>{tr(tabs[4], ta)}</h2>
      <p>
        {t(
          "Recorded transactions only. These records do not establish current title.",
          "பதிவான பரிமாற்றங்கள் மட்டும். இவை தற்போதைய உரிமையை உறுதி செய்யாது.",
        )}
      </p>
      <div className="bar7">
        <input
          type="search"
          placeholder={t("Person or survey", "பெயர் அல்லது புல எண்")}
          onChange={(e) => set(e.target.value)}
        />
        <input
          placeholder={t("Date or year", "தேதி அல்லது ஆண்டு")}
          onChange={(e) => day(e.target.value)}
        />
        <select onChange={(e) => filter(e.target.value)}>
          <option value="">{t("All types", "அனைத்து வகை")}</option>
          {Array.from(new Set(run.memory.transactions.map((x) => x.type))).map(
            (x) => (
              <option key={x}>{x}</option>
            ),
          )}
        </select>
      </div>
      {!list.length && (
        <p>
          {t(
            "No dated transfers or transaction references found.",
            "பரிமாற்றப் பதிவு இல்லை.",
          )}
        </p>
      )}
      {list.map((v, i) => (
        <details open key={i} className="inset7">
          <summary>
            {v.date || "—"} · {labels[v.type] ? tr(labels[v.type], ta) : v.type}{" "}
            · {t("Verify source", "ஆதாரம் சரிபார்")}
          </summary>
          <div className="sources7">
            {v.refs.map((r, j) => (
              <Citation key={j} aid={aid} f={r} files={run.memory.files} />
            ))}
          </div>
        </details>
      ))}
    </section>
  );
}

export default function Case({ app, row, initial, tab, online }: Props) {
  const { ta, t } = useLanguage(),
    router = useRouter(),
    [detail, set] = useState(initial),
    [index, select] = useState(tab >= 0 && tab < 11 ? tab : 0),
    [version, history] = useState(0),
    [busy, lock] = useState(false),
    [error, fail] = useState(false),
    [model, allow] = useState(false),
    [subject, choose] = useState(""),
    [category, filter] = useState(""),
    [doc, focus] = useState(""),
    [draft, edit] = useState<string | null>(null);
  const r = detail.current,
    m = r?.memory,
    aid = app.id,
    active = !!r && live.includes(r.state),
    isLatest = !version || version === detail.versions[0]?.version,
    can =
      !!row.reviewer &&
      isLatest &&
      ["UNDER_REVIEW", "MORE_INFORMATION_REQUIRED"].includes(app.status),
    review =
      can &&
      !active &&
      !!r &&
      !["CANCELLED", "COMPLETED", "PAUSED", "FAILED"].includes(r.state);
  const api = endpoint + "?aid=" + aid;
  useEffect(() => {
    if (busy) return;
    const ctrl = new AbortController();
    let loading = false;
    async function poll() {
      if (document.hidden || loading) return;
      loading = true;
      try {
        const res = await fetch(
          api +
            "&version=" +
            version +
            "&since=" +
            encodeURIComponent(detail.stamp),
          {
            signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(12000)]),
          },
        );
        if (res.status === 204) return;
        if (!res.ok) {
          if (res.status === 401) location.replace("/department/login");
          else if (res.status === 404)
            location.replace("/department/applications");
          return;
        }
        const info: Detail = await res.json();
        if (!ctrl.signal.aborted) {
          set(info);
          if (
            info.info.questions.some(
              (q) =>
                q.at &&
                !initial.info.questions.some((v) => v.id === q.id && v.at),
            )
          )
            router.refresh();
        }
      } catch {
        if (!ctrl.signal.aborted) fail(true);
      } finally {
        loading = false;
      }
    }
    document.addEventListener("visibilitychange", poll);
    window.addEventListener("focus", poll);
    const timer = active
      ? setInterval(poll, 1500)
      : !version &&
          (app.status === "MORE_INFORMATION_REQUIRED" ||
            r?.state === "WAITING_FOR_EVIDENCE")
        ? setInterval(poll, 12000)
        : undefined;
    return () => {
      ctrl.abort();
      clearInterval(timer);
      window.removeEventListener("focus", poll);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [
    busy,
    detail.stamp,
    r?.state,
    app.status,
    active,
    api,
    version,
    initial,
    router,
  ]);
  useEffect(() => {
    if (row.unread)
      fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "read", aid }),
      });
  }, [row.unread, aid]);
  async function load(v = 0) {
    const res = await fetch(api + "&version=" + v);
    if (!res.ok) throw Error();
    set(await res.json());
    history(v);
  }
  const act: Call = async (action, args = {}) => {
    if (busy) return false;
    lock(true);
    fail(false);
    try {
      if (action === "assign") {
        await post({ id: aid, action: "review" });
        location.reload();
        return true;
      }
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, aid, rid: r?.id || "", ...args }),
      });
      if (!res.ok) throw Error();
      await load();
      if (action === "start") {
        select(2);
        edit(null);
        choose("");
        filter("");
      }
      if (action === "approve" || action === "finish" || action === "request")
        router.refresh();
      return true;
    } catch {
      fail(true);
      return false;
    } finally {
      lock(false);
    }
  };
  const selected = detail.files.find((d) => d.id === doc) || detail.files[0],
    facts = m?.files.find((d) => d.id === selected?.id)?.facts || [];
  const findings =
      m?.findings.filter((f) => !category || f.category === category) || [],
    selectedFinding = findings.find((f) => f.id === subject) || findings[0];
  const show = (f: Finding) => {
    choose(f.id);
    filter("");
    select(3);
  };
  const none = (
    <section className="card7 blank7">
      {t(
        "No evidence for this view yet. Check submitted records and investigation progress.",
        "இந்தப் பகுதிக்கு இன்னும் ஆதாரம் இல்லை. பதிவுகளையும் ஆய்வு நிலையையும் சரிபார்க்கவும்.",
      )}
    </section>
  );
  const latestDraft =
    detail.history.find((a) => a.rid === r?.id && a.decision === "EDITED")
      ?.value ||
    m?.draft ||
    "";
  const open = detail.info.questions.filter((q) => !q.at);
  const checks = [
    ["details", "Application details checked|விண்ணப்ப விவரம் சரிபார்த்தது"],
    ["documents", "Documents inspected|ஆவணங்களைப் பார்த்தது"],
    ["ai", "Investigation produced a draft|ஆய்வு வரைவு தயார்"],
    ["findings", "Findings reviewed|முடிவுகள் பரிசீலிக்கப்பட்டன"],
    ["response", "Response received|பதில் கிடைத்தது"],
    ["specialist", "Specialist review completed|நிபுணர் ஆய்வு முடிந்தது"],
    [
      "inspection",
      "Inspection recommendation checked|கள ஆய்வு பரிந்துரை சரிபார்த்தது",
    ],
  ];
  return (
    <>
      <section className="card7 caseHead7">
        <div className="spread7">
          <div>
            <div className="bar7">
              <strong>{app.ref}</strong>
              <Pill v={app.status} />
              <Pill v={row.priority} />
            </div>
            <h1>{service(app.service, ta)}</h1>
            <p>
              {app.profile.name} ·{" "}
              {[
                app.place?.village,
                app.place?.taluk,
                app.place?.district,
                app.place?.survey,
              ]
                .filter(Boolean)
                .join(" · ")}{" "}
              · {when(app.submitted, ta)}
            </p>
            <small>
              {t("Assigned reviewer", "ஆய்வாளர்")} · {row.reviewer || "—"}
            </small>
          </div>
          <div className="bar7">
            {app.status === "SUBMITTED" ? (
              <button
                disabled={busy}
                className="primary7"
                onClick={() => act("assign")}
              >
                {t("Start review", "பரிசீலனையைத் தொடங்கு")}
              </button>
            ) : (
              can &&
              !active &&
              r?.state !== "PAUSED" && (
                <button
                  className="primary7"
                  disabled={busy}
                  onClick={() => act("start", { model: detail.model && model })}
                >
                  <Workflow size={18} />
                  {r
                    ? t("Re-run Investigation", "மீண்டும் ஆய்வு செய்")
                    : t("Run AI Investigation", "AI ஆய்வைத் தொடங்கு")}
                </button>
              )
            )}
            <Copilot key={r?.id || app.id} detail={detail} app={app} />
          </div>
        </div>
        {detail.model && can && !active && (
          <label>
            <input
              type="checkbox"
              checked={model}
              onChange={(e) => allow(e.target.checked)}
            />{" "}
            {t(
              "Use OpenAI for planning and draft highlights with categories, severity, counts and evidence availability only",
              "திட்டம் மற்றும் சுருக்கத்திற்கு வகை, தீவிரம், எண்ணிக்கை மற்றும் ஆதார இருப்பு விவரத்தை மட்டும் OpenAI உடன் பகிர்க",
            )}
          </label>
        )}
        {error && (
          <p role="alert">
            {t(
              "Action unavailable. Check assignment, permissions and latest state.",
              "ஒதுக்கீடு, அனுமதி மற்றும் நிலையைச் சரிபார்க்கவும்.",
            )}
          </p>
        )}
      </section>
      <div className="bar7 tabs7">
        {tabs.map((v, i) => (
          <button key={i} aria-pressed={index === i} onClick={() => select(i)}>
            {tr(v, ta)}
            {i === 3 && m ? " · " + m.findings.length : ""}
          </button>
        ))}
      </div>
      {index === 10 &&
        (r ? (
          <RiskPanel
            key={r.id}
            run={r}
            detail={detail}
            review={review}
            aid={aid}
            act={act}
            open={select}
          />
        ) : (
          none
        ))}
      {index === 0 && (
        <>
          <div className="pair7">
            <section className="card7">
              <h2>
                <FileSearch />
                {t("Application summary", "விண்ணப்பச் சுருக்கம்")}
              </h2>
              <p>
                {app.profile.name} · {app.place?.ref} · {app.place?.role}
              </p>
              <div className="line7">
                <span>
                  {t("Submitted files", "சமர்ப்பித்த ஆவணங்கள்")} ·{" "}
                  {detail.files.length}
                </span>
                <span>
                  {t("Open requests", "நிலுவைக் கோரிக்கைகள்")} · {open.length}
                </span>
              </div>
              <p>
                {Object.values(app.form.answers).filter(Boolean).join(" · ")}
              </p>
              <div className="bar7">
                <Pill v={r?.state || "NOT_STARTED"} />
                {r && tr(agents[r.stage][0], ta)}
              </div>
              {m?.findings.slice(0, 3).map((f) => (
                <button key={f.id} onClick={() => show(f)}>
                  {tr(f.title, ta)}
                  <ChevronRight size={14} />
                </button>
              ))}
            </section>
            <section className="card7">
              <h2>
                <ClipboardCheck />
                {t("Review checklist", "ஆய்வுப் பட்டியல்")}
              </h2>
              {checks.map(([key, title]) => {
                const done =
                  key === "ai"
                    ? !!m?.draft
                    : key === "findings"
                      ? !!m?.findings.length &&
                        m.findings.every((f) =>
                          detail.history.some((a) => a.subject === f.id),
                        )
                      : key === "response"
                        ? detail.info.questions.some((q) => q.at)
                        : detail.history.some(
                            (a) =>
                              a.subject === key &&
                              a.decision === "CHECKED" &&
                              a.rid === r?.id,
                          );
                return (
                  <div className="line7" key={key}>
                    {done ? (
                      <CheckCircle2 size={17} color="#008c83" />
                    ) : (
                      <Clock size={17} />
                    )}
                    <span>{tr(title, ta)}</span>
                    {!done &&
                      can &&
                      r &&
                      !["ai", "findings", "response"].includes(key) && (
                        <button onClick={() => act("check", { subject: key })}>
                          {t("Mark checked", "சரிபார்த்தேன்")}
                        </button>
                      )}
                  </div>
                );
              })}
            </section>
          </div>
          {app.status !== "SUBMITTED" && (
            <div className="land cases">
              <Request app={app} dept places={[]} sent={false} />
            </div>
          )}
        </>
      )}
      {index === 1 &&
        (selected ? (
          <div className="docs7">
            <section className="card7 stack7">
              {detail.files.map((d) => (
                <button
                  key={d.id}
                  aria-pressed={selected.id === d.id}
                  onClick={() => focus(d.id)}
                >
                  <span>
                    {d.name}
                    <small>
                      {tr(labels[d.category] || d.category, ta)} ·{" "}
                      {Math.ceil(d.size / 1024)} KB · {d.grade}
                    </small>
                    <small>
                      {when(d.at, ta)} ·{" "}
                      {d.previous
                        ? t("New version", "புதிய பதிப்பு")
                        : t("Original", "அசல்")}{" "}
                      · {d.state}
                    </small>
                  </span>
                </button>
              ))}
              <a href={studio(aid, selected.id)} target="_blank" rel="noopener">
                {t(
                  "Full viewer · OCR, corrections and comparison",
                  "முழுக் காட்சி · வாசிப்பு, திருத்தம் மற்றும் ஒப்பீடு",
                )}
                <ArrowUpRight />
              </a>
              {can && (
                <form
                  className="stack7"
                  key={selected.id}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const values = Object.fromEntries(
                      new FormData(e.currentTarget),
                    );
                    act("correct", values);
                  }}
                >
                  <label>
                    {t("Versioned review", "திருத்தப் பதிவு")}
                    <select name="subject">
                      <option value={selected.id + ":kind"}>
                        {t("Confirm category code", "வகைக் குறியீட்டை உறுதி செய்")}
                      </option>
                      <option value={selected.id + ":quality"}>
                        {t("Mark unreadable", "படிக்க இயலவில்லை")}
                      </option>
                      {facts.map((f, i) => (
                        <option
                          key={i}
                          value={
                            selected.id +
                            ":" +
                            f.page +
                            ":" +
                            facts.slice(0, i).filter((v) => v.page === f.page)
                              .length
                          }
                        >
                          {f.page} · {f.key} · {f.value}
                        </option>
                      ))}
                    </select>
                  </label>
                  <input
                    name="value"
                    placeholder={t(
                      "Category code or corrected reading",
                      "வகைக் குறியீடு அல்லது திருத்தம்",
                    )}
                    list="kinds7"
                  />
                  <datalist id="kinds7">
                    {Object.keys(labels).map((k) => (
                      <option key={k} value={k} />
                    ))}
                  </datalist>
                  <input
                    name="reason"
                    required
                    placeholder={t("Private reason", "காரணம்")}
                  />
                  <button className="outline7">
                    {t("Record review", "பதிவு செய்")}
                  </button>
                  <small>
                    {t(
                      "Re-run to apply corrections.",
                      "திருத்தங்களைப் பயன்படுத்த மீண்டும் ஆய்வு செய்க.",
                    )}
                  </small>
                </form>
              )}
            </section>
            <section className="card7">
              <iframe
                key={selected.id}
                title={selected.name}
                src={studio(aid, selected.id)}
              />
            </section>
          </div>
        ) : (
          none
        ))}
      {index === 2 &&
        (r && m ? (
          <>
            <section className="card7 stack7">
              <div className="spread7">
                <h2>
                  <Workflow />
                  {tr(tabs[2], ta)}
                </h2>
                <select
                  aria-label={t("Investigation version", "ஆய்வுப் பதிப்பு")}
                  value={version || r.version}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    edit(null);
                    load(n === detail.versions[0].version ? 0 : n).catch(() =>
                      fail(true),
                    );
                  }}
                >
                  {detail.versions.map((v) => (
                    <option key={v.version} value={v.version}>
                      V{v.version} · {when(v.at, ta)}
                    </option>
                  ))}
                </select>
              </div>
              <small>
                {r.id} · {m.goal} · {when(r.created, ta)}
              </small>
              <div className="bar7">
                <Pill v={r.mode} />
                <b>{tr(agents[r.stage][0], ta)}</b>
                <span>
                  {
                    m.tasks.filter((k) =>
                      ["COMPLETED", "REUSED"].includes(k.state),
                    ).length
                  }{" "}
                  / {m.tasks.length} {t("tasks", "பணிகள்")}
                </span>
                <span>
                  {m.tasks.filter((k) => k.state === "QUEUED").length}{" "}
                  {t("queued", "வரிசையில்")}
                </span>
                <span>
                  {m.findings.length} {t("findings", "முடிவுகள்")}
                </span>
                <span>
                  {r.logs.reduce((n, l) => n + l.elapsed, 0)} ms ·{" "}
                  {t("tools", "கருவிகள்")}
                </span>
                {!online && <Pill v="Worker offline|சேவை இயங்கவில்லை" />}
              </div>
              {isLatest && can && (
                <div className="bar7">
                  {active && (
                    <button onClick={() => act("pause")}>
                      <Pause size={16} />
                      {t("Pause", "இடைநிறுத்து")}
                    </button>
                  )}
                  {r.state === "PAUSED" && (
                    <button onClick={() => act("resume")}>
                      <Play />
                      {t("Resume", "தொடர்க")}
                    </button>
                  )}
                  {(active || r.state === "PAUSED") && (
                    <button onClick={() => act("cancel")}>
                      <Square size={15} />
                      {t("Cancel", "ரத்து")}
                    </button>
                  )}
                  {r.state === "FAILED" && (
                    <button onClick={() => act("retry")}>
                      {t("Retry failed task", "மீண்டும் முயற்சி")}
                    </button>
                  )}
                </div>
              )}
              {r.version > 1 && (
                <div className="inset7">
                  <b>
                    {t(
                      "Changes from previous run",
                      "முந்தைய ஆய்விலிருந்து மாற்றங்கள்",
                    )}
                  </b>
                  <p>
                    {m.changes.map((v) => localize(v, ta)).join(" · ") ||
                      t("No changed findings recorded", "மாற்றம் பதிவாகவில்லை")}
                  </p>
                </div>
              )}
            </section>
            <Graph key={r.id} run={r} />
            <Log run={r} />
          </>
        ) : (
          none
        ))}
      {index === 3 &&
        (m?.findings.length ? (
          <div className="find7">
            <aside className="card7 stack7">
              <select
                value={category}
                aria-label={tr(tabs[3], ta)}
                onChange={(e) => {
                  filter(e.target.value);
                  choose("");
                }}
              >
                <option value="">{t("All findings", "அனைத்தும்")}</option>
                {Array.from(new Set(m.findings.map((f) => f.category))).map(
                  (k) => (
                    <option key={k} value={k}>
                      {localize(k, ta)}
                    </option>
                  ),
                )}
              </select>
              {findings.map((f) => (
                <button
                  key={f.id}
                  aria-pressed={selectedFinding?.id === f.id}
                  onClick={() => choose(f.id)}
                >
                  {tr(f.title, ta)}
                </button>
              ))}
            </aside>
            {selectedFinding && (
              <Review
                key={selectedFinding.id}
                f={selectedFinding}
                act={act}
                can={review}
                app={app}
                detail={detail}
              />
            )}
          </div>
        ) : (
          none
        ))}
      {index === 4 && (r ? <Transactions run={r} aid={aid} /> : none)}
      {[5, 6, 7, 8].includes(index) && (
        <Desk
          key={index}
          apps={[app]}
          start={
            index === 5
              ? "Family"
              : index === 6
                ? "Survey"
                : index === 7
                  ? "Inspection"
                  : "Reports"
          }
        />
      )}
      {index === 5 &&
        (m?.family.length ? (
          <section className="card7">
            {m.family.map((p, i) => (
              <div className="line7" key={i}>
                <span>
                  {p.name} · {p.relation}
                </span>
                <Pill v={p.status} />
                {p.refs.map((f, j) => (
                  <Citation key={j} f={f} files={detail.files} aid={aid} />
                ))}
              </div>
            ))}
          </section>
        ) : (
          none
        ))}
      {index === 6 &&
        (m?.survey.length ? (
          <section className="card7 sources7">
            {m.survey.map((f, i) => (
              <Citation key={i} f={f} aid={aid} files={detail.files} />
            ))}
          </section>
        ) : (
          none
        ))}
      {index === 7 && (
        <section className="card7">
          <h2>{tr(tabs[7], ta)}</h2>
          {m?.findings.map((f) => {
            const a = detail.history.find((a) => a.subject === f.id);
            return (
              <button className="line7" key={f.id} onClick={() => show(f)}>
                <span>
                  {tr(f.title, ta)}
                  <small>
                    {f.refs.map((r) => r.quote).join(" · ")} · {tr(f.next, ta)}
                  </small>
                </span>
                <Pill v={f.level} />
                <Pill v={a?.decision || "PENDING"} />
                <small>
                  {a?.officer || row.reviewer} · {when(a?.at || 0, ta)}
                </small>
              </button>
            );
          })}
          <p>
            {detail.ready
              ? t("Ready for officer sign-off", "ஆய்வாளர் ஒப்புதலுக்குத் தயார்")
              : t("Human review required", "மனித ஆய்வு தேவை")}
          </p>
          {detail.missing.length > 0 && (
            <p>
              {t("Check in Overview", "மேலோட்டத்தில் சரிபார்க்கவும்")} ·{" "}
              {checks
                .filter(([k]) => detail.missing.includes(k))
                .map(([, v]) => tr(v, ta))
                .join(", ")}
            </p>
          )}
          {detail.stale && (
            <p>
              {t(
                "Evidence changed. Run the investigation again.",
                "ஆதாரம் மாறியுள்ளது. ஆய்வை மீண்டும் இயக்கவும்.",
              )}
            </p>
          )}
          {detail.ready && can && (
            <button className="primary7" onClick={() => act("finish")}>
              {t("Complete internal review", "அக ஆய்வை முடி")}
            </button>
          )}
        </section>
      )}
      {index === 8 &&
        (m?.draft ? (
          <section className="card7 stack7">
            <h2>
              <ShieldCheck />
              {tr(tabs[8], ta)}
            </h2>
            {m.recommendations.map((v) => (
              <button
                className="line7"
                key={v.id}
                onClick={() => show(m.findings.find((f) => f.id === v.id)!)}
              >
                <span>
                  {tr(v.text, ta)}
                  <small>
                    {tr(v.party, ta)} · {t("Approval required", "ஒப்புதல் தேவை")}
                  </small>
                </span>
                <Pill v={v.priority} />
              </button>
            ))}
            <strong>AI-assisted draft — Human review required</strong>
            <textarea
              className="report7"
              value={draft ?? latestDraft}
              readOnly={!review}
              onChange={(e) => edit(e.target.value)}
            />
            {review && (
              <button
                className="primary7"
                onClick={() =>
                  act("draft", {
                    subject: "draft",
                    value: draft ?? latestDraft,
                  })
                }
              >
                {t("Save private version", "தனிப்பட்ட பதிப்பைச் சேமி")}
              </button>
            )}
            {detail.history
              .filter((a) => a.decision === "EDITED")
              .map((a) => (
                <details key={a.seq}>
                  <summary>
                    {a.officer} · {when(a.at, ta)}
                  </summary>
                  <p>{a.value}</p>
                </details>
              ))}
          </section>
        ) : (
          none
        ))}
      {index === 9 && (
        <>
          <section className="card7">
            {detail.history.map((a) => (
              <div className="line7" key={a.seq}>
                <span>
                  {a.officer} · {when(a.at, ta)}
                  <small>
                    {a.reason} {a.decision !== "EDITED" && a.value}
                  </small>
                </span>
                <Pill v={a.prior} />
                <Pill v={a.decision} />
              </div>
            ))}
            {app.history.map((v, i) => (
              <div className="line7" key={"h" + i}>
                <Pill v={v.event} />
                {when(v.at, ta)}
              </div>
            ))}
          </section>
          {r && <Log run={r} />}
        </>
      )}
    </>
  );
}
