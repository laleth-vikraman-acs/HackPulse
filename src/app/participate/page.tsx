"use client";
import { useState } from "react";
import Link from "next/link";
import { useLanguage, Switcher } from "@/components/shared";
import { send9 } from "@/components/land9/client";
import type { Shared } from "@/lib/types9";
export default function Participate() {
  const { t } = useLanguage(),
    [s, set] = useState<Shared>(),
    [error, fail] = useState(false),
    [busy, lock] = useState(false);
  async function call(action: string, value?: object, file?: File) {
    lock(true);
    fail(false);
    try {
      const next = await send9<Shared>(
        {
          action,
          id: s?.id || location.hash.slice(1),
          token: ["preview", "accept", "decline"].includes(action)
            ? location.hash.slice(1)
            : undefined,
          ...value,
        },
        file,
      );
      set(next);
      if (action === "accept" || action === "decline")
        history.replaceState(null, "", "#" + next.id);
    } catch {
      fail(true);
      set(undefined);
    } finally {
      lock(false);
    }
  }
  return (
    <main className="desk9" style={{ maxWidth: 820, margin: "4vh auto" }}>
      <Switcher />
      <h2>e-Nizha_Thozhan · {t("Private invitation", "தனிப்பட்ட அழைப்பு")}</h2>
      <p>
        {t(
          "Sign in to a separate citizen account, then open the link again. A response is not legal inheritance approval.",
          "தனி குடிமக்கள் கணக்கில் உள்நுழைந்து இணைப்பை மீண்டும் திறக்கவும். பதில் சட்ட ஒப்புதல் அல்ல.",
        )}
      </p>
      <Link href="/citizen/login" target="_blank">
        {t("Citizen sign in", "உள்நுழைய")}
      </Link>
      {!s && (
        <button
          disabled={busy}
          onClick={() =>
            call(location.hash.length === 37 ? "shared" : "preview")
          }
        >
          {t("Open invitation", "அழைப்பைத் திற")}
        </button>
      )}
      {error && (
        <p role="alert">
          {t(
            "Check your login or invitation. The link may be expired or revoked.",
            "அழைப்பு அல்லது கணக்கை சரிபார்க்கவும்.",
          )}
        </p>
      )}
      {s && (
        <>
          <h3>
            {s.person} · {s.relation}
          </h3>
          <p>
            {s.property} · {s.status} · {new Date(s.expires).toLocaleString()}
          </p>
          {s.status === "PENDING" && (
            <div className="bar9">
              <button disabled={busy} onClick={() => call("accept")}>
                {t("Accept invitation", "ஏற்க")}
              </button>
              <button disabled={busy} onClick={() => call("decline")}>
                {t("Decline", "மறுக்க")}
              </button>
            </div>
          )}
          {s.status === "ACCEPTED" && (
            <>
              {s.document && (
                <a
                  href={"/api/land?sharedFile=" + s.id}
                  target="_blank"
                  rel="noreferrer"
                >
                  {s.document.name} ↗
                </a>
              )}
              {s.scenario && (
                <h3>
                  #{s.scenario} · {t("Planning only", "வரைவு மட்டும்")}
                </h3>
              )}
              {s.proposal?.pieces.map((p, i) => (
                <p key={i}>
                  {p.name} · {p.area.toFixed(2)} m²
                </p>
              ))}
              <p>
                {t(
                  "Bookmark this account-only page for future responses.",
                  "மீண்டும் பதிலளிக்க இந்தப் பக்கத்தைச் சேமிக்கவும்.",
                )}
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void call(
                    "respond",
                    { choice: f.get("choice"), comment: f.get("comment") },
                    f.get("file") as File,
                  );
                }}
              >
                <select name="choice">
                  {[
                    "Confirm",
                    "Correction",
                    ...(s.proposal ? ["Agree"] : []),
                    "Object",
                    "Comment",
                  ].map((k, i) => (
                    <option value={k} key={i}>
                      {t(
                        k,
                        (
                          {
                            Confirm: "உறுதி",
                            Correction: "திருத்தம்",
                            Agree: "ஒப்புதல்",
                            Object: "எதிர்ப்பு",
                            Comment: "கருத்து",
                          } as Record<string, string>
                        )[k],
                      )}
                    </option>
                  ))}
                </select>
                <textarea
                  required
                  name="comment"
                  placeholder={t(
                    "Comment or correction",
                    "கருத்து அல்லது திருத்தம்",
                  )}
                />
                <input
                  name="file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                />
                <button disabled={busy} type="submit">
                  {t("Record response", "பதில் பதிவு")}
                </button>
              </form>
              {s.history.map((e) => (
                <p key={e.seq}>
                  {new Date(e.at).toLocaleString()} · {e.data.choice} ·{" "}
                  {e.data.comment}
                </p>
              ))}
            </>
          )}
        </>
      )}
    </main>
  );
}
