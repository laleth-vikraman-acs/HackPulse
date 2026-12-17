import Analyze from "../Analyze";
import Image from "next/image";
import { useState, useRef } from "react";
import { UploadCloud, FileText, Trash2, Plus } from "lucide-react";
import {
  type Property,
  type Tx,
  ecFields,
  blankTx,
  kinds,
  sources,
  reference,
} from "@/lib/property";
import { metres } from "@/lib/land-area";
import { UnitPicker, fmt } from "./Area";
import { useLand } from "./lang";
import type { Edit } from "./Steps";
type Review = { p: Property; patch?: Edit["patch"] };
export function History({ p, patch }: Review) {
  const { t, l } = useLand(),
    d = p.data;
  const rows = [
    ...d.transactions.map((tx, i) => ({ tx, i, source: l("manual") })),
    ...sources(p).flatMap((s) =>
      (s.transactions || []).map((tx) => ({
        tx,
        i: -1,
        source:
          (p.demo.includes(s) ? l("demo") : l("extracted")) +
          " · " +
          l(s.source) +
          (s.document ? " #" + s.document : ""),
      })),
    ),
  ];
  const date = (tx: Tx) =>
    (tx.registrationDate || tx.year || tx.executionDate || "9999").replace(
      /^(\d{2})[/-](\d{2})[/-](\d{4})$/,
      "$3-$2-$1",
    );
  return (
    <>
      <h3>
        {t(
          "Check your registration records",
          "உங்கள் பதிவு விவரங்களைச் சரிபார்க்கவும்",
        )}
      </h3>
      <p>
        {l("EC")} · {d.village} {reference(d)}
      </p>
      {patch ? (
        <details>
          <summary>
            {t("Add EC search details", "வில்லங்கச் சான்று தேடல் விவரங்கள்")}
          </summary>
          <div className="pair">
            {(["regDistrict", "office", "start", "end"] as const).map((k) => (
              <label key={k}>
                {l(k)}
                <input
                  type={["start", "end"].includes(k) ? "date" : "text"}
                  value={d[k]}
                  onChange={(e) => patch({ [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
        </details>
      ) : (
        <p>
          {[d.regDistrict, d.office, d.start, d.end]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      <div className="timeline">
        {rows
          .sort((a, b) => date(a.tx).localeCompare(date(b.tx)))
          .map(({ tx, i, source }, j) => {
            function update(k: keyof Tx, v: string) {
              patch?.({
                transactions: d.transactions.map((r, n) =>
                  n === i ? { ...r, [k]: v } : r,
                ),
              });
            }
            return (
              <details
                key={i >= 0 ? "edit" + i : "record" + j}
                open={i >= 0 && !!patch}
              >
                <summary>
                  {tx.year || tx.registrationDate || "—"} ·{" "}
                  {l(tx.type) || t("Transaction", "பரிவர்த்தனை")} · {source}
                </summary>
                {i >= 0 && patch ? (
                  <>
                    <div className="pair">
                      {ecFields.map((k) => (
                        <label key={k}>
                          {l(k)}
                          {k === "unit" ? (
                            <UnitPicker
                              value={tx.unit}
                              set={(v) => update(k, v)}
                            />
                          ) : (
                            <input
                              type={k.endsWith("Date") ? "date" : "text"}
                              list={k === "type" ? "tx-types" : undefined}
                              maxLength={k === "description" ? 600 : 120}
                              value={tx[k]}
                              onChange={(e) => update(k, e.target.value)}
                            />
                          )}
                        </label>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        patch({
                          transactions: d.transactions.filter(
                            (_, n) => n !== i,
                          ),
                        })
                      }
                    >
                      <Trash2 size={16} />
                      {l("remove")}
                    </button>
                  </>
                ) : (
                  <dl>
                    {ecFields.map(
                      (k) =>
                        tx[k] && (
                          <div key={k}>
                            <dt>{l(k)}</dt>
                            <dd>{l(tx[k])}</dd>
                          </div>
                        ),
                    )}
                  </dl>
                )}
              </details>
            );
          })}
      </div>
      <datalist id="tx-types">
        {[
          "sale",
          "mortgage",
          "release",
          "cancellation",
          "settlement",
          "partition",
        ].map((k) => (
          <option value={l(k)} key={k} />
        ))}
      </datalist>
      {patch && (
        <button
          type="button"
          className="btn outlineBtn"
          onClick={() =>
            patch({
              transactions: [
                ...d.transactions,
                { ...blankTx(), office: d.office, reference: reference(d) },
              ],
            })
          }
        >
          <Plus size={17} />
          {t("Add transaction", "பரிவர்த்தனையைச் சேர்க்கவும்")}
        </button>
      )}
      {!rows.length && (
        <small>
          {t("No transactions supplied.", "பரிவர்த்தனைகள் வழங்கப்படவில்லை.")}
        </small>
      )}
      <small>
        {t(
          "An empty EC does not establish clear title. A claimant is not a verified owner.",
          "வில்லங்கப் பதிவு இல்லாதது உரிமையை உறுதிப்படுத்தாது. எழுதி வாங்கியவரின் உரிமை சரிபார்க்கப்படவில்லை.",
        )}
      </small>
    </>
  );
}
export function Records({ p, patch }: Review) {
  const { t, l } = useLand(),
    d = p.data,
    records = sources(p);
  const transactions = [
    ...d.transactions,
    ...records.flatMap((r) => r.transactions || []),
  ];
  const values = [
    ...records,
    d,
    ...transactions.map((tx) => ({ area: tx.extent, unit: tx.unit })),
  ].filter((r) => r.area && r.unit);
  let difference = 0;
  try {
    const areas = values.map((v) => metres(v.area!, v.unit!));
    difference =
      (Math.max(...areas) - Math.min(...areas)) / metres("1", "cents");
  } catch {}
  return (
    <>
      {patch && (
        <>
          <h3>{l("manual")}</h3>
          <div className="pair">
            {(["holderName", "classification", "area", "unit"] as const).map(
              (k) => (
                <label key={k}>
                  {l(k)}
                  {k === "unit" ? (
                    <UnitPicker
                      value={d.unit}
                      set={(v) => patch({ unit: v })}
                    />
                  ) : (
                    <input
                      name={k}
                      maxLength={120}
                      value={d[k]}
                      onChange={(e) => patch({ [k]: e.target.value })}
                    />
                  )}
                </label>
              ),
            )}
          </div>
        </>
      )}
      {records.map((r, i) => (
        <article key={i} className="record">
          <strong>
            {l(r.source)} {r.document && "#" + r.document} ·{" "}
            {l(p.demo.includes(r) ? "demo" : "extracted")}{" "}
            {r.page && " · " + l("page") + " " + r.page}
          </strong>
          {r.original && (
            <p>
              {t("As recorded", "அசல் பதிவு")} · {r.original}
            </p>
          )}
          <dl>
            {(
              [
                "reference",
                "patta",
                "holderName",
                "classification",
                "area",
              ] as const
            ).map(
              (k) =>
                r[k] && (
                  <div key={k}>
                    <dt>{l(k)}</dt>
                    <dd>
                      {r[k]} {k === "area" && l(r.unit || "")}
                    </dd>
                  </div>
                ),
            )}
          </dl>
          {r.flag === "deceased" && (
            <p>{t("Holder reported deceased", "நிலதாரர் மறைந்ததாகத் தகவல்")}</p>
          )}
          {r.flag === "overlap" && (
            <p>
              {t(
                "Different buyers reported for overlapping interests. Review pending.",
                "ஒரே பங்குக்குப் பல வாங்கியவர்கள். ஆய்வு தேவை.",
              )}
            </p>
          )}
        </article>
      ))}
      {difference > 1e-8 && (
        <p className="caution">
          {t(
            "These records contain different land extents. Further verification is recommended.",
            "பதிவுகளின் பரப்பளவு வேறுபடுகிறது. கூடுதல் சரிபார்ப்பு தேவை.",
          )}{" "}
          Δ {fmt(difference)} {l("cents")}{" "}
          {transactions.some((tx) => tx.extent) &&
            t(
              "A transaction may cover only part of the land.",
              "பரிவர்த்தனை நிலத்தின் ஒரு பகுதியை மட்டும் குறிக்கலாம்.",
            )}
        </p>
      )}
      {(["holderName", "patta", "classification", "reference"] as const).map(
        (k) =>
          new Set(
            [...records, { ...d, reference: reference(d) }]
              .map((r) => r[k])
              .filter(Boolean),
          ).size > 1 && (
            <p key={k} className="caution">
              {l(k)} ·{" "}
              {t(
                "Unresolved difference. Check the originals.",
                "வேறுபாடு உள்ளது. அசலைச் சரிபார்க்கவும்.",
              )}
            </p>
          ),
      )}
    </>
  );
}
export function Documents({
  p,
  busy,
  change,
  progress,
}: {
  p: Property;
  busy: boolean;
  change?: (file: File | string, kind: string) => void;
  progress: number;
}) {
  const { l, t } = useLand();
  const [kind, set] = useState("EC"),
    dialog = useRef<HTMLDialogElement>(null),
    [view, preview] = useState("");
  function add(file?: File) {
    if (!busy && file) change?.(file, kind);
  }
  const missing = kinds.filter(
    (k) =>
      !p.docs.some((r) => r.kind === k) && !p.demo.some((r) => r.source === k),
  );
  return (
    <>
      <h3>
        <FileText />
        {l("evidence")}
      </h3>
      {change && (
        <>
          <select
            aria-label={t("Record type", "பதிவு வகை")}
            value={kind}
            onChange={(e) => set(e.target.value)}
          >
            {kinds.map((k) => (
              <option key={k} value={k}>
                {l(k)}
              </option>
            ))}
          </select>
          <label
            className="drop"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              add(e.dataTransfer.files[0]);
            }}
          >
            <UploadCloud />
            {t(
              "Drop a file or choose a copy",
              "கோப்பை இழுக்கவும் அல்லது தேர்ந்தெடுக்கவும்",
            )}
            <small>PDF · JPG · PNG · 10 MB</small>
            <input
              disabled={busy}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => {
                add(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          <label className="camera">
            {t("Use camera", "புகைப்படம் எடுக்கவும்")}
            <input
              type="file"
              accept="image/jpeg,image/png"
              capture="environment"
              disabled={busy}
              onChange={(e) => {
                add(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          {progress > 0 && (
            <progress aria-label={l("file")} max="100" value={progress} />
          )}
        </>
      )}
      {p.docs.map((doc, i) => (
        <div key={doc.id}>
          <div className="row">
            <button
              type="button"
              onClick={() => {
                preview(doc.id);
                dialog.current?.showModal();
              }}
            >
              {l(doc.kind)} #{i + 1} · {t("Preview", "முன்னோட்டம்")}
            </button>
            <Analyze scope={"p:" + p.id} doc={doc.id} />
            {change && (
              <button
                type="button"
                disabled={busy}
                onClick={() => change(doc.id, doc.kind)}
              >
                <Trash2 size={16} />
                {l("remove")}
              </button>
            )}
          </div>
          <small>
            {l("file")} · {new Date(doc.created).toLocaleDateString("en-IN")}
          </small>
          {!doc.records.length && (
            <p className="notice">
              {t(
                "Use Analyze document to check OCR readings, or enter the details manually.",
                "ஆவணத்தை ஆய்வு செய்து உரையைச் சரிபார்க்கவும் அல்லது கைமுறையாக உள்ளிடவும்.",
              )}
            </p>
          )}
        </div>
      ))}
      <small>
        {t("Not supplied (optional)", "வழங்கப்படாதவை (விருப்பம்)")} ·{" "}
        {missing.map(l).join(", ") || "—"}
      </small>
      <dialog ref={dialog} className="preview" onClose={() => preview("")}>
        <div className="row">
          <button type="button" onClick={() => dialog.current?.close()}>
            {l("close")}
          </button>
          <a href={"/api/properties/" + view} target="_blank" rel="noreferrer">
            {t("Download original", "அசலைப் பதிவிறக்கவும்")}
          </a>
        </div>
        {view && (
          <>
            <small>{t("First page preview", "முதல் பக்க முன்னோட்டம்")}</small>
            <Image
              width={900}
              height={1100}
              unoptimized
              alt={l("file")}
              src={"/api/properties/" + view + "?preview=1"}
            />
          </>
        )}
      </dialog>
    </>
  );
}
