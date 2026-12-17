import {
  type Land,
  blank,
  roles,
  questions,
  disputeKeys,
  reference,
  locationText,
} from "@/lib/property";
import { match, type Place } from "@/lib/locations";
import {
  UserRound,
  UsersRound,
  Baby,
  Heart,
  Network,
  GitBranch,
  Handshake,
  BriefcaseBusiness,
  Ellipsis,
} from "lucide-react";
import { useLand } from "./lang";
export type Edit = { d: Land; patch: (p: Partial<Land>) => void };
export function Find({
  d,
  patch,
  places,
  demo,
}: { places: Place[]; demo: boolean } & Edit) {
  const { t, l, ta } = useLand();
  let combined = "";
  try {
    combined = reference(d);
  } catch {}
  let parent = "tn";
  const options = [
    "125/2A",
    "126/2A",
    "127/2A",
    "128/2A",
    "145",
    "129/2A",
    "130/2A",
    "",
  ];
  return (
    <>
      <h2>{t("Let's find your land", "உங்கள் நிலத்தைத் தேடுவோம்")}</h2>
      <p>
        {t(
          "Enter your property location and survey details to search for available records.",
          "கிடைக்கும் பதிவுகளைத் தேட இடம் மற்றும் புல விவரங்களை உள்ளிடவும்.",
        )}
      </p>
      {demo && (
        <label>
          {t("Fictional scenario", "கற்பனைச் சூழல்")}
          <select
            aria-label="Demo"
            defaultValue=""
            onChange={(e) => {
              if (!e.target.value) return;
              const [number, sub] = e.target.value.split("/");
              patch({
                ...blank(),
                district: "Coimbatore",
                taluk: "Annur",
                village: "Kovilpalayam",
                number: number === "?" ? "" : number,
                sub: sub || "",
                unknown: number === "?",
                noSub: !sub,
              });
            }}
          >
            <option value="">
              {t("Select an example", "மாதிரியைத் தேர்ந்தெடுக்கவும்")}
            </option>
            {options.map((v, i) => (
              <option key={i} value={v || "?"}>
                {v} ·{" "}
                {t(
                  [
                    "Standard",
                    "Deceased holder",
                    "Name mismatch",
                    "Extent mismatch",
                    "Multiple subdivisions",
                    "Missing EC",
                    "Overlapping claims",
                    "Unknown survey",
                  ][i],
                  [
                    "சாதாரணம்",
                    "மறைந்தவர்",
                    "பெயர் வேறுபாடு",
                    "பரப்பு வேறுபாடு",
                    "பல உட்பிரிவுகள்",
                    "வில்லங்கச் சான்று இல்லை",
                    "முரண்படும் கோரிக்கைகள்",
                    "புல எண் தெரியவில்லை",
                  ][i],
                )}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="pair">
        <label>
          {l("state")}
          <input readOnly value={t("Tamil Nadu", "தமிழ்நாடு")} />
        </label>
        {(["district", "taluk", "village"] as const).map((k) => {
          const list = places.filter((p) => p.parent === parent),
            hit = match(places, parent, d[k]);
          parent = hit?.id || "";
          return (
            <label key={k}>
              {l(k)}
              <input
                name={k}
                maxLength={100}
                disabled={!list.length && !d.manual}
                list={k}
                autoComplete="off"
                placeholder={
                  d.manual ? t("Type here", "உள்ளிடுக") : t("Search…", "தேடுக…")
                }
                value={hit && ta ? hit.ta : d[k]}
                onChange={(e) =>
                  patch({
                    [k]: e.target.value,
                    ...(k === "district"
                      ? { taluk: "", village: "" }
                      : k === "taluk"
                        ? { village: "" }
                        : {}),
                  })
                }
              />
              <datalist id={k}>
                {list.map((p) => (
                  <option key={p.id} value={ta ? p.ta : p.en}>
                    {ta ? p.en : p.ta}
                  </option>
                ))}
              </datalist>
            </label>
          );
        })}
      </div>
      <small>
        {t(
          "Partial directory. If your village is missing, use manual entry. Revenue and registration districts can differ.",
          "பகுதி பட்டியல். கிராமம் இல்லையெனில் கைமுறையாக உள்ளிடவும். வருவாய், பதிவு மாவட்டங்கள் வேறுபடலாம்.",
        )}
      </small>
      <label className="check">
        <input
          type="checkbox"
          checked={d.manual}
          onChange={(e) => patch({ manual: e.target.checked })}
        />
        {t(
          "I want to enter details manually",
          "கைமுறையாகப் பதிவிட விரும்புகிறேன்",
        )}
      </label>
      <div className="pair">
        {(["number", "sub", "patta", "nickname", "interest"] as const).map(
          (k) => (
            <label key={k}>
              {l(k)}
              {["patta", "nickname"].includes(k) &&
                t(" (optional)", " (விருப்பம்)")}
              <input
                name={k}
                maxLength={k === "number" ? 49 : k === "sub" ? 16 : 100}
                disabled={
                  k === "number"
                    ? d.unknown
                    : k === "sub"
                      ? d.unknown || d.noSub
                      : false
                }
                placeholder={k === "number" ? "125" : k === "sub" ? "2A" : ""}
                value={d[k]}
                onChange={(e) => patch({ [k]: e.target.value })}
              />
            </label>
          ),
        )}
      </div>
      <div className="ribbon">
        {l("reference")} <strong>{combined || "—"}</strong>
      </div>
      {demo && d.number === "145" && (
        <div className="row">
          {["1A", "1B", "2A"].map((sub) => (
            <button
              type="button"
              className="btn outlineBtn"
              key={sub}
              onClick={() => patch({ sub, noSub: false })}
            >
              145/{sub}
            </button>
          ))}
        </div>
      )}
      <label className="check">
        <input
          type="checkbox"
          checked={d.unknown}
          onChange={(e) =>
            patch({
              unknown: e.target.checked,
              number: "",
              sub: "",
              noSub: e.target.checked,
            })
          }
        />
        {t("I don't know my survey number", "புல எண் தெரியவில்லை")}
      </label>
      {d.unknown ? (
        <p className="notice">
          {t(
            "Enter any details you know. Continue with a copy or request assistance without records.",
            "தெரிந்த விவரங்களை உள்ளிடுங்கள். ஆவணம் இல்லாமலும் உதவி பெறலாம்.",
          )}
        </p>
      ) : (
        <label className="check">
          <input
            type="checkbox"
            checked={d.noSub}
            onChange={(e) =>
              patch({
                noSub: e.target.checked,
                sub: "",
                number: d.number.split("/")[0],
              })
            }
          />
          {t("I don't have the subdivision details", "உட்பிரிவு தெரியவில்லை")}
        </label>
      )}
      {d.noSub && (
        <small>
          {t(
            "Leave it unknown until a record identifies the subdivision.",
            "பதிவு கிடைக்கும் வரை உட்பிரிவைக் காலியாக விடலாம்.",
          )}
        </small>
      )}
    </>
  );
}
export function Relationship({ d, patch }: { d: Land; patch?: Edit["patch"] }) {
  const { l, t } = useLand();
  const icons = [
    UserRound,
    UsersRound,
    Baby,
    Heart,
    Network,
    GitBranch,
    Handshake,
    BriefcaseBusiness,
    Ellipsis,
  ];
  return (
    <>
      <h2>
        {patch
          ? t(
              "How are you connected to this property?",
              "இந்தச் சொத்துடன் உங்களுக்கு என்ன தொடர்பு?",
            )
          : l("role")}
      </h2>
      <p className="notice">
        {t(
          "Your mobile number is verified. Your relationship to this property requires supporting evidence.",
          "உங்கள் கைபேசி எண் சரிபார்க்கப்பட்டது. சொத்துடனான உறவை உறுதிப்படுத்த ஆதாரம் தேவை.",
        )}
      </p>
      {patch ? (
        <div className="relations">
          {roles.map((r, i) => {
            const Icon = icons[i];
            return (
              <button
                type="button"
                key={r}
                aria-pressed={d.role === r}
                onClick={() => patch({ role: r, answers: {} })}
              >
                <Icon />
                {l(r)}
              </button>
            );
          })}
        </div>
      ) : (
        <strong>{l(d.role || "unknown")}</strong>
      )}
      {d.role &&
        questions[d.role].map((k) => {
          const answer = d.answers[k] || "";
          const change = (v: string) =>
            patch?.({ answers: { ...d.answers, [k]: v } });
          return patch ? (
            <label key={k}>
              {l(k)}
              {["matches", "correction", "deceased"].includes(k) ? (
                <select value={answer} onChange={(e) => change(e.target.value)}>
                  {["", "yes", "no", "unknown"].map((v) => (
                    <option key={v} value={v}>
                      {l(v) || "—"}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  maxLength={200}
                  value={answer}
                  onChange={(e) => change(e.target.value)}
                />
              )}
            </label>
          ) : answer ? (
            <p key={k}>
              {l(k)} · {l(answer)}
            </p>
          ) : null;
        })}
      {patch && (
        <label className="check">
          <input
            type="checkbox"
            checked={d.assisted}
            onChange={(e) => patch({ assisted: e.target.checked })}
          />
          {t(
            "I need assistance with missing evidence, an inactive phone, a deceased holder or incorrect records.",
            "ஆவணம் இல்லாமை, செயலற்ற எண், மறைந்த நிலதாரர் அல்லது பிழையான பதிவுகளுக்கு உதவி தேவை.",
          )}
        </label>
      )}
      <small>
        {t(
          "Self-reported only. No ownership decision or property OTP. You can continue without evidence.",
          "உங்கள் தகவல் மட்டுமே. உரிமை முடிவோ சொத்துக்கான குறியீடோ இல்லை. ஆதாரமின்றித் தொடரலாம்.",
        )}
      </small>
    </>
  );
}
export function Verdict({ d, patch }: Edit) {
  const { l, t } = useLand();
  return (
    <>
      <h3>
        {l("status")} · {l("saved")}
      </h3>
      {(["correct", "incorrect", "unsure"] as const).map((v) => (
        <label key={v} className="check">
          <input
            type="radio"
            name="choice"
            checked={d.verdict === v}
            onChange={() => patch({ verdict: v })}
          />
          {l(v)}
        </label>
      ))}
      {d.verdict && d.verdict !== "correct" && (
        <>
          <strong>{t("Affected details", "பாதிக்கப்பட்ட விவரங்கள்")}</strong>
          <div className="pair">
            {disputeKeys.map((k) => (
              <label key={k} className="check">
                <input
                  type="checkbox"
                  checked={d.affected.includes(k)}
                  onChange={(e) =>
                    patch({
                      affected: e.target.checked
                        ? [...d.affected, k]
                        : d.affected.filter((x) => x !== k),
                    })
                  }
                />
                {l(k)}
              </label>
            ))}
          </div>
          <label>
            {t("What should be checked?", "எதைச் சரிபார்க்க வேண்டும்?")}
            <textarea
              maxLength={1000}
              value={d.note}
              onChange={(e) => patch({ note: e.target.value })}
            />
          </label>
        </>
      )}
    </>
  );
}
export function Summary({ d }: { d: Land }) {
  const { l, t } = useLand();
  return (
    <dl>
      {[
        ["state", t("Tamil Nadu", "தமிழ்நாடு")],
        ["location", locationText(d)],
        ["reference", reference(d)],
        ["patta", d.patta],
        ["nickname", d.nickname],
        ["interest", d.interest],
        ["holderName", d.holderName],
        ["classification", d.classification],
        ["area", d.area + " " + l(d.unit)],
      ].map(([k, v]) => (
        <div key={k}>
          <dt>{l(k)}</dt>
          <dd>{v?.trim() || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
