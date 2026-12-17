import {
  flows,
  tr,
  visible,
  type Form,
  type Answers,
  type Field,
} from "@/lib/requests";
import { units, metres } from "@/lib/land-area";
import { useId } from "react";
import { useLand } from "../land/lang";
import { Plus, Trash2 } from "lucide-react";
export type Patch = (p: Partial<Form>) => void;
function value(a: Answers, k: string) {
  try {
    return metres(a[k] || "", a[k + "Unit"] || "acres");
  } catch {
    return null;
  }
}
export function Fields({
  fields,
  a,
  update,
}: {
  fields: Field[];
  a: Answers;
  update?: (v: Answers) => void;
}) {
  const { ta, t, l } = useLand(),
    group = useId();
  return (
    <div className="qgrid">
      {visible(fields, a).map((x) => {
        const k = x.key,
          v = a[k] || "",
          title = tr(x.label, ta),
          change = (s: string) => update?.({ ...a, [k]: s });
        const choices = x.options.map((o) => ({
          id: tr(o, false),
          text: tr(o, ta),
        }));
        const display = choices.length
          ? v
              .split(";")
              .map((i) => choices.find((c) => c.id === i)?.text)
              .join(", ")
          : v +
            (v && x.type === "area" ? " " + l(a[k + "Unit"] || "acres") : "");
        const label = (
          <span>
            {title}
            {update && x.required && <b className="star"> *</b>}
          </span>
        );
        if (!update)
          return (
            <div key={k}>
              <small>{label}</small>
              <div>{(x.key === "relation" ? l(display) : display) || "—"}</div>
            </div>
          );
        if (["yes", "radio", "multi"].includes(x.type))
          return (
            <fieldset className={x.type === "multi" ? "wide" : ""} key={k}>
              <legend>{label}</legend>
              <div className="options4">
                {choices.map((c) => {
                  const multi = x.type === "multi",
                    all = v.split(";").filter(Boolean);
                  return (
                    <label className="check" key={c.id}>
                      <input
                        type={multi ? "checkbox" : "radio"}
                        name={k === "life" ? group + k : k}
                        value={c.id}
                        checked={all.includes(c.id)}
                        onChange={(e) =>
                          change(
                            multi
                              ? (e.target.checked
                                  ? [...all, c.id]
                                  : all.filter((i) => i !== c.id)
                                ).join(";")
                              : c.id,
                          )
                        }
                      />
                      {c.text}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          );
        if (x.type === "area")
          return (
            <div key={k} className="area4">
              <label>
                {label}
                <input
                  name={k}
                  inputMode="decimal"
                  value={v}
                  onChange={(e) => change(e.target.value)}
                />
              </label>
              <label>
                {t("Unit", "அலகு")}
                <select
                  value={a[k + "Unit"] || "acres"}
                  onChange={(e) =>
                    update({ ...a, [k + "Unit"]: e.target.value })
                  }
                >
                  {units.map((u) => (
                    <option value={u} key={u}>
                      {l(u)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          );
        const props = {
          name: k,
          value: v,
          onChange: (
            e: React.ChangeEvent<
              HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
            >,
          ) => change(e.target.value),
        };
        return (
          <label className={x.type === "textarea" ? "wide" : ""} key={k}>
            {label}
            {x.type === "select" ? (
              <select {...props}>
                <option value="">{t("Select", "தேர்வு செய்க")}</option>
                {choices.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.text}
                  </option>
                ))}
              </select>
            ) : x.type === "textarea" ? (
              <textarea {...props} rows={3} maxLength={1800} />
            ) : (
              <input
                {...props}
                type={
                  x.type === "date"
                    ? "date"
                    : x.type === "number"
                      ? "number"
                      : "text"
                }
                maxLength={200}
              />
            )}
          </label>
        );
      })}
    </div>
  );
}
export function Questions({
  service,
  form,
  patch,
}: {
  service: string;
  form: Form;
  patch?: Patch;
}) {
  const { t } = useLand(),
    f = flows[service],
    a = form.answers,
    r = value(a, "area"),
    e = value(a, "estimate"),
    total = form.people.reduce((s, p) => s + (value(p, "proposed") || 0), 0);
  const split = (s: string) =>
    Array.from(
      new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(
        s.normalize(),
      ),
      (v) => v.segment,
    );
  const names = [split(a.name0 || ""), split(a.name1 || "")];
  return (
    <>
      {f.module === "explain" && (
        <p>
          {t(
            "Upload your document and tell us what you would like to understand.",
            "உங்கள் ஆவணத்தைப் பதிவேற்றி எதை அறிய விரும்புகிறீர்கள் என்று கூறுங்கள்.",
          )}
        </p>
      )}
      {f.module === "family" && (
        <p>
          {t(
            "Provide information about the recorded person and family members. This does not establish heirship.",
            "பதிவில் உள்ளவர் மற்றும் குடும்ப விவரங்களைக் கொடுங்கள். இதன் மூலம் வாரிசுரிமை உறுதியாகாது.",
          )}
        </p>
      )}
      {f.module === "prepare" && (
        <p className="notice">
          {t(
            "General preparation only. Note the problem, collect available records and list any earlier replies.",
            "பொதுவான வழிகாட்டல் மட்டுமே. சிக்கலைக் குறிப்பிட்டு, ஆவணங்கள் மற்றும் முந்தைய பதில்களைத் தொகுக்கவும்.",
          )}
        </p>
      )}
      {f.mode === "private" && (
        <p className="notice">
          {t(
            "Private collection. Only files you explicitly submit will reach an officer.",
            "தனிப்பட்ட தொகுப்பு. நீங்கள் சமர்ப்பிக்கும் கோப்புகள் மட்டுமே அலுவலருக்குச் செல்லும்.",
          )}
        </p>
      )}
      <Fields
        fields={f.fields}
        a={a}
        update={
          patch
            ? (answers) => {
                const missing = { ...form.missing };
                for (const k of ["death", "heir"])
                  if (a[k] !== answers[k]) {
                    if (
                      answers[k] === "No" &&
                      !form.links.some((x) => x.kind === k)
                    )
                      missing[k] = { reason: "Other|மற்றவை", note: "" };
                    else if (!missing[k]?.note) delete missing[k];
                  }
                patch({ answers, missing });
              }
            : undefined
        }
      />
      {f.module === "compare" && (
        <div className="record">
          <div className="pair">
            {names.map((n, i) => (
              <strong key={i}>
                {n.map((c, j) =>
                  names[1 - i][j] === c ? c : <mark key={j}>{c}</mark>,
                )}
              </strong>
            ))}
          </div>
          {t(
            "Both documents help comparison. Similar names do not establish identity.",
            "இரண்டு ஆவணங்களும் ஒப்பிட உதவும். பெயர் ஒற்றுமை அடையாளச் சான்று ஆகாது.",
          )}
        </div>
      )}
      {f.module === "gis" && (
        <div className="record">
          {t(
            "Citizen estimates are unverified. No official boundary determination.",
            "மதிப்பீடு சரிபார்க்கப்படவில்லை. அதிகாரபூர்வ எல்லை முடிவல்ல.",
          )}
          {r !== null && e !== null && (
            <strong>
              {r.toFixed(2)} m² · {e.toFixed(2)} m² ·{" "}
              {t("Difference", "வேறுபாடு")} {Math.abs(r - e).toFixed(2)} m²{" "}
              {r > 0
                ? "(" + ((100 * Math.abs(r - e)) / r).toFixed(2) + "%)"
                : ""}
            </strong>
          )}
        </div>
      )}
      {f.module === "discussion" && (
        <p>
          {t(
            "No invitations are sent. Participation is not binding consent.",
            "அழைப்புகள் அனுப்பப்படாது. பங்கேற்பு சட்டப்பூர்வ ஒப்புதல் அல்ல.",
          )}
        </p>
      )}
      {form.people.map((p, i) => (
        <div className="record" key={i}>
          <div className="row">
            <strong>
              {t("Member", "உறுப்பினர்")} {i + 1}
            </strong>
            {patch && (
              <button
                onClick={() =>
                  patch({ people: form.people.filter((_, j) => i !== j) })
                }
              >
                <Trash2 size={16} />
                {t("Remove", "நீக்கு")}
              </button>
            )}
          </div>
          <Fields
            fields={f.people}
            a={p}
            update={
              patch
                ? (person) =>
                    patch({
                      people: form.people.map((o, j) => (i === j ? person : o)),
                    })
                : undefined
            }
          />
        </div>
      ))}
      {patch && !!f.people.length && (
        <button
          className="btn outlineBtn"
          disabled={form.people.length >= 60}
          onClick={() => patch({ people: [...form.people, {}] })}
        >
          <Plus size={17} />
          {t("Add family member", "குடும்ப உறுப்பினரைச் சேர்க்கவும்")}
        </button>
      )}
      {f.module === "plan" && (
        <div className={r !== null && total > r ? "caution" : "record"}>
          {t(
            "Hypothetical proposal only · Total proposed",
            "கற்பனைத் திட்டம் மட்டுமே · மொத்தப் பரப்பு",
          )}{" "}
          {total.toFixed(2)} m²{" "}
          {r !== null &&
            total > r &&
            t("Exceeds recorded area", "பதிவை விட அதிகம்")}
        </div>
      )}
    </>
  );
}
