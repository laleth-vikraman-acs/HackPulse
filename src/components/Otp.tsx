import { useEffect, useState } from "react";
import { Smartphone, ArrowLeft } from "lucide-react";
import type { Pending } from "@/lib/validation";
import { useLanguage } from "./shared";
export function Otp({
  pending: p,
  busy,
  back,
  send,
  error,
}: {
  pending: Pending;
  busy: boolean;
  back: () => void;
  send: (code?: string) => void;
  error: string;
}) {
  const { t } = useLanguage();
  const [now, setTime] = useState(p.resend - 60000),
    [value, set] = useState(""),
    [pos, focus] = useState(0);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      clearTimeout(timer);
      if (document.hidden) return;
      const time = Date.now();
      setTime(time);
      if (time < Math.max(p.expires, p.resend))
        timer = setTimeout(update, 1000);
    };
    document.addEventListener("visibilitychange", update);
    update();
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [p.expires, p.resend]);
  const seconds = Math.max(0, Math.ceil((p.expires - now) / 1000)),
    wait = Math.max(0, Math.ceil((p.resend - now) / 1000));
  return (
    <>
      <span className="tile">
        <Smartphone />
      </span>
      <h1>{t("Verify your mobile number", "கைபேசி எண்ணைச் சரிபார்க்கவும்")}</h1>
      <p>
        {t(
          "Enter the 6-digit code sent to ",
          "இந்த எண்ணுக்கு அனுப்பப்பட்ட 6 இலக்கக் குறியீட்டை உள்ளிடுங்கள் ",
        )}
        <b>{p.masked}</b>
      </p>
      {p.inbox && seconds > 0 && (
        <aside className="inbox">
          {t("Local development SMS inbox", "உள்ளூர் சோதனைக் குறுஞ்செய்திப் பெட்டி")}{" "}
          <b>{p.inbox}</b>
        </aside>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (value.length === 6 && seconds) {
            send(value);
            set("");
            focus(0);
          }
        }}
      >
        <label className="digits">
          {Array.from({ length: 6 }, (_, i) => (
            <span
              aria-hidden
              key={i}
              className={Math.min(pos, 5) === i ? "active" : ""}
            >
              {value[i]}
            </span>
          ))}
          <input
            autoFocus
            aria-label={t("Six-digit OTP", "ஆறு இலக்கக் குறியீடு")}
            autoComplete="one-time-code"
            inputMode="numeric"
            value={value}
            onSelect={(e) => focus(e.currentTarget.selectionStart ?? 0)}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, "").slice(0, 6);
              set(v);
              focus(v.length);
            }}
          />
        </label>
        <div className="between">
          <span>
            {seconds
              ? Math.floor(seconds / 60) +
                ":" +
                String(seconds % 60).padStart(2, "0")
              : t("Code expired", "நேரம் முடிந்தது")}
          </span>
          <button
            type="button"
            disabled={busy || !!wait}
            onClick={() => send()}
          >
            {t("Resend OTP", "மீண்டும் அனுப்பவும்")} {wait ? "(" + wait + "s)" : ""}
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        <button
          className="btn primary"
          disabled={busy || value.length !== 6 || !seconds}
        >
          {busy ? "…" : t("Verify and Continue", "சரிபார்த்துத் தொடர்க")}
        </button>
      </form>
      <div className="between">
        <button disabled={busy} onClick={back}>
          <ArrowLeft size={16} />
          {t("Back", "திரும்பு")}
        </button>
        <button disabled={busy} onClick={back}>
          {t("Change mobile number", "கைபேசி எண்ணை மாற்றவும்")}
        </button>
      </div>
    </>
  );
}
