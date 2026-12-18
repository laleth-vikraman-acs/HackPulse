"use client";
import { useState, useMemo } from "react";
import { factors } from "@/lib/land-area";
import type { View, Plan, Ring, Point, Result } from "@/lib/types9";
import { propose, project9 } from "@/lib/geo9";
import { useLanguage } from "../shared";
import type { Save } from "./Desk";
import Map9, { colors } from "./Map";
import { api } from "./client";
export const disclaimer =
  "Planning simulation only. Official subdivision requires competent authority verification.";
export default function Planner({
  v,
  save,
  shape,
}: {
  v: View;
  save: Save;
  shape: Ring | null;
}) {
  const { t } = useLanguage(),
    base: Plan = {
      name: "A · Equal",
      mode: "Equal",
      area: shape ? project9(shape).total : v.measurements[0]?.m2 || 0,
      people: v.people.slice(0, 24).map((r) => ({ id: r.id, value: "" })),
      angle: 0,
      road: -1,
      reserve: 0,
      constraints: "",
      geometry: v.geometry,
    };
  const [p, set] = useState(base),
    [unit, units] = useState<"m2" | "acres" | "cents">("m2");
  const names = p.people.map(
    (r) => v.people.find((x) => x.id === r.id)?.name || "",
  );
  function change(x: Partial<Plan>) {
    set({ ...p, ...x });
  }
  const result = useMemo(() => {
    try {
      return propose(
        shape,
        p,
        p.people.map((r) => v.people.find((x) => x.id === r.id)?.name || ""),
      );
    } catch {
      return undefined;
    }
  }, [shape, p, v.people]);
  function access() {
    if (!shape || p.road < 0) return;
    const { local } = project9(shape),
      a = local[p.road],
      b = local[p.road + 1],
      angle =
        (180 + (180 * Math.atan2(b[1] - a[1], b[0] - a[0])) / Math.PI) % 180;
    const options = [angle, (angle + 15) % 180, (angle + 165) % 180, 0, 90].map(
      (angle) => ({ ...p, angle, name: "B · Access" }),
    );
    function score(q: Plan) {
      try {
        const r = propose(shape, q, names);
        return r.pieces.reduce(
          (n, x) =>
            n +
            (x.access ? 10 : 0) +
            (x.perimeter ? (4 * Math.PI * x.area) / x.perimeter ** 2 : -100),
          0,
        );
      } catch {
        return -Infinity;
      }
    }
    set(
      options
        .map((value) => ({ value, score: score(value) }))
        .sort((a, b) => b.score - a.score)[0].value,
    );
  }
  function adjust(i: number, x: Point) {
    if (!shape || !result || i >= p.people.length - 1) return;
    const { crs, local } = project9(shape),
      a = (p.angle * Math.PI) / 180;
    const axis = ([u, v]: Point) => u * Math.cos(a) + v * Math.sin(a);
    const target = axis(crs.forward(x) as Point),
      end = local.map(axis);
    if (target <= Math.min(...end) || target >= Math.max(...end)) return;
    const pct = result.pieces
      .slice(0, p.people.length)
      .map((r) => (r.area * 100) / (p.area - p.reserve));
    let lo = 0.01,
      hi = pct[i] + pct[i + 1] - 0.01;
    const trial = (n: number): Plan => ({
      ...p,
      name: "C · Manual",
      mode: "Manual",
      people: p.people.map((r, k) => ({
        ...r,
        value: String(
          k === i ? n : k === i + 1 ? pct[i] + pct[i + 1] - n : pct[k],
        ),
      })),
    });
    for (let z = 0; z < 12; z++) {
      const mid = (lo + hi) / 2,
        portion = propose(shape, trial(mid), names).pieces[i].shape;
      if (!portion) return;
      if (
        Math.max(...portion.map((pt) => axis(crs.forward(pt) as Point))) <
        target
      )
        lo = mid;
      else hi = mid;
    }
    set(trial(lo));
  }
  const describe = (r: Result) => (
    <>
      <p>
        {t("Allocated", "ஒதுக்கீடு")}{" "}
        {+(r.total - r.reserve - r.remainder).toFixed(3)} ·{" "}
        {t("Common", "பொது")} {r.reserve} · {t("Balance", "மீதி")}{" "}
        {+r.remainder.toFixed(3)} m²
      </p>
      {r.pieces.map((x, i) => (
        <p
          key={i}
          style={{ borderLeft: "6px solid " + colors[i % 6], paddingLeft: 9 }}
        >
          {x.name} · {+(x.area / factors.acres).toFixed(5)} ac ·{" "}
          {+(x.area / factors.cents).toFixed(4)} cents · {x.area.toFixed(2)} m²{" "}
          {x.perimeter && " / " + x.perimeter.toFixed(1) + " m"}
        </p>
      ))}
      {r.notes.map((n, i) => (
        <small key={i}>{n} · </small>
      ))}
    </>
  );
  return (
    <>
      <p className="note9">
        {disclaimer}{" "}
        {t("No legal shares assigned.", "இது திட்டமிடலுக்கு மட்டுமே.")}
      </p>
      <div className="split9">
        <div>
          <Map9 shape={shape} result={result} adjust={adjust} />
          {result ? (
            describe(result)
          ) : (
            <p role="alert">
              {t(
                "Select participants and check area and shares.",
                "உறுப்பினர்கள், பரப்பு மற்றும் பங்குகளைச் சரிபார்க்கவும்.",
              )}
            </p>
          )}
        </div>
        <aside>
          <label>
            {t("Scenario", "திட்டம்")}
            <input
              value={p.name}
              onChange={(e) => change({ name: e.target.value })}
            />
          </label>
          <div className="bar9">
            <select
              value={unit}
              onChange={(e) => units(e.target.value as typeof unit)}
            >
              {["m2", "acres", "cents"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <label>
              {t("Parent", "மொத்தம்")}
              <input
                type="number"
                disabled={!!shape}
                value={+(p.area / factors[unit]).toFixed(8)}
                onChange={(e) =>
                  change({ area: +e.target.value * factors[unit] })
                }
              />
            </label>
            <label>
              {t("Reserve / common path", "பொதுப் பாதை")}
              <input
                type="number"
                value={+(p.reserve / factors[unit]).toFixed(8)}
                onChange={(e) =>
                  change({ reserve: +e.target.value * factors[unit] })
                }
              />
            </label>
          </div>
          <select
            value={p.mode}
            onChange={(e) =>
              change({
                mode: e.target.value as Plan["mode"],
                name: "C · Custom",
              })
            }
          >
            {["Equal", "Percent", "Area", "Fraction", "Manual"].map((k, i) => (
              <option key={k} value={k}>
                {t(k, ["சமம்", "சதவீதம்", "பரப்பு", "பின்னம்", "கைமுறை"][i])}
              </option>
            ))}
          </select>
          {v.people.map((r) => {
            const row = p.people.find((x) => x.id === r.id);
            return (
              <div className="bar9" key={r.id}>
                <input
                  type="checkbox"
                  checked={!!row}
                  onChange={() =>
                    change({
                      people: row
                        ? p.people.filter((x) => x !== row)
                        : [...p.people, { id: r.id, value: "" }],
                    })
                  }
                />
                {r.name}
                {row && p.mode !== "Equal" && (
                  <input
                    style={{ width: 100 }}
                    placeholder={
                      p.mode === "Fraction"
                        ? "1/3"
                        : p.mode === "Area"
                          ? "m²"
                          : "%"
                    }
                    value={row.value}
                    onChange={(e) =>
                      change({
                        people: p.people.map((x) =>
                          x === row ? { ...x, value: e.target.value } : x,
                        ),
                      })
                    }
                  />
                )}
              </div>
            );
          })}
          {shape && (
            <>
              <label>
                {t("Split direction", "பிரிக்கும் திசை")} {p.angle.toFixed(1)}°
                <input
                  type="range"
                  min={0}
                  max={180}
                  value={p.angle}
                  onChange={(e) => change({ angle: +e.target.value })}
                />
              </label>
              <select
                value={p.road}
                onChange={(e) => change({ road: +e.target.value })}
              >
                <option value={-1}>Road unknown</option>
                {shape.slice(1).map((_, i) => (
                  <option key={i} value={i}>
                    Road edge {i + 1} → {i + 2}
                  </option>
                ))}
              </select>
              <button disabled={p.road < 0} onClick={access}>
                B · {t("Favor frontage", "சாலை அணுகல்")}
              </button>
            </>
          )}
          <textarea
            value={p.constraints}
            onChange={(e) => change({ constraints: e.target.value })}
            placeholder="Occupied areas, structures, access path · manual checks only"
          />
          <p>
            {t(
              "Drag a divider handle for manual percentages. Common land is reserved at the far end. Verify access and structures separately.",
              "பிரிவுக் கோட்டை இழுக்கவும். வழியையும் கட்டிடங்களையும் தனியாக சரிபார்க்கவும்.",
            )}
          </p>
          <div className="bar9">
            <button onClick={() => set(base)}>A · Reset</button>
            {["owner", "reviewer"].includes(v.role) && (
              <button
                className="main9"
                disabled={!result || !p.name.trim()}
                onClick={() => save({ action: "plan", plan: p })}
              >
                {t("Save scenario", "சேமி")}
              </button>
            )}
          </div>
        </aside>
      </div>
      <p>
        {t(
          "Access mode compares five angles by frontage and compactness. Area tolerance is 0.001 m² or one part per million, whichever is larger.",
          "ஐந்து திசைகளின் சாலை அணுகலும் வடிவமும் ஒப்பிடப்படும்.",
        )}
      </p>
      <h3>{t("Compare saved scenarios", "சேமித்த திட்டங்கள்")}</h3>
      {v.events
        .filter((r) => r.data.plan)
        .map((r) => (
          <article key={r.seq}>
            <strong>
              #{r.seq} {r.data.plan!.name} · {r.data.plan!.angle.toFixed(1)}° ·
              v{r.data.plan!.geometry}
            </strong>
            {describe(r.data.proposal!)}
            <p>{r.data.plan!.constraints}</p>
            <a
              target="_blank"
              rel="noreferrer"
              href={api + "?aid=" + v.aid + "&plan=" + r.seq}
            >
              PDF ↓
            </a>{" "}
            {r.data.plan!.geometry === v.geometry &&
              r.data.plan!.people.every((x) =>
                v.people.some((y) => y.id === x.id),
              ) && (
                <button onClick={() => set(r.data.plan!)}>
                  {t("Restore", "மீட்டு")}
                </button>
              )}
          </article>
        ))}
    </>
  );
}
