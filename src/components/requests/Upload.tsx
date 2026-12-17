import Analyze from "../Analyze";
import { useState, useRef } from "react";
import Link from "next/link";
import {
  Camera,
  UploadCloud,
  FileText,
  CheckCircle2,
  LockKeyhole,
  FolderOpen,
  AlertCircle,
} from "lucide-react";
import {
  checklist,
  tr,
  labels,
  reasons,
  type Entry,
  type Doc,
  type Attachment,
} from "@/lib/requests";
import { useLand } from "../land/lang";
import { Viewer, Modal, Info } from "./Viewer";
import { api } from "./Common";
import type { Patch } from "./Questions";
export function Upload({
  app,
  patch,
  add,
  busy,
}: {
  app: Entry;
  patch: Patch;
  add: (d: Doc) => void;
  busy: (b: boolean) => void;
}) {
  const { ta, t } = useLand(),
    { service, form, docs, place, id } = app,
    rows = checklist(service, form, place, docs);
  const [selected, select] = useState(""),
    [view, preview] = useState<Doc>(),
    [dialog, open] = useState(""),
    [query, search] = useState(""),
    [pixel, setPixel] = useState<File>(),
    [duplicate, dup] = useState<Doc>(),
    [failed, fail] = useState(""),
    [progress, set] = useState(-1),
    [reason, why] = useState(""),
    [note, explain] = useState(""),
    [replace, previous] = useState("");
  const file = useRef<HTMLInputElement>(null),
    camera = useRef<HTMLInputElement>(null),
    xhr = useRef<XMLHttpRequest | null>(null),
    retry = useRef<File[]>([]);
  const current = rows.find((x) => x.kind === selected) || rows[0],
    { kind, links, level, reason: hint } = current,
    missing = form.missing[kind],
    privateMode = service === "unified-land-dashboard";
  const available = docs
    .filter(
      (d) =>
        !links.some((l) => l.id === d.id) &&
        [
          d.name,
          d.kind,
          labels[d.kind],
          ...Object.values(d.meta || {}),
          d.pid === place?.id ? place?.survey : "",
        ]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(current.matches.includes(b)) -
        Number(current.matches.includes(a)),
    );
  const attached = (l: Attachment) => docs.find((d) => d.id === l.id)!;
  function edit(l: Attachment, part: Partial<Attachment>) {
    patch({ links: form.links.map((x) => (x === l ? { ...x, ...part } : x)) });
  }
  function detach(l: Attachment) {
    if (
      confirm(
        t(
          "Remove from this draft? The original stays private in your records.",
          "வரைவிலிருந்து நீக்கவா? அசல் தனியாக இருக்கும்.",
        ),
      )
    ) {
      const missing = { ...form.missing };
      if (
        service === "inheritance-name-update" &&
        form.answers[l.kind] === "No" &&
        ["death", "heir"].includes(l.kind) &&
        links.length === 1
      )
        missing[l.kind] = { reason: reasons[6], note: "" };
      patch({
        links: form.links.filter((x) => x !== l),
        missing,
        readable: false,
      });
      preview(undefined);
    }
  }
  function attachFiles(newDocs: Doc[], old = replace) {
    if (form.links.length >= 80 && !old) {
      fail("limit");
      return;
    }
    const missing = { ...form.missing };
    delete missing[kind];
    const keep = form.links.filter((l) => l.kind !== kind || l.id !== old);
    for (const d of newDocs) {
      add(d);
      if (!keep.some((l) => l.id === d.id && l.kind === kind))
        keep.push({
          label: d.meta?.label || d.name,
          year: "",
          date: "",
          survey: place?.survey || "",
          description: "",
          id: d.id,
          kind,
        });
    }
    patch({ links: keep, missing, readable: false });
    dup(undefined);
    previous("");
    open("");
  }
  async function send(files: File[], old = replace, preserve = false) {
    setPixel(undefined);
    if (!files.length || xhr.current) return;
    if (form.links.length + files.length - (old ? 1 : 0) > 80) {
      fail("limit");
      return;
    }
    busy(true);
    fail("");
    dup(undefined);
    const done: Doc[] = [];
    let found: Doc | undefined;
    try {
      for (const [i, f] of files.entries()) {
        retry.current = files.slice(i);
        if (!f.size || f.size > 10485760) throw Error("size");
        const data = new FormData();
        data.set("file", f);
        if (preserve) data.set("preserve", "1");
        data.set("id", id);
        data.set("kind", kind);
        data.set("previous", old);
        set(0);
        const result = await new Promise<{
          duplicate?: boolean;
          pixelMatch?: boolean;
          doc: Doc;
        }>((resolve, reject) => {
          const x = (xhr.current = new XMLHttpRequest());
          x.open("POST", api);
          x.responseType = "json";
          x.upload.onprogress = (e) => {
            if (e.lengthComputable) set(Math.floor((e.loaded / e.total) * 100));
          };
          x.onload = () =>
            x.status === 200
              ? resolve(x.response)
              : reject(Error(x.response?.error || "storage"));
          x.onerror = x.onabort = x.ontimeout = () => reject(Error("network"));
          x.timeout = 90000;
          x.send(data);
        });
        if (result.duplicate) {
          found = result.doc;
          if (result.pixelMatch) setPixel(f);
          retry.current = files.slice(i + 1);
          if (retry.current.length) fail("remaining");
          break;
        }
        done.push(result.doc);
      }
    } catch (e) {
      fail((e as Error).message);
    } finally {
      if (done.length) attachFiles(done, old);
      if (found) dup(found);
      xhr.current = null;
      set(-1);
      busy(false);
    }
  }
  const errors: Record<string, string> = {
    size: "Choose a nonempty file up to 10 MB.|10 MB வரையிலான காலியில்லாத கோப்பு தேவை.",
    file: "Check format, extension, page count and image size. Corrupt files cannot be opened.|வகை, நீட்டிப்பு, பக்க எண்ணிக்கை, பட அளவைச் சரிபார்க்கவும்.",
    password: "Unlock this PDF before uploading.|PDF கடவுச்சொல்லை நீக்கவும்.",
    network:
      "Upload interrupted. Retry to check for a saved copy.|பதிவேற்றம் தடைப்பட்டது. மீண்டும் முயலவும்.",
    limit: "Storage limit reached.|சேமிப்பு வரம்பை எட்டிவிட்டது.",
    remaining:
      "More files are waiting. Retry to continue.|மற்ற கோப்புகளைப் பதிவேற்ற மீண்டும் முயலவும்.",
    expired: "Sign in again to upload.|மீண்டும் உள்நுழையவும்.",
    rate: "Please wait one minute and retry.|ஒரு நிமிடம் காத்திருந்து முயலவும்.",
  };
  function action(l: Attachment) {
    return (
      <>
        <button
          onClick={() => {
            previous(l.id);
            preview(undefined);
            file.current!.multiple = false;
            file.current!.click();
          }}
        >
          {t("Replace", "மாற்று")}
        </button>
        <button onClick={() => detach(l)}>{t("Remove", "நீக்கு")}</button>
      </>
    );
  }
  const read = (input: HTMLInputElement) => {
    const files = Array.from(input.files || []);
    input.value = "";
    void send(files);
  };
  return (
    <>
      <div>
        <h1>
          {privateMode
            ? t("Organize your land records", "நில ஆவணங்களை ஒழுங்குபடுத்துங்கள்")
            : t("Add your supporting documents", "ஆதார ஆவணங்களைச் சேர்க்கவும்")}
        </h1>
        <p>
          {t(
            "Upload the records you have. We'll help you identify what is missing.",
            "உள்ள ஆவணங்களைப் பதிவேற்றுங்கள். விடுபட்டவற்றை அறிய உதவுகிறோம்.",
          )}
        </p>
      </div>
      <div className="ribbon">
        <strong>
          {new Set(form.links.map((l) => l.id)).size}{" "}
          {t("files attached", "இணைப்புகள்")}
        </strong>{" "}
        · {Object.keys(form.missing).length} {t("unavailable", "இல்லை")} ·{" "}
        {rows.filter((r) => !r.links.length && !form.missing[r.kind]).length}{" "}
        {t("categories pending", "மீதமுள்ள வகைகள்")}
      </div>
      <label className="select4">
        {t("Document category", "ஆவண வகை")}
        <select
          value={kind}
          disabled={progress >= 0}
          onChange={(e) => {
            select(e.target.value);
            previous("");
            dup(undefined);
            fail("");
          }}
        >
          {rows.map((r) => (
            <option key={r.kind} value={r.kind}>
              {tr(labels[r.kind], ta)} · {r.links.length}
            </option>
          ))}
        </select>
      </label>
      <fieldset disabled={progress >= 0} className="upload4">
        <aside className="sheet categories4">
          <h3>
            <FolderOpen />
            {t("Document checklist", "ஆவணப் பட்டியல்")}
          </h3>
          {rows.map((row) => {
            const n = row.links.length,
              has = form.missing[row.kind],
              poor = row.links.some((l) =>
                ["low", "fair"].includes(attached(l).quality.grade),
              );
            return (
              <button
                key={row.kind}
                aria-pressed={row.kind === kind}
                onClick={() => {
                  select(row.kind);
                  previous("");
                  dup(undefined);
                  fail("");
                }}
              >
                {n ? (
                  <CheckCircle2 color="#168452" />
                ) : has ? (
                  <AlertCircle />
                ) : (
                  <FileText />
                )}
                <span>
                  {tr(labels[row.kind], ta)}
                  <small>
                    {n
                      ? poor
                        ? t("Check clarity", "தெளிவைச் சரிபார்க்கவும்")
                        : row.links.every((l) => attached(l).origin === id)
                          ? t("Uploaded", "பதிவேற்றம்")
                          : t("Attached", "இணைத்தது")
                      : has
                        ? t("Unavailable", "இல்லை")
                        : row.matches.length
                          ? t("Already available", "ஏற்கெனவே உள்ளது")
                          : tr(row.level, ta)}
                  </small>
                </span>
                <b>{n}</b>
              </button>
            );
          })}
        </aside>
        <div className="sheet">
          <div className="row">
            <h2>{tr(labels[kind], ta)}</h2>
            <span className="pill4">{tr(level, ta)}</span>
          </div>
          <p>
            {tr(hint, ta)}{" "}
            {t(
              "Include the full page with names, dates and reference numbers visible.",
              "பெயர், தேதி, எண் தெரியும்படி முழுப் பக்கத்தையும் சேர்க்கவும்.",
            )}
          </p>
          <div
            className="drop4"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void send(Array.from(e.dataTransfer.files), "");
            }}
          >
            <UploadCloud size={42} />
            <strong>{t("Drop files here", "கோப்புகளை இங்கே இடவும்")}</strong>
            <small>
              PDF · JPG · PNG · WEBP · 10 MB {t("per file", "ஒரு கோப்பிற்கு")}
            </small>
            <input
              hidden
              type="file"
              ref={file}
              multiple
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              onChange={(e) => read(e.target)}
            />
            <input
              hidden
              type="file"
              ref={camera}
              capture="environment"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => read(e.target)}
            />
            <div className="launch">
              <button
                className="btn primary"
                onClick={() => {
                  previous("");
                  file.current!.multiple = true;
                  file.current!.click();
                }}
              >
                {t("Choose PDF or Photo", "PDF அல்லது படம் தேர்வு")}
              </button>
              <button
                className="btn outlineBtn"
                onClick={() => {
                  previous("");
                  camera.current?.click();
                }}
              >
                <Camera size={18} />
                {t("Take photo", "படம் எடு")}
              </button>
            </div>
          </div>
          <button
            className="btn outlineBtn"
            onClick={() => {
              previous("");
              search("");
              open("library");
            }}
          >
            <FolderOpen size={18} />
            {t("Select from existing records", "உள்ள பதிவுகளில் தேர்வு செய்க")} (
            {available.length})
          </button>
          <small>
            <LockKeyhole size={15} />{" "}
            {t(
              "Private until submitted. Quality checks cannot confirm authenticity.",
              "சமர்ப்பிக்கும் வரை தனிப்பட்டது. தரச் சோதனை உண்மைத்தன்மையை உறுதிப்படுத்தாது.",
            )}
          </small>
          {failed && (
            <p role="alert">
              {tr(
                errors[failed] || "Unable to store file.|சேமிக்க முடியவில்லை.",
                ta,
              )}{" "}
              <button onClick={() => send(retry.current)}>
                {t("Retry", "மீண்டும் முயலவும்")}
              </button>
            </p>
          )}
          {duplicate && (
            <div className="caution">
              {t(
                "This document is already available in your records.",
                "இந்த ஆவணம் ஏற்கெனவே உள்ளது.",
              )}
              <Info d={duplicate} />
              {pixel && (
                <button
                  onClick={() => send([pixel, ...retry.current], replace, true)}
                >
                  {t(
                    "Same pixels, different original · Keep both",
                    "ஒரே படம், வேறு கோப்பு · இரண்டையும் சேமி",
                  )}
                </button>
              )}
              <div className="row">
                <button onClick={() => attachFiles([duplicate])}>
                  {t("Use existing document", "உள்ளதைப் பயன்படுத்து")}
                </button>
                <button onClick={() => preview(duplicate)}>
                  {t("View", "பார்க்க")}
                </button>
                <button onClick={() => dup(undefined)}>
                  {t("Cancel", "ரத்து")}
                </button>
              </div>
            </div>
          )}
          {links.map((l) => (
            <article className="record" key={l.id}>
              <Info d={attached(l)} />
              <Analyze scope={id} doc={l.id} />
              <div className="row">
                <button onClick={() => preview(attached(l))}>
                  {t("Preview", "முன்னோட்டம்")}
                </button>
                {action(l)}
              </div>
              {privateMode && (
                <div className="qgrid">
                  {(
                    ["label", "year", "date", "survey", "description"] as const
                  ).map((key, i) => (
                    <label key={key}>
                      {tr(
                        [
                          "Display label|பெயர்",
                          "Registration year|பதிவு ஆண்டு",
                          "Document date|ஆவண தேதி",
                          "Survey reference|புல எண்",
                          "Description|விளக்கம்",
                        ][i],
                        ta,
                      )}
                      <input
                        type={key === "date" ? "date" : "text"}
                        maxLength={[180, 4, 10, 80, 500][i]}
                        value={l[key]}
                        onChange={(e) => edit(l, { [key]: e.target.value })}
                      />
                    </label>
                  ))}
                </div>
              )}
            </article>
          ))}
          {service === "document-assistant" &&
            kind === "any" &&
            !!links.length && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={form.readable}
                  onChange={(e) => patch({ readable: e.target.checked })}
                />
                {t(
                  "I can read at least part of one document",
                  "ஒரு ஆவணத்திலாவது சில பகுதிகள் படிக்க முடிகிறது",
                )}
              </label>
            )}
          {!links.length && !privateMode && (
            <button
              onClick={() => {
                why(missing?.reason || "");
                explain(missing?.note || "");
                open("missing");
              }}
            >
              {missing
                ? t("Edit missing reason", "காரணத்தை மாற்று")
                : t("I don't have this document", "என்னிடம் இந்த ஆவணம் இல்லை")}
            </button>
          )}
          {missing && (
            <p className="caution">
              {tr(missing.reason, ta)} · {missing.note}
            </p>
          )}
          {service === "document-assistant" && (
            <Link href="/citizen/services/resolution-checklist?assisted=1">
              {t(
                "No readable document? Try Resolution Checklist.",
                "படிக்கக்கூடிய ஆவணம் இல்லையா? தீர்வுப் பட்டியல் சேவையைப் பார்க்கவும்.",
              )}
            </Link>
          )}
        </div>
      </fieldset>
      {progress >= 0 && (
        <div className="sheet busy4">
          <progress value={progress} max={100} />
          {progress === 100
            ? t("Checking file…", "சரிபார்க்கிறது…")
            : progress + "%"}
          <button onClick={() => xhr.current?.abort()}>
            {t("Cancel upload", "பதிவேற்றத்தை ரத்து செய்")}
          </button>
        </div>
      )}
      {dialog === "missing" && (
        <Modal close={() => open("")}>
          <h2>
            {t(
              "That's okay. You can still continue.",
              "பரவாயில்லை. நீங்கள் தொடரலாம்.",
            )}
          </h2>
          <p>{tr(hint, ta)}</p>
          <label>
            {t("Why is it unavailable?", "ஏன் கிடைக்கவில்லை?")}
            <select value={reason} onChange={(e) => why(e.target.value)}>
              <option value="">{t("Select", "தேர்வு")}</option>
              {reasons.map((r) => (
                <option key={r} value={r}>
                  {tr(r, ta)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("Optional explanation", "கூடுதல் விளக்கம்")}
            <textarea
              value={note}
              maxLength={600}
              onChange={(e) => explain(e.target.value)}
            />
          </label>
          <div className="row">
            <a
              href="https://eservices.tn.gov.in/"
              target="_blank"
              rel="noreferrer"
            >
              {t("TN land services", "நில சேவைகள்")}
            </a>
            <a
              href="https://tnreginet.gov.in/portal/"
              target="_blank"
              rel="noreferrer"
            >
              {t("Registration portal", "பதிவுத் துறை")}
            </a>
          </div>
          {missing &&
            !(
              service === "inheritance-name-update" &&
              ["death", "heir"].includes(kind) &&
              form.answers[kind] === "No"
            ) && (
              <button
                onClick={() => {
                  const next = { ...form.missing };
                  delete next[kind];
                  patch({ missing: next });
                  open("");
                }}
              >
                {t("Clear reason", "காரணத்தை நீக்கு")}
              </button>
            )}
          <button
            disabled={!reason}
            className="btn primary"
            onClick={() => {
              patch({ missing: { ...form.missing, [kind]: { reason, note } } });
              open("");
            }}
          >
            {t("Save reason", "காரணத்தைச் சேமி")}
          </button>
        </Modal>
      )}
      {dialog === "library" && (
        <Modal close={() => open("")}>
          <h2>{t("Private records", "தனிப்பட்ட பதிவுகள்")}</h2>
          <label>
            {t("Search records", "பதிவுகளைத் தேடு")}
            <input
              type="search"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          {available.map((d) => (
            <div className="record" key={d.id}>
              <strong>
                {d.meta?.label || d.name} · {tr(labels[d.kind] || d.kind, ta)}{" "}
                {d.meta?.year} {d.meta?.survey}
              </strong>
              {d.pid === place?.id && (
                <small>{t("Selected property", "தேர்ந்தெடுத்த சொத்து")}</small>
              )}
              <div className="row">
                <button onClick={() => preview(d)}>
                  {t("Preview", "முன்னோட்டம்")}
                </button>
                <button onClick={() => attachFiles([d])}>
                  {t("Use existing document", "உள்ளதைப் பயன்படுத்து")}
                </button>
              </div>
            </div>
          ))}
          {!available.length && <p>{t("No matching files", "கோப்புகள் இல்லை")}</p>}
        </Modal>
      )}
      {view && (
        <Viewer id={id} d={view} kind={kind} close={() => preview(undefined)}>
          {links
            .filter((l) => l.id === view.id)
            .map((l) => (
              <div key={l.id} className="row">
                {action(l)}
              </div>
            ))}
        </Viewer>
      )}
    </>
  );
}
