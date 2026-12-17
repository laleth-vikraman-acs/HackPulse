import { useState } from "react";
import { Calculator } from "lucide-react";
import { metres, units, type Unit } from "@/lib/land-area";
import { useLand } from "./lang";
export function UnitPicker({
  value,
  set,
  optional = true,
}: {
  value: string;
  set: (v: Unit) => void;
  optional?: boolean;
}) {
  const { l, t } = useLand();
  return (
    <select
      aria-label={l("unit")}
      value={value}
      onChange={(e) => set(e.target.value as Unit)}
    >
      {optional && <option value="">{t("Choose unit", "அலகு")}</option>}
      {units.map((u) => (
        <option key={u} value={u}>
          {l(u)}
        </option>
      ))}
    </select>
  );
}
export function fmt(n: number) {
  return n.toLocaleString("en-US", { maximumFractionDigits: 8 });
}
export function Area({ value, unit }: { value: string; unit: string }) {
  const { l, t, error } = useLand();
  const [display, set] = useState<Unit>("acres"),
    [input, change] = useState(""),
    [from, pick] = useState<Unit>("acres");
  function show(v: string, u: string, highlight: boolean) {
    if (!v && !u)
      return <p>{t("No recorded extent yet", "பரப்பளவு பதிவாகவில்லை")}</p>;
    try {
      const m = metres(v, u);
      return (
        <>
          {highlight && (
            <div className="total">
              <strong>{fmt(m / metres("1", display))}</strong>
              <UnitPicker value={display} set={set} optional={false} />
            </div>
          )}
          <dl>
            {units.map((k) => (
              <div key={k}>
                <dt>{l(k)}</dt>
                <dd>{fmt(m / metres("1", k))}</dd>
              </div>
            ))}
          </dl>
        </>
      );
    } catch {
      return <p role="alert">{error("area")}</p>;
    }
  }
  return (
    <section className="sheet area">
      <h3>
        <Calculator />
        {l("area")}
      </h3>
      {show(value, unit, true)}
      <details>
        <summary>{t("Conversion calculator", "அலகு மாற்றக் கணிப்பான்")}</summary>
        <div className="pair">
          <input
            inputMode="decimal"
            aria-label={l("area")}
            value={input}
            onChange={(e) => change(e.target.value)}
          />
          <UnitPicker value={from} set={pick} optional={false} />
        </div>
        {input && show(input, from, false)}
        <small>
          {t(
            "1 ground = 2,400 sq. feet. Survey numbers are identifiers only.",
            "1 கிரவுண்ட் = 2,400 சதுர அடி. புல எண் அடையாளம் மட்டுமே.",
          )}
        </small>
      </details>
    </section>
  );
}
