"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import type { View } from "@/lib/types9";
import type { Member } from "@/lib/hub";
import { useLanguage } from "../shared";
import { send9, api } from "./client";
import Kin from "./Kin";
const Survey = dynamic(() => import("./Survey"), { ssr: false });
const Reports = dynamic(() => import("./Reports"), { ssr: false });
export type Save = (value: object, file?: File) => Promise<boolean>;
export default function Desk({
  apps,
  suggest,
  start = "Family",
}: {
  apps: { id: string; ref: string }[];
  suggest?: (p: Partial<Member>) => void;
  start?: string;
}) {
  const [selected, choose] = useState(""),
    aid = selected || apps[0]?.id,
    [v, set] = useState<View>(),
    [tab, show] = useState(start),
    [busy, lock] = useState(false),
    [err, fail] = useState(""),
    [link, copy] = useState(""),
    { t } = useLanguage();
  useEffect(() => {
    if (!aid) return;
    const ctrl = new AbortController();
    fetch(api + "?aid=" + aid, { signal: ctrl.signal, cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((x) => {
        if (!ctrl.signal.aborted) set(x);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) fail("Access unavailable");
      });
    return () => ctrl.abort();
  }, [aid]);
  if (!aid)
    return (
      <p>
        {t(
          "Survey, planning and invitations become available on a submitted property case.",
          "சமர்ப்பித்த சொத்து விண்ணப்பத்தில் திட்டமிடல் கிடைக்கும்.",
        )}
      </p>
    );
  const save: Save = async (input, file) => {
    lock(true);
    fail("");
    try {
      const r = await send9<{ view: View; token?: string }>(
        { aid, revision: v?.revision, ...input },
        file,
      );
      set(r.view);
      if (r.token) copy(location.origin + "/participate#" + r.token);
      return true;
    } catch {
      fail(
        t(
          "Unable to save. Check permission, fields and current version. Reload if another user changed this case.",
          "சேமிக்க முடியவில்லை. அனுமதியையும் தகவல்களையும் சரிபார்க்கவும்.",
        ),
      );
      return false;
    } finally {
      lock(false);
    }
  };
  const owner = v?.role === "owner",
    review = v?.role === "reviewer",
    field = v?.role === "field",
    closed = ["REPORT_READY", "CLOSED"].includes(v?.status || "");
  return (
    <section className="desk9">
      <div className="bar9">
        <h2>{t("Property workspace", "சொத்து பணியிடம்")}</h2>
        {apps.length > 1 && (
          <select
            aria-label="Application"
            disabled={busy}
            value={aid}
            onChange={(e) => {
              choose(e.target.value);
              copy("");
              fail("");
            }}
          >
            {apps.map((a) => (
              <option key={a.id} value={a.id}>
                {a.ref}
              </option>
            ))}
          </select>
        )}
      </div>
      {v && v.aid === aid && (
        <fieldset key={aid} disabled={busy} style={{ minWidth: 0 }}>
          <p>
            {v.property} · {v.status}{" "}
            <button
              disabled={busy}
              onClick={async () => {
                const r = await fetch(api + "?aid=" + aid, {
                  cache: "no-store",
                });
                if (r.ok) set(await r.json());
                else fail("Access unavailable");
              }}
            >
              {t("Refresh", "புதுப்பி")}
            </button>
          </p>
          <div className="bar9">
            {["Family", "Survey", "Partition", "Inspection", "Reports"].map(
              (k, i) =>
                (field && ![1, 3].includes(i)) || (owner && i === 3) ? null : (
                  <button
                    key={k}
                    aria-pressed={tab === k}
                    onClick={() => show(k)}
                  >
                    {t(
                      k,
                      [
                        "குடும்பம்",
                        "நில அளவை",
                        "பாகப்பிரிவு",
                        "கள ஆய்வு",
                        "அறிக்கைகள்",
                      ][i],
                    )}
                  </button>
                ),
            )}
          </div>
          {tab === "Family" && (
            <>
              {!owner && <Kin rows={v.people} />}
              {v.suggestions.map((p) => (
                <article key={p.id}>
                  {t(
                    "Document suggestion · confirm before adding",
                    "ஆவணப் பரிந்துரை · உறுதி தேவை",
                  )}{" "}
                  · {p.name} · {p.relation} · {p.doc}
                  {suggest && (
                    <button
                      onClick={() => suggest({ ...p, id: crypto.randomUUID() })}
                    >
                      {t("Review & add", "சரிபார்த்து சேர்")}
                    </button>
                  )}
                </article>
              ))}
              {review && !closed && v.people.length > 0 && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void save({
                      action: "review",
                      ...Object.fromEntries(new FormData(e.currentTarget)),
                    });
                  }}
                >
                  <select name="person">
                    {v.people.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    name="note"
                    placeholder={t("Private reviewer note", "தனிப்பட்ட குறிப்பு")}
                  />
                  <button type="submit">{t("Save note", "சேமி")}</button>
                </form>
              )}
              {owner && v.place && (
                <>
                  <h3>{t("Family participation", "குடும்ப பங்கேற்பு")}</h3>
                  <p>
                    {t(
                      "Private link valid for 7 days. Share only with the intended participant. No messages are sent. Participation does not establish legal rights.",
                      "7 நாட்கள் மட்டும். உரியவரிடம் மட்டும் பகிரவும். சட்ட உரிமை நிர்ணயிக்கப்படாது.",
                    )}
                  </p>
                  {!closed && v.people.length > 0 && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        void save({
                          action: "invite",
                          person: f.get("person"),
                          proposal: Number(f.get("proposal")),
                          doc: f.get("doc"),
                        });
                      }}
                    >
                      <select name="person">
                        {v.people.map((p) => (
                          <option value={p.id} key={p.id}>
                            {p.name} · {p.relation}
                          </option>
                        ))}
                      </select>
                      <select name="doc">
                        <option value="">
                          {t("No evidence shared", "ஆவணம் பகிர வேண்டாம்")}
                        </option>
                        {v.docs.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                      <select name="proposal">
                        <option value={0}>
                          {t("Relationship only", "உறவு மட்டும்")}
                        </option>
                        {v.events
                          .filter((e) => e.data.plan?.geometry === v.geometry)
                          .map((e) => (
                            <option key={e.seq} value={e.seq}>
                              {e.data.plan?.name} · #{e.seq}
                            </option>
                          ))}
                      </select>
                      <button type="submit">
                        {t("Create private link", "இணைப்பு உருவாக்கு")}
                      </button>
                    </form>
                  )}
                  {link && (
                    <div className="bar9">
                      <input readOnly value={link} />
                      <button
                        onClick={() => navigator.clipboard.writeText(link)}
                      >
                        {t("Copy link", "நகலெடு")}
                      </button>
                    </div>
                  )}
                  {v.invites.map((s) => (
                    <article key={s.id}>
                      {s.person} · {s.status} ·{" "}
                      {new Date(s.expires).toLocaleString()}{" "}
                      {["PENDING", "ACCEPTED"].includes(s.status) && (
                        <button
                          onClick={() => {
                            copy("");
                            void save({ action: "revoke", id: s.id });
                          }}
                        >
                          {t("Revoke", "ரத்து")}
                        </button>
                      )}
                    </article>
                  ))}
                </>
              )}
              {v.events
                .filter((e) => e.kind === "participation")
                .map((e) => (
                  <p key={e.seq}>
                    {new Date(e.at).toLocaleString()} · {e.data.person} ·{" "}
                    {e.data.scenario && "#" + e.data.scenario} {e.data.choice} ·{" "}
                    {e.data.comment}{" "}
                    {e.data.file && (
                      <a href={api + "?aid=" + aid + "&file=" + e.data.file}>
                        {t("Evidence", "ஆதாரம்")}
                      </a>
                    )}
                  </p>
                ))}
            </>
          )}
          {["Survey", "Partition", "Inspection"].includes(tab) && (
            <Survey
              key={tab + v.geometry + v.version + (v.visit?.state || "")}
              v={v}
              tab={tab}
              save={save}
            />
          )}
          {tab === "Reports" && <Reports v={v} save={save} />}
        </fieldset>
      )}
      {busy && <progress />}
      {err && <p role="alert">{err}</p>}
    </section>
  );
}
