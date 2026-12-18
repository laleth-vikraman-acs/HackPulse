"use client";
import { useEffect, useState } from "react";
import { imported, project9, overlap9 } from "@/lib/geo9";
import { factors } from "@/lib/land-area";
import type { View, Boundary, Ring, Point } from "@/lib/types9";
import { useLanguage } from "../shared";
import type { Save } from "./Desk";
import Map9 from "./Map";
import Planner from "./Planner";
import Field from "./Field";
import { api } from "./client";
export function measures(shape: Ring | null) {
  try {
    return shape ? project9(shape) : undefined;
  } catch {
    return undefined;
  }
}
export function Comparison({ v, total }: { v: View; total?: number }) {
  const { t } = useLanguage();
  return (
    <section>
      <h3>{t("Measurement comparison", "அளவு ஒப்பீடு")}</h3>
      {[
        ...v.measurements,
        ...(v.visit?.measured
          ? [
              {
                source: v.visit.method,
                value: v.visit.measured + " m²",
                m2: v.visit.measured,
              },
            ]
          : []),
      ].map((m, i) => (
        <p key={i}>
          {m.source} · {m.value}{" "}
          {m.m2 && total ? (
            <b
              style={{
                color: Math.abs(total - m.m2) > 0.01 ? "#ac4819" : "#147266",
              }}
            >
              Δ {Math.abs(total - m.m2).toFixed(2)} m² (
              {((100 * (total - m.m2)) / m.m2).toFixed(2)}%)
            </b>
          ) : null}
        </p>
      ))}
      {total && (
        <div className="note9">
          {(
            ["acres", "cents", "hectares", "m2", "ft2", "grounds"] as const
          ).map((k) => (
            <span key={k}>
              {+(total / factors[k]).toFixed(5)} {k} ·{" "}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
export default function Survey({
  v,
  tab,
  save,
}: {
  v: View;
  tab: string;
  save: Save;
}) {
  const { t } = useLanguage(),
    saved = v.events.find((r) => r.kind === "boundary")?.data.boundary;
  const [offset, move] = useState([0, 0, 1]);
  const [stack, update] = useState<Boundary[]>([
      saved || { shape: null, source: "CITIZEN_DRAWN", notes: "" },
    ]),
    [idx, go] = useState(0),
    [note, notes] = useState(saved?.notes || ""),
    [error, fail] = useState(""),
    [doc, open] = useState(""),
    [img, image] = useState(""),
    [alpha, opacity] = useState(0.45),
    [gps, track] = useState<Point[]>([]),
    [others, add] = useState<Ring[]>([]);
  const b = stack[idx],
    m = measures(b.shape),
    can =
      ["owner", "reviewer"].includes(v.role) &&
      !["REPORT_READY", "CLOSED"].includes(v.status);
  function change(
    shape: Ring | null,
    source = "CITIZEN_DRAWN",
    accuracy?: number,
  ) {
    const next = [
      ...stack.slice(0, idx + 1),
      { shape, source, accuracy, notes: note },
    ].slice(-35);
    update(next);
    go(next.length - 1);
    fail("");
  }
  useEffect(
    () => () => {
      if (img) URL.revokeObjectURL(img);
    },
    [img],
  );
  if (tab === "Partition")
    return <Planner v={v} save={save} shape={saved?.shape || null} />;
  if (tab === "Inspection")
    return <Field v={v} save={save} shape={saved?.shape || null} />;
  return (
    <>
      <div className="note9">
        {b.source} ·{" "}
        {t(
          "Unverified unless checked against the original survey. Street map is for orientation only.",
          "மூல நில அளவைப் பதிவுடன் சரிபார்க்கவும். தெரு வரைபடம் வழிகாட்ட மட்டுமே.",
        )}{" "}
        · v{v.geometry}
      </div>
      <div className="split9">
        <div>
          <Map9
            shape={b.shape}
            others={others}
            change={can ? (r) => change(r) : undefined}
            overlay={img ? { url: img, alpha, offset } : undefined}
            locate={
              can
                ? (p, a) => {
                    const pts = [...gps, p];
                    track(pts);
                    if (pts.length >= 3)
                      change([...pts, pts[0]], "GPS_OBSERVATION", a);
                  }
                : undefined
            }
          />
          {can && (
            <>
              <div className="bar9">
                <button disabled={!idx} onClick={() => go(idx - 1)}>
                  ↶ Undo
                </button>
                <button
                  disabled={idx === stack.length - 1}
                  onClick={() => go(idx + 1)}
                >
                  ↷ Redo
                </button>
                <button onClick={() => track([])}>GPS × {gps.length}</button>
                <button
                  onClick={async () => {
                    try {
                      const r = await fetch(
                        api + "?aid=" + v.aid + "&official=1",
                      );
                      if (!r.ok) throw Error();
                      change(imported(await r.json()), "OFFICIAL_SOURCE");
                    } catch {
                      fail(
                        t(
                          "No authorized matching parcel. Draw or import a boundary.",
                          "அங்கீகரிக்கப்பட்ட எல்லை கிடைக்கவில்லை.",
                        ),
                      );
                    }
                  }}
                >
                  {t("Check survey provider", "நில அளவைத் தேடு")}
                </button>
              </div>
              <label>
                {t(
                  "Authorized GeoJSON or KML · one polygon per file",
                  "அனுமதிக்கப்பட்ட GeoJSON அல்லது KML",
                )}
                <input
                  type="file"
                  accept=".geojson,.json,.kml"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      if (f.size > 500000) throw Error();
                      const raw = await f.text(),
                        r = imported(
                          f.name.endsWith(".kml")
                            ? (await import("@tmcw/togeojson")).kml(
                                new DOMParser().parseFromString(
                                  raw,
                                  "application/xml",
                                ),
                              )
                            : JSON.parse(raw),
                        );
                      if (b.shape && m) add([...others, b.shape].slice(-12));
                      change(r, "IMPORTED_GEOMETRY");
                    } catch {
                      fail(
                        "Invalid polygon · check vertices, holes or coordinate order",
                      );
                    }
                  }}
                />
              </label>
              {others.length > 0 && (
                <button onClick={() => add([])}>Clear comparison layers</button>
              )}
              <textarea
                placeholder={t("Boundary notes and source", "எல்லைக் குறிப்புகள்")}
                value={note}
                onChange={(e) => notes(e.target.value)}
              />
              <button
                className="main9"
                disabled={!!b.shape && !m}
                onClick={() =>
                  save({ action: "boundary", boundary: { ...b, notes: note } })
                }
              >
                {t("Save boundary version", "எல்லையைச் சேமி")}
              </button>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          {b.shape && !m && (
            <p role="alert">Invalid geometry · edit vertices</p>
          )}
          {m && (
            <>
              <p>
                {m.total.toFixed(2)} m² · {m.perimeter.toFixed(2)} m{" "}
                {t("perimeter", "சுற்றளவு")}
              </p>
              {others.some((o) => overlap9(o, b.shape!)) && (
                <p role="alert">Draft layers intersect · review only</p>
              )}
              <details>
                <summary>{t("Vertices", "முனைகள்")}</summary>
                {b.shape?.map(([x, y], i) => (
                  <p key={i}>
                    {i + 1} · {y.toFixed(7)}, {x.toFixed(7)}
                  </p>
                ))}
              </details>
            </>
          )}
        </div>
        <aside>
          <details open>
            <summary>{t("FMB and evidence", "நில அளவைப் படம்")}</summary>
            <select value={doc} onChange={(e) => open(e.target.value)}>
              <option value="">
                {t("Choose a document", "ஆவணத்தைத் தேர்வு செய்")}
              </option>
              {v.docs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            {doc && (
              <iframe
                title="Survey evidence"
                src={
                  v.role === "field"
                    ? api + "?aid=" + v.aid + "&original=" + doc
                    : "/intelligence?scope=" + v.aid + "&doc=" + doc
                }
              />
            )}
            <label>
              {t(
                "Local image overlay · stretched to bounds, not georeferenced",
                "பட மேலடுக்கு · துல்லிய இடநிர்ணயம் இல்லை",
              )}
              <input
                type="file"
                accept="image/jpeg,image/png"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  image(f ? URL.createObjectURL(f) : "");
                }}
              />
            </label>
            {img &&
              [
                "East / மேற்கு–கிழக்கு",
                "North / தெற்கு–வடக்கு",
                "Scale / அளவு",
              ].map((label, i) => (
                <label key={i}>
                  {label}
                  <input
                    type="range"
                    min={i === 2 ? 0.1 : -1}
                    max={i === 2 ? 3 : 1}
                    step={0.01}
                    value={offset[i]}
                    onChange={(e) =>
                      move(
                        offset.map((v, j) => (i === j ? +e.target.value : v)),
                      )
                    }
                  />
                </label>
              ))}
            {img && (
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={alpha}
                onChange={(e) => opacity(+e.target.value)}
              />
            )}
          </details>
          <Comparison v={v} total={m?.total} />
          {v.events
            .filter((r) => r.kind === "boundary")
            .map((r) => (
              <details key={r.seq}>
                <summary>
                  #{r.seq} · {r.data.boundary?.source}
                </summary>
                {r.data.boundary?.notes} · {new Date(r.at).toLocaleString()}
              </details>
            ))}
          <a
            href="https://eservices.tn.gov.in/"
            target="_blank"
            rel="noreferrer"
          >
            Tamil Nadu land records ↗
          </a>{" "}
          ·{" "}
          <a href="https://tngis.tn.gov.in/" target="_blank" rel="noreferrer">
            TNGIS ↗
          </a>
        </aside>
      </div>
    </>
  );
}
