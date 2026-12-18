"use client";
import { useState } from "react";
import type { View, Visit, Ring } from "@/lib/types9";
import { transitions, inspectorStep } from "@/lib/field9";
import type { Save } from "./Desk";
import { useLanguage } from "../shared";
import Map9 from "./Map";
import { Comparison, measures } from "./Survey";
import { api } from "./client";
export default function Field({
  v,
  shape,
  save,
}: {
  v: View;
  shape: Ring | null;
  save: Save;
}) {
  const { t } = useLanguage(),
    [f, set] = useState<Visit>(
      v.visit || {
        state: "REQUESTED",
        inspector: "",
        purpose: "",
        date: "",
        method: "",
        edges: "",
        neighbours: "",
        observation: "",
        discrepancy: "",
        shape: null,
        points: [],
      },
    ),
    [file, attach] = useState<File>(),
    state = v.visit?.state || "NEW",
    review = v.role === "reviewer",
    assigned = v.inspectorAccess,
    m = measures(f.shape);
  const patch = (x: Partial<Visit>) => set({ ...f, ...x });
  return (
    <>
      <h3>
        {t("Field review", "கள ஆய்வு")} · {state} · v{v.version}
      </h3>
      <p className="note9">
        {t(
          "Proposed visit only. Browser GPS is neither certified surveying equipment nor proof of presence.",
          "இது முன்மொழிவு மட்டுமே. GPS அதிகாரபூர்வ அளவீடு அல்லது வருகைச் சான்று அல்ல.",
        )}
      </p>
      <p>
        {t(
          "Use Survey to open FMB and attached documents.",
          "புலப்படம் மற்றும் ஆவணங்களுக்கு நில அளவையைத் திறக்கவும்.",
        )}
      </p>
      <div className="split9">
        <div>
          <Map9
            shape={f.shape}
            change={
              state === "IN_PROGRESS" ? (shape) => patch({ shape }) : undefined
            }
            others={shape ? [shape] : []}
            locate={(point, accuracy) =>
              patch({ points: [...f.points, { point, accuracy }] })
            }
          />
          {f.points.map((p, i) => (
            <p key={i}>
              {p.point.join(", ")} ±{p.accuracy.toFixed(1)} m
            </p>
          ))}
          {m && <p>Field draft {m.total.toFixed(2)} m²</p>}
          <Comparison v={v} total={measures(shape)?.total} />
        </div>
        <aside>
          <label>
            {t("Purpose", "நோக்கம்")}
            <textarea
              disabled={state !== "NEW"}
              value={f.purpose}
              onChange={(e) => patch({ purpose: e.target.value })}
            />
          </label>
          <label>
            {t("Inspector", "ஆய்வாளர்")}
            <select
              value={f.inspector}
              disabled={!review || !transitions[state]?.includes("ASSIGNED")}
              onChange={(e) => patch({ inspector: e.target.value })}
            >
              <option value="">—</option>
              {[...new Set([f.inspector, ...v.officers])]
                .filter(Boolean)
                .map((x) => (
                  <option key={x}>{x}</option>
                ))}
            </select>
          </label>
          <label>
            {t("Proposed date", "முன்மொழிந்த தேதி")}
            <input
              type="date"
              value={f.date}
              disabled={state !== "ASSIGNED"}
              onChange={(e) => patch({ date: e.target.value })}
            />
          </label>
          <fieldset disabled={state !== "IN_PROGRESS"} style={{ minWidth: 0 }}>
            <label>
              {t("Measured area", "அளந்த பரப்பு")} m²
              <input
                type="number"
                value={f.measured || ""}
                onChange={(e) =>
                  patch({ measured: +e.target.value || undefined })
                }
              />
            </label>
            {(
              [
                "method",
                "edges",
                "neighbours",
                "observation",
                "discrepancy",
              ] as const
            ).map((k, i) => (
              <label key={k}>
                {t(
                  [
                    "Method",
                    "Boundaries",
                    "Neighbour surveys",
                    "Observations",
                    "Discrepancies",
                  ][i],
                  [
                    "முறை",
                    "எல்லைகள்",
                    "அருகிலுள்ள புலங்கள்",
                    "குறிப்பு",
                    "வேறுபாடுகள்",
                  ][i],
                )}
                <textarea
                  value={f[k]}
                  onChange={(e) => patch({ [k]: e.target.value })}
                />
              </label>
            ))}
            <label>
              {t("Photograph", "படம்")}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => attach(e.target.files?.[0])}
              />
            </label>
            <label>
              {t("Evidence", "ஆவணம்")}
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={(e) => attach(e.target.files?.[0])}
              />
            </label>
          </fieldset>
          <div className="bar9">
            {transitions[state]
              ?.filter((k) => (inspectorStep(k) ? assigned : review))
              .map((k) => (
                <button
                  className="main9"
                  key={k}
                  onClick={async () => {
                    const visit = { ...f, state: k };
                    if (await save({ action: "visit", visit }, file)) {
                      set(visit);
                      attach(undefined);
                    }
                  }}
                >
                  {k === "IN_PROGRESS" && state === k
                    ? t("Save observation", "சேமி")
                    : k.replaceAll("_", " ")}
                </button>
              ))}
          </div>
        </aside>
      </div>
      {v.events
        .filter((e) => e.data.visit)
        .map((e) => (
          <details key={e.seq}>
            <summary>
              {e.data.visit?.state} · {e.actor} ·{" "}
              {new Date(e.at).toLocaleString()}
            </summary>
            <p>
              v{e.data.version} · Map #{e.data.geometry} ·{" "}
              {e.data.visit?.measured} m² · {e.data.visit?.method}
            </p>
            <p>
              {e.data.visit?.observation} · {e.data.visit?.discrepancy}
            </p>
            {e.data.file && (
              <a href={api + "?aid=" + v.aid + "&file=" + e.data.file}>
                SHA256 {e.data.hash}
              </a>
            )}
          </details>
        ))}
    </>
  );
}
