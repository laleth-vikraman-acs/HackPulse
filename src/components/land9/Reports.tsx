"use client";
import { useState, useEffect } from "react";
import type { View } from "@/lib/types9";
import { api } from "./client";
import type { Save } from "./Desk";
import { useLanguage } from "../shared";
export default function Reports({ v, save }: { v: View; save: Save }) {
  const { t } = useLanguage(),
    [text, edit] = useState(""),
    [preview, set] = useState<{ url: string; approval: string }>(),
    [busy, lock] = useState(false),
    [error, fail] = useState(false);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview.url);
    },
    [preview],
  );
  const url = api + "?aid=" + v.aid;
  return (
    <>
      <h3>{t("Published versions", "வெளியான பதிப்புகள்")}</h3>
      {v.reports.map((r) => (
        <p key={r.id}>
          <a href={url + "&report=" + r.id}>
            PDF ↓ · v{r.version} · {new Date(r.at).toLocaleString()} · {r.id}
          </a>
        </p>
      ))}
      {v.role === "reviewer" && (
        <>
          <a href={url + "&internal"}>
            {t("Internal PDF · private", "உள்துறை அறிக்கை")}
          </a>
          <h3>{t("Citizen-facing report", "குடிமக்களுக்கான அறிக்கை")}</h3>
          {v.blockers.map((b) => (
            <p key={b} role="alert">
              {b}
            </p>
          ))}
          <button
            onClick={() => {
              edit(v.draft);
              set(undefined);
            }}
          >
            {t("Generate editable draft", "வரைவு உருவாக்கு")}
          </button>
          <textarea
            disabled={busy}
            style={{ width: "100%", minHeight: 210 }}
            placeholder={t(
              "Approved observations and next steps only",
              "ஒப்புதல் பெற்ற குறிப்புகள் மட்டும்",
            )}
            value={text}
            onChange={(e) => {
              edit(e.target.value);
              set(undefined);
            }}
          />
          <button
            disabled={!text.trim() || busy}
            onClick={async () => {
              lock(true);
              fail(false);
              try {
                const body = new FormData();
                body.set(
                  "payload",
                  JSON.stringify({
                    aid: v.aid,
                    action: "previewReport",
                    text,
                    revision: v.revision,
                  }),
                );
                const r = await fetch(api, { method: "POST", body });
                if (!r.ok) throw Error();
                set({
                  url: URL.createObjectURL(await r.blob()),
                  approval: r.headers.get("x-preview")!,
                });
              } catch {
                fail(true);
              } finally {
                lock(false);
              }
            }}
          >
            {t("Preview PDF", "முன்னோட்டம்")}
          </button>
          {error && (
            <p role="alert">
              PDF unavailable · check Chrome and latest case version
            </p>
          )}
          {busy && <progress />}
          {preview && (
            <>
              <iframe title="PDF preview" src={preview.url} />
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (
                    confirm(
                      t("Publish this version to the applicant?", "வெளியிடவா?"),
                    ) &&
                    (await save({
                      action: "publish",
                      text,
                      approval: preview.approval,
                      checked: true,
                      approved: true,
                    }))
                  ) {
                    set(undefined);
                    edit("");
                  }
                }}
              >
                <label>
                  <input type="checkbox" required />
                  {t(
                    "I checked all findings, inspection and current evidence",
                    "சான்றுகள் மற்றும் ஆய்வு சரிபார்க்கப்பட்டன",
                  )}
                </label>
                <label>
                  <input type="checkbox" required />
                  {t(
                    "I approve this text and checked privacy",
                    "தனியுரிமை சரிபார்த்து ஒப்புதல் அளிக்கிறேன்",
                  )}
                </label>
                <button type="submit" disabled={!!v.blockers.length}>
                  {t("Publish report", "வெளியிடு")}
                </button>
              </form>
            </>
          )}
        </>
      )}
    </>
  );
}
