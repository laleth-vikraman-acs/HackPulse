"use client";
import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Download,
  Sparkles,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Maximize,
  ChevronLeft,
  ChevronRight,
  Send,
  Volume2,
  ScanLine,
  CheckCircle2,
  FileText,
} from "lucide-react";
import { Switcher, useLanguage } from "./shared";
import {
  types,
  word,
  fieldNames,
  rows,
  ask,
  difference,
  type Citation,
  type Record5,
  type Chat,
  type Reading,
} from "@/lib/intelligence";
import { labels } from "@/lib/requests";
type State = {
  records: Record5[];
  docs: { name: string; id: string; state: string }[];
  messages: Chat[];
  assigned: boolean;
  can: boolean;
  online: boolean;
  external: boolean;
};
const states: Record<string, string> = {
  NEW: "Not processed|ஆய்வு செய்யவில்லை",
  QUEUED: "Queued|வரிசையில்",
  INSPECTING: "Inspecting|சோதனை",
  PREPROCESSING: "Preparing image|படத் தயாரிப்பு",
  RESTORING: "Enhancing|மேம்படுத்தல்",
  EXTRACTING_TEXT: "Reading text|உரை கண்டறிதல்",
  CLASSIFYING: "Classifying|வகைப்படுத்தல்",
  EXTRACTING_FIELDS: "Reading fields|விவரம் பிரித்தல்",
  VALIDATING: "Checking evidence|ஆதாரச் சோதனை",
  GENERATING_SUMMARY: "Preparing summary|சுருக்கம் தயாரிப்பு",
  COMPLETED: "Completed|நிறைவு",
  PARTIALLY_COMPLETED: "Partially readable|பகுதி தெளிவு",
  FAILED: "Failed|தோல்வி",
  CANCELLED: "Cancelled|ரத்து",
  HIGH: "High readability|நல்ல தெளிவு",
  LOW: "Low confidence|குறைந்த தெளிவு",
  MEDIUM: "Needs verification|சரிபார்க்கவும்",
  GOOD: "Good|நன்று",
  FAIR: "Fair|சுமார்",
  POOR: "Poor|மோசம்",
  PARTIALLY_UNREADABLE: "Difficult to read|படிக்க கடினம்",
  UNREADABLE: "Unable to read|படிக்க முடியவில்லை",
  faded: "Low contrast|மங்கலான நகல்",
  blur: "Possible blur|தெளிவின்மை",
  shadow: "Uneven lighting|சீரற்ற வெளிச்சம்",
  dark: "Dark image|இருண்ட படம்",
  noise: "Image noise|பட இரைச்சல்",
  small: "Low resolution|குறைந்த பிரிதிறன்",
  skew: "Tilted lines|சாய்ந்த வரிகள்",
  perspective: "Possible distortion|சிதைவு இருக்கலாம்",
  unreadable: "No readable text|உரை கிடைக்கவில்லை",
  uncertain: "Uncertain words|தெளிவற்ற சொற்கள்",
  conflict: "Conflicting readings|முரண்பட்ட வாசிப்புகள்",
  categoryConflict: "Document headings differ|தலைப்புகள் வேறுபடுகின்றன",
  suggested: "Citizen suggestion|குடிமக்கள் பரிந்துரை",
  accepted: "Officer reviewed|அலுவலர் பரிசீலித்தது",
  note: "Officer note|அலுவலர் குறிப்பு",
  clearer: "Clearer copy requested|தெளிவான நகல் தேவை",
};
const final = [
  "NEW",
  "COMPLETED",
  "PARTIALLY_COMPLETED",
  "FAILED",
  "CANCELLED",
];
function Speech({ text }: { text: string }) {
  const { ta, t } = useLanguage(),
    [voices, set] = useState<SpeechSynthesisVoice[]>([]),
    [voice, choose] = useState(""),
    [speed, rate] = useState(1),
    [on, play] = useState(false);
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const update = () =>
      set(
        speechSynthesis
          .getVoices()
          .filter(
            (v) =>
              v.localService &&
              v.lang.toLowerCase().startsWith(ta ? "ta" : "en"),
          ),
      );
    queueMicrotask(update);
    speechSynthesis.addEventListener("voiceschanged", update);
    return () => {
      speechSynthesis.cancel();
      speechSynthesis.removeEventListener("voiceschanged", update);
    };
  }, [ta]);
  return voices.length ? (
    <div className="flow5">
      <button
        onClick={() => {
          speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(text);
          u.voice = voices.find((v) => v.name === voice) || voices[0];
          u.lang = u.voice.lang;
          u.rate = speed;
          u.onend = () => play(false);
          speechSynthesis.speak(u);
          play(true);
        }}
      >
        <Volume2 size={16} />
        {t("Read aloud", "வாசிக்க")}
      </button>
      <select
        aria-label={t("Voice", "குரல்")}
        value={voice}
        onChange={(e) => choose(e.target.value)}
      >
        {voices.map((v) => (
          <option key={v.voiceURI}>{v.name}</option>
        ))}
      </select>
      <select
        aria-label={t("Speed", "வேகம்")}
        value={speed}
        onChange={(e) => rate(+e.target.value)}
      >
        {[0.75, 1, 1.25, 1.5].map((x) => (
          <option value={x} key={x}>
            {x}×
          </option>
        ))}
      </select>
      {on && (
        <>
          <button onClick={() => speechSynthesis.pause()}>
            {t("Pause", "இடைநிறுத்தம்")}
          </button>
          <button onClick={() => speechSynthesis.resume()}>
            {t("Resume", "தொடர்க")}
          </button>
          <button
            onClick={() => {
              speechSynthesis.cancel();
              play(false);
            }}
          >
            {t("Stop", "நிறுத்து")}
          </button>
        </>
      )}
    </div>
  ) : (
    <small>
      {t(
        "No local English voice available.",
        "இந்தச் சாதனத்தில் உள்ளூர் தமிழ்க் குரல் இல்லை.",
      )}
    </small>
  );
}
export default function Studio({
  scope,
  id,
  dept,
  chat,
  startPage = 1,
  sourceJob,
  reading = -1,
  enhanced = false,
}: {
  scope: string;
  id: string;
  dept: boolean;
  chat: boolean;
  startPage?: number;
  sourceJob?: string;
  reading?: number;
  enhanced?: boolean;
}) {
  const { ta, t } = useLanguage(),
    w = (s: string) => word(s, ta),
    label = (k: string) => w(states[k] || k);
  const [data, set] = useState<State>(),
    [ids, select] = useState([id]),
    [active, focus] = useState(id),
    [page, go] = useState(startPage),
    [mode, show] = useState(enhanced ? 1 : 0),
    [tab, open] = useState(chat ? 4 : 0),
    [zoom, z] = useState(100),
    [turn, r] = useState(0),
    [divider, slide] = useState(50),
    [width, resize] = useState(55),
    [full, expand] = useState(false),
    [large, font] = useState(false),
    [dark, contrast] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [manualCitation, highlight] = useState<Citation>(),
    [query, search] = useState(""),
    [question, type] = useState(""),
    [lang, language] = useState("tam+eng"),
    [task, choose] = useState("opencv"),
    [external, allow] = useState(false),
    [mobile, documentView] = useState(!chat),
    [method, read] = useState(false);
  const abort = useRef<AbortController | null>(null),
    seq = useRef(0);
  const api = "/api/intelligence";
  const doc = data?.records.find((d) => d.id === active),
    p = doc?.pages.find((v) => v.page === page),
    linked =
      doc && active === id && page === startPage && doc.job === sourceJob
        ? p?.fields[reading]
        : undefined,
    cite =
      manualCitation ||
      (linked && (mode === 1) === (linked.method === "enhanced") && mode !== 2
        ? linked
        : undefined),
    working = data?.records.some((d) => !final.includes(d.state));
  async function request(action = "load", args: object = {}, selection = ids) {
    const n = ++seq.current;
    if (action !== "load") wait(true);
    const ctrl = new AbortController();
    abort.current?.abort();
    abort.current = ctrl;
    try {
      const list = ["load", "clear"].includes(action)
        ? selection
        : [active, ...selection.filter((v) => v !== active)];
      const res = await fetch(api, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope,
          ids: list,
          action,
          ta,
          page,
          lang,
          task,
          ...args,
        }),
        signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(65000)]),
      });
      if (!res.ok) throw Error(res.status === 502 ? "provider" : "access");
      const next = await res.json();
      if (n === seq.current) {
        set(next);
        if (action !== "load") fail("");
        if (action === "chat") type("");
      }
    } catch (e) {
      if (!ctrl.signal.aborted && n === seq.current) fail((e as Error).message);
    } finally {
      if (n === seq.current) {
        abort.current = null;
        wait(false);
      }
    }
  }
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    if (busy) return;
    const timer = setTimeout(() => {
      if (!document.hidden) void request();
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);
  useEffect(() => {
    if (busy) return;
    const check = () => {
      if (!abort.current && !document.hidden && (working || !data))
        void request();
    };
    document.addEventListener("visibilitychange", check);
    const timer = working ? setInterval(check, error ? 9000 : 2500) : undefined;
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, working, busy, data, error]);
  const title = t("Nizha AI", "நிழா AI");
  const address =
    scope === "vault"
      ? "/citizen/documents?doc=" + id
      : scope.startsWith("p:")
        ? "/citizen/properties/" + scope.slice(2)
        : "/" + (dept ? "department" : "citizen") + "/applications/" + scope;
  function jump(n: number, source?: Citation) {
    go(n);
    read(false);
    highlight(source);
    show(source?.method === "enhanced" ? 1 : 0);
    if (source) focus(source.doc);
    documentView(true);
    z(100);
    r(0);
    allow(false);
  }
  function tabTo(i: number) {
    open(i);
    documentView(false);
    if (i === 4 && innerWidth < 800) window.scrollTo(0, 0);
  }
  const top = (
    <header className="top5">
      <Link href={address}>
        <ArrowLeft size={17} />
        {t("Back", "திரும்பு")}
      </Link>
      <strong>
        <ScanLine />
        {title}
      </strong>
      <Switcher />
      <button onClick={() => font(!large)}>A+</button>
      <button onClick={() => contrast(!dark)}>
        {t("Contrast", "மாறுபாடு")}
      </button>
    </header>
  );
  const alert = error && (
    <div className="warn5" role="alert">
      {error === "provider"
        ? t(
            "No supported AI response. Try local mode.",
            "AI பதில் இல்லை. உள்ளூர் முறையை முயலவும்.",
          )
        : t(
            "Could not load this record. Check the saved attachment and session.",
            "பதிவைத் திறக்க முடியவில்லை. இணைப்பு மற்றும் அமர்வைச் சரிபார்க்கவும்.",
          )}
      <button
        onClick={() => {
          fail("");
          request();
        }}
      >
        {t("Retry", "மீண்டும் முயலவும்")}
      </button>
    </div>
  );
  if (!data || !doc)
    return (
      <main className="studio">
        {top}
        {alert || <p>{t("Loading document…", "ஆவணம் திறக்கிறது…")}</p>}
      </main>
    );
  const url = api + "?scope=" + scope + "&doc=" + doc.id + "&page=",
    orig = url + page,
    enh = orig + "&enhanced=1&v=" + doc.job;
  const box =
      cite?.box &&
      p &&
      p[cite.method === "enhanced" ? "second" : "original"]?.lines.some(
        (v) =>
          v.text === cite.quote &&
          JSON.stringify(v.box) === JSON.stringify(cite.box),
      )
        ? cite.box
        : cite?.box &&
            p &&
            p[cite.method === "enhanced" ? "second" : "original"]?.words.some(
              (v) =>
                v.text === cite.quote &&
                JSON.stringify(v.box) === JSON.stringify(cite.box),
            )
          ? cite.box
          : null,
    raw = method && p?.second ? p.second : p?.original;
  const kind =
    doc.notes.find(
      (n) =>
        n.status === "accepted" &&
        n.field === "kind" &&
        n.original === p?.kind &&
        n.page === page &&
        n.job === doc.job,
    )?.value ||
    p?.kind ||
    "unknown";
  const summary = ask([doc], "summary", ta);
  const known =
    types[doc.kind] &&
    doc.kind !== "other" &&
    kind !== "unknown" &&
    doc.kind !== kind;
  const questions = [
    "What does this document mean?|இந்த ஆவணத்தில் என்ன உள்ளது?",
    "Whose name is mentioned?|பட்டாவில் யாருடைய பெயர் உள்ளது?",
    "What is the survey number?|நிலத்தின் புல எண் என்ன?",
    "How much land is recorded?|நிலத்தின் பரப்பளவு எவ்வளவு?",
    "Convert area to cents|பரப்பளவை சென்டில் கூறவும்",
    "Compare names and records|ஆவணங்களில் பெயர் வேறுபாடு உள்ளதா?",
    "Which information is unreadable?|எது தெளிவாக இல்லை?",
    "What supporting document should I provide?|அடுத்து என்ன செய்ய வேண்டும்?",
  ];
  const source = (v: Citation, i = 0) => (
    <button
      key={i}
      className="source5"
      title={v.quote}
      onClick={() => jump(v.page, v)}
    >
      <FileText size={14} />
      {v.name} · {t("Page", "பக்கம்")} {v.page}
    </button>
  );
  function annotate(field: string, action = "suggest") {
    const value =
      action === "suggest"
        ? prompt(
            field === "kind"
              ? t("Enter category code", "வகைக் குறியீடு") +
                  " · " +
                  Object.keys(types).join(", ")
              : t("Suggested reading", "பரிந்துரைக்கும் வாசிப்பு"),
          )
        : "";
    if (
      action === "suggest" &&
      (!value || (field === "kind" && !Object.hasOwn(types, value)))
    )
      return;
    const reason = prompt(
      action === "clearer"
        ? t("Reason visible to the citizen", "குடிமக்களுக்குத் தெரியும் காரணம்")
        : action === "note"
          ? t("Private review note", "தனிப்பட்ட ஆய்வுக் குறிப்பு")
          : t("Reason", "காரணம்"),
    );
    if (reason) request(action, { job: doc!.job, value, reason, field });
  }
  function send(q: string) {
    if (!q.trim()) return;
    if (
      external &&
      !confirm(
        t(
          "Send this question, the visible original page image and matching page text of selected documents to OpenAI for this answer?",
          "கேள்வி, காட்டப்படும் அசல் பக்கப் படம், தேர்ந்தெடுத்த ஆவணங்களின் இதே பக்க உரையை இந்தப் பதிலுக்காக OpenAI சேவைக்கு அனுப்பவா?",
        ),
      )
    )
      return;
    void request("chat", { reason: q, external, consent: external });
    allow(false);
  }
  const stage = (src: string, alt: string) => (
    <Image
      unoptimized
      priority
      src={src}
      alt={alt}
      width={1400}
      height={1800}
    />
  );
  const tabs = [
    "AI summary|AI சுருக்கம்",
    "Details|விவரம்",
    "OCR text|OCR உரை",
    "Issues|சிக்கல்கள்",
    "Ask AI|AI கேள்வி",
  ];
  const group = (f: Reading) =>
    ["area", "unit", "measurement", "boundary"].includes(f.key)
      ? 2
      : [
            "holder",
            "seller",
            "buyer",
            "parent",
            "spouse",
            "family",
            "claimant",
            "executant",
            "deceased",
            "relation",
          ].includes(f.key)
        ? 1
        : ["transaction", "description", "interest"].includes(f.key)
          ? 3
          : [
                "date",
                "year",
                "execution",
                "registered",
                "deathDate",
                "number",
                "prior",
              ].includes(f.key)
            ? 4
            : 0;
  return (
    <main
      className={"studio" + (large ? " large5" : "") + (dark ? " dark5" : "")}
    >
      {top}
      {alert}
      <div className="head5">
        <div>
          <small>
            {w(labels[doc.kind] || doc.kind)} ·{" "}
            {t("Local processing", "உள்ளூர் ஆய்வு")}
          </small>
          <h1>{doc.name}</h1>
        </div>
        <span className="tag5">
          {doc.state === "COMPLETED" ? (
            <CheckCircle2 size={16} />
          ) : (
            <ScanLine size={16} />
          )}
          {label(doc.state)} · {doc.pages.length}/{doc.total}
        </span>
        <a href={orig + "&download=1"} download>
          <Download size={17} />
          {t("Original", "அசல்")}
        </a>
        <button className="blue5" onClick={() => tabTo(4)}>
          <Sparkles size={17} />
          {title}
        </button>
      </div>
      {data.docs.length > 1 && (
        <details className="pick5">
          <summary>
            {t("Compare or select documents", "ஆவணங்களைத் தேர்ந்தெடுத்து ஒப்பிடுக")} ·{" "}
            {ids.length}/4
          </summary>
          <div className="flow5">
            {data.docs.map((d) => (
              <label key={d.id}>
                <input
                  type="checkbox"
                  disabled={
                    d.id === id ||
                    busy ||
                    (ids.length >= 4 && !ids.includes(d.id))
                  }
                  checked={ids.includes(d.id)}
                  onChange={(e) => {
                    const next = e.target.checked
                      ? [...ids, d.id]
                      : ids.filter((v) => v !== d.id);
                    select(next);
                    focus(id);
                    jump(1);
                    tabTo(3);
                  }}
                />
                {d.name} · {label(d.state)}
              </label>
            ))}
          </div>
        </details>
      )}
      <div className="mobile5">
        <button onClick={() => documentView(true)}>
          {t("Document", "ஆவணம்")}
        </button>
        {[0, 1, 4].map((i) => (
          <button key={i} onClick={() => tabTo(i)}>
            {w(tabs[i])}
          </button>
        ))}
      </div>
      <div
        className={"desk5 " + (mobile ? "doc5" : "info5")}
        style={{
          gridTemplateColumns: width + "fr 14px " + (100 - width) + "fr",
        }}
      >
        <section className={"viewer5" + (full ? " screen5" : "")}>
          <div className="flow5">
            {["Original|அசல்", "Enhanced|மேம்பட்டது", "Compare|ஒப்பிடு"].map(
              (v, i) => (
                <button
                  key={i}
                  aria-pressed={mode === i}
                  disabled={!!i && !p?.output}
                  onClick={() => {
                    show(i);
                    highlight(undefined);
                  }}
                >
                  {w(v)}
                </button>
              ),
            )}
            {p?.output && (
              <a href={enh + "&download=1"} download>
                <Download size={16} />
                {t("Enhanced", "மேம்பட்டது")}
              </a>
            )}
          </div>
          <div className="tools5">
            <button
              title={t("Previous", "முந்தைய")}
              disabled={page <= 1}
              onClick={() => jump(page - 1)}
            >
              <ChevronLeft />
            </button>
            {page} / {doc.total}
            <button
              title={t("Next", "அடுத்து")}
              disabled={page >= doc.total}
              onClick={() => jump(page + 1)}
            >
              <ChevronRight />
            </button>
            <button
              title={t("Zoom out", "சிறிதாக்கு")}
              onClick={() => z(Math.max(40, zoom - 20))}
            >
              <ZoomOut />
            </button>
            <button
              onClick={() => {
                z(100);
                r(0);
                slide(50);
              }}
            >
              {t("Fit", "பொருத்து")} · {zoom}%
            </button>
            <button
              title={t("Zoom in", "பெரிதாக்கு")}
              onClick={() => z(Math.min(320, zoom + 20))}
            >
              <ZoomIn />
            </button>
            <button title={t("Rotate", "சுழற்று")} onClick={() => r(turn + 90)}>
              <RotateCw />
            </button>
            <button
              title={t("Fullscreen", "முழுத்திரை")}
              onClick={() => expand(!full)}
            >
              <Maximize />
            </button>
          </div>
          {mode === 2 && (
            <div className="flow5">
              <small>{t("Original", "அசல்")}</small>
              {!p?.geometry && (
                <input
                  aria-label={t("Comparison divider", "ஒப்பீட்டு நகர்த்தி")}
                  type="range"
                  value={divider}
                  onChange={(e) => slide(+e.target.value)}
                />
              )}
              <small>{t("Enhanced", "மேம்பட்டது")}</small>
            </div>
          )}
          <div className="canvas5">
            <div
              className={
                "paper5" + (mode === 2 && p?.geometry ? " separate5" : "")
              }
              style={{
                width: zoom + "%",
                transform: "rotate(" + turn + "deg)",
              }}
            >
              {stage(mode === 1 ? enh : orig, doc.name)}
              {mode === 2 &&
                p?.output &&
                (p.geometry ? (
                  stage(enh, "Enhanced")
                ) : (
                  <>
                    <div
                      className="over5"
                      style={{ clipPath: "inset(0 0 0 " + divider + "%)" }}
                    >
                      {stage(enh, "Enhanced")}
                    </div>
                    <i style={{ left: divider + "%" }} />
                  </>
                ))}
              {box && (
                <mark
                  style={{
                    left: 100 * box[0] + "%",
                    top: 100 * box[1] + "%",
                    width: 100 * (box[2] - box[0]) + "%",
                    height: 100 * (box[3] - box[1]) + "%",
                  }}
                />
              )}
            </div>
          </div>
          {cite && <blockquote>{cite.quote}</blockquote>}
          <div className="flow5">
            {[page - 1, page, page + 1]
              .filter((n) => n > 0 && n <= doc.total)
              .map((n) => (
                <button
                  aria-pressed={page === n}
                  key={n}
                  onClick={() => jump(n)}
                >
                  <Image
                    unoptimized
                    src={n === page ? url + n : url + n + "&thumb"}
                    loading="lazy"
                    width={35}
                    height={42}
                    alt=""
                  />
                  {n}
                </button>
              ))}
          </div>
          {p && (
            <small>
              {label(p.quality.grade)} · {p.ms} ms · {p.device.toUpperCase()} ·{" "}
              {p.methods.length &&
              !p.methods.some((m) => m.startsWith("DocRes"))
                ? "OpenCV "
                : ""}
              {p.methods.join(" / ") || p.original.engine}
            </small>
          )}
          {p?.output && (
            <small>
              {t(
                "Enhanced copies improve readability. Refer to the original for verification.",
                "மேம்பட்ட நகல் வாசிப்புக்காக மட்டுமே. அசலுடன் சரிபார்க்கவும்.",
              )}
            </small>
          )}
        </section>
        <input
          className="resize5"
          onPointerMove={(e) => {
            if (e.buttons === 1) {
              const b = e.currentTarget.parentElement!.getBoundingClientRect();
              resize(
                Math.min(
                  65,
                  Math.max(38, (100 * (e.clientX - b.left)) / b.width),
                ),
              );
            }
          }}
          aria-label={t("Resize panels", "பகுதி அளவு")}
          type="range"
          min={38}
          max={65}
          value={width}
          onChange={(e) => resize(+e.target.value)}
        />
        <section className={"panel5" + (tab === 4 ? " chatPanel5" : "")}>
          {tab === 4 && (
            <button className="closechat5" onClick={() => tabTo(0)}>
              {t("Close assistant", "உதவியாளரை மூடு")}
            </button>
          )}
          <div className="tabs5">
            {tabs.map((v, i) => (
              <button key={i} aria-pressed={tab === i} onClick={() => tabTo(i)}>
                {w(v)}
              </button>
            ))}
          </div>
          <div className="body5" key={tab}>
            {!data.online && (
              <div className="warn5">
                {t(
                  "Worker offline. Saved results remain available.",
                  "ஆய்வுச் சேவை இயங்கவில்லை. சேமித்த முடிவுகளைக் காணலாம்.",
                )}
              </div>
            )}
            {!final.includes(doc.state) && (
              <p role="status">
                {label(doc.state)} · {doc.log[0]?.page}
              </p>
            )}
            {data.can && (
              <details open={!p && !working}>
                <summary>{t("Processing options", "ஆய்வு விருப்பங்கள்")}</summary>
                <div className="flow5">
                  <select
                    aria-label="OCR"
                    value={lang}
                    onChange={(e) => language(e.target.value)}
                  >
                    {["tam+eng", "tam", "eng"].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                  <select
                    aria-label={t("Method", "முறை")}
                    value={task}
                    onChange={(e) => choose(e.target.value)}
                  >
                    {[
                      "auto",
                      "opencv",
                      "appearance",
                      "deshadowing",
                      "deblurring",
                      "binarization",
                      "dewarping",
                      "end2end",
                    ].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                  {final.includes(doc.state) ? (
                    <>
                      <button
                        disabled={busy}
                        onClick={() => request("retry", { page: 0 })}
                      >
                        {t("Analyze all pages", "எல்லா பக்கங்களையும் ஆய்வு செய்")}
                      </button>
                      {doc.job && (
                        <button onClick={() => request("retry")}>
                          {t("Retry page", "பக்கம் மீண்டும்")}
                        </button>
                      )}
                    </>
                  ) : (
                    <button onClick={() => request("cancel")}>
                      {t("Cancel", "ரத்து")}
                    </button>
                  )}
                </div>
                <small>
                  {t(
                    "DocRes requires configured weights. OpenCV is the fallback.",
                    "DocRes மாதிரி இல்லையெனில் OpenCV பயன்படுத்தப்படும்.",
                  )}
                </small>
                {doc.log.map((v, i) => (
                  <small key={i}>
                    {v.page} · {label(v.state)}
                  </small>
                ))}
              </details>
            )}
            {!p && (
              <p>
                {t(
                  "No reading for this page yet. You can still review the original.",
                  "இந்தப் பக்கத்திற்கான முடிவு இல்லை. அசலைப் பார்க்கலாம்.",
                )}
              </p>
            )}
            {p && tab === 0 && (
              <>
                <h2>
                  <Sparkles />
                  {w(types[kind] || kind)}
                </h2>
                {known && (
                  <div className="warn5">
                    {t(
                      "Selected category differs. Confirm the heading against the original.",
                      "ஆவண வகை மாறுபடுகிறது. அசல் தலைப்பைச் சரிபார்க்கவும்.",
                    )}
                  </div>
                )}
                {!dept && (
                  <button onClick={() => annotate("kind")}>
                    {t(
                      "Confirm or correct category",
                      "வகையை உறுதிசெய் அல்லது திருத்து",
                    )}
                  </button>
                )}
                <p>
                  {t(
                    "Local summary from available text. This does not establish title or authenticity.",
                    "ஆவண உரையிலிருந்து உள்ளூர் சுருக்கம். உரிமை அல்லது உண்மைத்தன்மைக்குச் சான்றல்ல.",
                  )}
                </p>
                <div className="bubble5">{summary.answer}</div>
                <small>
                  {t("Not found on this page", "இந்தப் பக்கத்தில் கிடைக்கவில்லை")} ·{" "}
                  {["survey", "area", "holder", "date"]
                    .filter((k) => !p.fields.some((v) => v.key === k))
                    .map((k) => w(fieldNames[k]))
                    .join(", ") || "—"}
                </small>
                <Speech text={summary.answer} />
                <h3>{t("Evidence", "ஆதாரம்")}</h3>
                <div className="flow5">{summary.refs.map(source)}</div>
                <p>
                  {t(
                    "Survey numbers identify parcels. Extent means recorded land area.",
                    "புல எண் நிலப் பகுதியைக் குறிக்கிறது. பரப்பளவு என்பது பதிவான நில அளவு.",
                  )}
                </p>
                <button onClick={() => tabTo(3)}>
                  {t("Review issues", "சிக்கல்களைப் பார்க்க")} ·{" "}
                  {p.quality.issues.length}
                </button>
              </>
            )}

            {tab === 1 &&
              [
                "Property details|சொத்து விவரம்",
                "Recorded persons|பதிவான நபர்கள்",
                "Measurements|அளவுகள்",
                "Transactions|பரிவர்த்தனை",
                "Dates and references|தேதிகள் மற்றும் எண்கள்",
              ].map((heading, i) => {
                const items = rows(doc).filter(
                  (f) => group(f) === i && f.page === page,
                );
                return items.length ? (
                  <section key={i}>
                    <h3>{w(heading)}</h3>
                    {items.map((f) => (
                      <article key={f.i}>
                        <small>
                          {w(fieldNames[f.key])} · {label(f.confidence)}
                        </small>
                        <strong>{f.display}</strong>
                        {f.reviewed && (
                          <small>
                            {t("Reviewed · Original", "பரிசீலித்தது · அசல்")}{" "}
                            {f.value}
                          </small>
                        )}
                        {f.alternatives.length > 0 && (
                          <div className="warn5">
                            {f.alternatives.join(" / ")}
                          </div>
                        )}
                        <div className="flow5">
                          {source(f.ref)}
                          {!dept && (
                            <button onClick={() => annotate(String(f.i))}>
                              {t("Suggest correction", "திருத்தம் பரிந்துரை")}
                            </button>
                          )}
                        </div>
                      </article>
                    ))}
                  </section>
                ) : null;
              })}
            {tab === 1 && !p?.fields.length && (
              <p>
                {t(
                  "No labeled fields found. Check OCR text.",
                  "புலங்கள் கிடைக்கவில்லை. OCR உரையைப் பார்க்கவும்.",
                )}
              </p>
            )}
            {tab === 2 && raw && (
              <>
                <div className="flow5">
                  <strong>
                    {raw.engine} · {raw.language}
                  </strong>
                  {p?.second && (
                    <button onClick={() => read(!method)}>
                      {method
                        ? t("Original text", "அசல் உரை")
                        : t("Enhanced text", "மேம்பட்ட உரை")}
                    </button>
                  )}
                  <button
                    onClick={() => navigator.clipboard.writeText(raw.raw)}
                  >
                    {t("Copy", "நகல்")}
                  </button>
                  <a
                    href={
                      "data:text/plain;charset=utf-8," +
                      encodeURIComponent(raw.raw)
                    }
                    download={"page-" + page + ".txt"}
                  >
                    {t("Download text", "உரை பதிவிறக்கம்")}
                  </a>
                </div>
                <input
                  type="search"
                  placeholder={t("Search this page", "இந்தப் பக்கத்தில் தேடு")}
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <pre>
                  {raw.raw
                    .split("\n")
                    .filter((s) =>
                      s.toLowerCase().includes(query.toLowerCase()),
                    )
                    .join("\n")}
                </pre>
                <small>
                  {t(
                    "Check uncertain words against the source.",
                    "சந்தேகமான சொற்களை அசலில் பார்க்கவும்.",
                  )}
                </small>
                <div className="flow5">
                  {raw.words
                    .filter((v) => (v.score ?? 100) < 45)
                    .slice(0, 20)
                    .map((v, i) => (
                      <button
                        key={i}
                        onClick={() =>
                          jump(page, {
                            doc: doc.id,
                            page,
                            name: doc.name,
                            method:
                              method && p?.second ? "enhanced" : "original",
                            quote: v.text,
                            box: v.box,
                          })
                        }
                      >
                        {v.text}
                      </button>
                    ))}
                </div>
              </>
            )}
            {tab === 3 && (
              <>
                <h2>{w(tabs[3])}</h2>
                {known && (
                  <div className="warn5">
                    {w(labels[doc.kind])} ≠ {w(types[kind])}
                  </div>
                )}
                {p && (
                  <>
                    <p>
                      {p.quality.issues.map(label).join(" · ") ||
                        t("No quality warning detected", "தர எச்சரிக்கை இல்லை")}
                    </p>
                    <small>
                      {t(
                        "Brightness / contrast / edge variance / light range",
                        "ஒளி / மாறுபாடு / விளிம்பு / ஒளி வீச்சு",
                      )}{" "}
                      ·{" "}
                      {[
                        p.quality.brightness,
                        p.quality.contrast,
                        p.quality.sharpness,
                        p.quality.illumination,
                      ].join(" / ")}
                    </small>
                    <p>
                      {t("Not found on this page", "இந்தப் பக்கத்தில் கிடைக்கவில்லை")}{" "}
                      ·{" "}
                      {["survey", "holder", "area", "date"]
                        .filter((k) => !p.fields.some((f) => f.key === k))
                        .map((k) => w(fieldNames[k]))
                        .join(", ") || "—"}
                    </p>
                  </>
                )}
                {data.records.length > 1 && (
                  <>
                    <p>
                      {t(
                        "Check that the parcel, subdivision, date and share are the same. Different spellings alone do not identify different people.",
                        "புலம், உட்பிரிவு, தேதி, பங்கு ஒன்றா எனப் பார்க்கவும். எழுத்து வேறுபாடு மட்டும் நபரைத் தீர்மானிக்காது.",
                      )}
                    </p>
                    <div className="matrix5">
                      <table>
                        <thead>
                          <tr>
                            <th>{t("Field", "விவரம்")}</th>
                            {data.records.map((d) => (
                              <th key={d.id}>{d.name}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {Array.from(
                            new Set(
                              data.records.flatMap((d) =>
                                rows(d).map((f) => f.key),
                              ),
                            ),
                          ).map((k) => (
                            <tr key={k}>
                              <th>{w(fieldNames[k])}</th>
                              {data.records.map((d) => (
                                <td key={d.id}>
                                  {rows(d)
                                    .filter((f) => f.key === k)
                                    .map((f, i) => (
                                      <button
                                        key={i}
                                        onClick={() => jump(f.page, f.ref)}
                                      >
                                        {f.display} · {f.page}
                                      </button>
                                    ))}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {data.records.slice(1).map((d) => {
                      const n = difference(data.records[0], d);
                      return (
                        <p key={d.id}>
                          {d.name} ·{" "}
                          {n === null
                            ? t(
                                "Comparable extent not established",
                                "ஒப்பிடப் போதிய தகவல் இல்லை",
                              )
                            : t("Area difference in cents", "சென்ட் வேறுபாடு") +
                              " " +
                              n}
                        </p>
                      );
                    })}
                  </>
                )}
              </>
            )}
            {tab === 4 && (
              <>
                <h2>
                  <Sparkles />
                  {title}
                </h2>
                <small>
                  {t(
                    "Local evidence lookup · Answers need verification",
                    "உள்ளூர் ஆதாரத் தேடல் · பதிலைச் சரிபார்க்கவும்",
                  )}
                </small>
                {data.messages.map((m, i) => (
                  <article key={i}>
                    <strong>{m.question}</strong>
                    <div className="bubble5">{m.answer}</div>
                    <small>
                      {m.mode === "local" ? t("Local", "உள்ளூர்") : m.mode}
                    </small>
                    <div className="flow5">{m.refs.map(source)}</div>
                    <div className="flow5">
                      <button
                        onClick={() => navigator.clipboard.writeText(m.answer)}
                      >
                        {t("Copy", "நகல்")}
                      </button>
                      <button onClick={() => send(m.question)}>
                        {t("Retry", "மீண்டும்")}
                      </button>
                    </div>
                    <Speech text={m.answer} />
                  </article>
                ))}
                {data.external && (
                  <label>
                    <input
                      type="checkbox"
                      checked={external}
                      onChange={(e) => allow(e.target.checked)}
                    />
                    {t(
                      "Use OpenAI for the next question, current original page image and same-page text of selected documents",
                      "அடுத்த கேள்வி, அசல் பக்கப் படம், தேர்ந்தெடுத்த ஆவணங்களின் இதே பக்க உரையை OpenAI சேவைக்கு அனுப்புக",
                    )}
                  </label>
                )}
                <form
                  className="ask5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    send(question);
                  }}
                >
                  <input
                    value={question}
                    maxLength={650}
                    onChange={(e) => type(e.target.value)}
                    placeholder={t(
                      "Ask about selected records",
                      "ஆவணத்தைப் பற்றிக் கேட்கவும்",
                    )}
                  />
                  {busy ? (
                    <button
                      type="button"
                      onClick={() => abort.current?.abort()}
                    >
                      {t("Stop", "நிறுத்து")}
                    </button>
                  ) : (
                    <button className="blue5" aria-label={t("Send", "அனுப்பு")}>
                      <Send size={20} />
                    </button>
                  )}
                </form>
                {data.messages.length > 0 && (
                  <button onClick={() => request("clear")}>
                    {t("Clear conversation", "உரையாடலை நீக்கு")}
                  </button>
                )}
                {questions.map((q) => (
                  <button disabled={busy} key={q} onClick={() => send(w(q))}>
                    {w(q)}
                  </button>
                ))}
              </>
            )}
            {(tab === 1 || tab === 3 || doc.notes.length > 0) && (
              <>
                <h3>{t("Human review", "மனித பரிசீலனை")}</h3>
                {doc.notes.map((n) => (
                  <article key={n.id}>
                    <small>
                      {label(n.status)} · {n.page}
                    </small>
                    <strong>
                      {n.original} {n.value && " → " + n.value}
                    </strong>
                    {n.reason}
                    {data.assigned &&
                      n.status === "suggested" &&
                      n.job === doc.job && (
                        <button
                          onClick={() =>
                            request("accept", {
                              job: doc.job,
                              page: n.page,
                              value: n.id,
                            })
                          }
                        >
                          {t("Accept reading", "வாசிப்பை ஏற்க")}
                        </button>
                      )}
                  </article>
                ))}
                {data.assigned && p && (
                  <div className="flow5">
                    <button onClick={() => annotate("", "note")}>
                      {t("Private review note", "தனிக் குறிப்பு சேர்க்க")}
                    </button>
                    <button onClick={() => annotate("", "clearer")}>
                      {t("Request clearer copy", "தெளிவான நகல் கோருக")}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
