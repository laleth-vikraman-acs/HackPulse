"use client";
import { useState, useEffect } from "react";
import { useLanguage } from "../shared";
import { useRouter } from "next/navigation";
import { words, send, when } from "./Layout";
import { labels, tr, vault, type Entry } from "@/lib/requests";
import type { communication } from "@/lib/hub";
import { CheckCircle2, Clock3 } from "lucide-react";

export async function uploadFile(file: File, kind: string, previous = "") {
  const form = new FormData();
  form.set("id", "vault");
  form.set("file", file);
  form.set("kind", kind);
  form.set("previous", previous);
  const r = await fetch("/api/applications", { method: "POST", body: form });
  if (!r.ok) throw Error();
  return r.json();
}
export function Tracking({
  app,
  dept,
  tab,
  select,
}: {
  app: Entry;
  dept: boolean;
  tab: number;
  select: (n: number) => void;
}) {
  const { ta, t } = useLanguage(),
    [data, set] = useState<ReturnType<typeof communication>>(),
    [busy, lock] = useState(false),
    [error, fail] = useState(""),
    [previous, follow] = useState(""),
    [revision, refresh] = useState(0),
    router = useRouter();
  const aid = app.id;
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/citizen?communication&id=" + aid, { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(set)
      .catch(() => {
        if (!controller.signal.aborted) fail("error");
      });
    if (location.hash === "#responses") select(2);
    return () => controller.abort();
  }, [aid, revision, select, app.updated]);
  const qs = data?.questions || [],
    open = qs.filter((q) => !q.at);
  const kinds = [
    "additional",
    "clearer",
    "missing",
    "name",
    "survey",
    "relationship",
    "other",
  ];
  const names = [
    "Additional document|கூடுதல் ஆவணம்",
    "Clearer document copy|தெளிவான நகல்",
    "Missing information|விடுபட்ட தகவல்",
    "Name clarification|பெயர் விளக்கம்",
    "Survey number clarification|புல எண் விளக்கம்",
    "Property relationship clarification|சொத்து உறவு விளக்கம்",
    "Other supporting evidence|பிற ஆதாரம்",
  ];
  const modes = ["written", "document", "unavailable", "assistance"],
    modeNames = [
      "Written clarification|எழுத்துப்பூர்வ விளக்கம்",
      "Document|ஆவணம்",
      "Unavailable|கிடைக்கவில்லை",
      "Request assistance|உதவி தேவை",
    ];
  async function submit(action: string, id: string, form?: HTMLFormElement) {
    if (busy) return;
    lock(true);
    fail("");
    try {
      const fields = new FormData(form),
        file = fields.get("file");
      fields.delete("file");
      if (file instanceof File && file.size) {
        const result = await uploadFile(
          file,
          qs.find((q) => q.id === id)!.category,
          String(fields.get("version") || ""),
        );
        if (
          result.duplicate &&
          !confirm(
            t(
              "Matching file found. Share the existing file?",
              "இதே ஆவணம் உள்ளது. அதைப் பகிரவா?",
            ),
          )
        )
          return;
        fields.set("doc", result.doc.id);
      }
      if (fields.get("doc") && fields.get("mode") === "written")
        fields.set("mode", "document");
      await send({ ...Object.fromEntries(fields), action, id, aid, previous });
      form?.reset();
      follow("");
      refresh((v) => v + 1);
      router.refresh();
    } catch {
      fail("error");
    } finally {
      lock(false);
    }
  }
  const history = (
    <ol className="timeline6">
      {app.history.map((h, i) => (
        <li key={i}>
          <CheckCircle2 size={17} />
          <div>
            {tr(words[h.event] || h.event, ta)}
            <small>{when(h.at, ta)}</small>
          </div>
        </li>
      ))}
    </ol>
  );
  const can =
    dept && ["UNDER_REVIEW", "MORE_INFORMATION_REQUIRED"].includes(app.status);
  return (
    <div className="tracking6 ui6" id="responses">
      <aside className="box6">
        <h2>
          <Clock3 size={18} />
          {t("Progress", "முன்னேற்றம்")}
        </h2>
        {history}
      </aside>
      <div className="box6 stack6">
        <div className="tabs6">
          {[
            "Overview|மேலோட்டம்",
            "Documents|ஆவணங்கள்",
            "Requests and Responses|கோரிக்கைகள் மற்றும் பதில்கள்",
            "AI Summary|AI சுருக்கம்",
            "Activity History|செயல்பாடுகள்",
            "Published Report|வெளியான அறிக்கை",
          ].map((v, i) => (
            <button key={i} aria-pressed={tab === i} onClick={() => select(i)}>
              {tr(v, ta)} {i === 2 && open.length ? open.length : ""}
            </button>
          ))}
        </div>
        <small>
          {t("Last updated", "இறுதி மாற்றம்")} · {when(app.updated, ta)}
        </small>
        {error && (
          <p role="alert">
            {t(
              "Unable to save or load. Check permissions, file and request status.",
              "சேமிக்க முடியவில்லை. ஆவணத்தையும் நிலையையும் சரிபார்க்கவும்.",
            )}
          </p>
        )}
        {tab === 0 && (
          <>
            <h2>{app.ref}</h2>
            <p>
              {app.place?.ref} · {app.place?.survey} {app.place?.village}
            </p>
            {(can || open.length > 0 || qs.length > 0) && (
              <button className="btn6 blue6" onClick={() => select(2)}>
                {dept
                  ? t("Request Additional Information", "கூடுதல் தகவல் கோருக")
                  : open.length
                    ? t("Respond to request", "கோரிக்கைக்குப் பதிலளிக்க")
                    : t("View responses", "பதில்களைப் பார்க்க")}
              </button>
            )}
          </>
        )}
        {tab === 1 && (
          <p>
            {app.docs.length}{" "}
            {t("original attachments below", "அசல் இணைப்புகள் கீழே")}
          </p>
        )}
        {tab === 2 && data && (
          <>
            {can && (
              <form
                className="stack6"
                onSubmit={(e) => {
                  e.preventDefault();
                  submit("request", crypto.randomUUID(), e.currentTarget);
                }}
              >
                <h2>
                  {previous
                    ? t("Further clarification", "மேலும் விளக்கம்")
                    : t("Request Additional Information", "கூடுதல் தகவல் கோருக")}
                </h2>
                <b>{app.ref}</b>
                <div className="pair6">
                  <label>
                    {t("Request", "கோரிக்கை")}
                    <select name="kind">
                      {kinds.map((k, i) => (
                        <option value={k} key={k}>
                          {tr(names[i], ta)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t("Document type", "ஆவண வகை")}
                    <select name="category">
                      {vault.map((k) => (
                        <option key={k} value={k}>
                          {tr(labels[k], ta)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label>
                  {t("Reason", "காரணம்")}
                  <input required name="reason" maxLength={500} />
                </label>
                <label>
                  {t("Citizen-facing instructions", "குடிமக்களுக்கான வழிமுறைகள்")}
                  <textarea required name="instructions" maxLength={1200} />
                </label>
                <div className="pair6">
                  <label>
                    {t("Priority", "முன்னுரிமை")}
                    <select name="priority">
                      {["NORMAL", "HIGH", "URGENT", "INFORMATION"].map((k) => (
                        <option value={k} key={k}>
                          {tr(words[k], ta)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t("Optional deadline", "கடைசி நாள் (விருப்பம்)")}
                    <input type="date" name="deadline" />
                  </label>
                </div>
                <button className="btn6 blue6" disabled={busy}>
                  {t("Send request", "கோரிக்கை அனுப்பு")}
                </button>
                {previous && (
                  <button type="button" onClick={() => follow("")}>
                    {t("Cancel", "ரத்து")}
                  </button>
                )}
              </form>
            )}
            {!qs.length && !can && (
              <p>{t("No requests yet.", "கோரிக்கைகள் இல்லை.")}</p>
            )}
            {qs.map((q) => (
              <article key={q.id} className="stack6 request6">
                <h2>
                  {!dept && !q.at
                    ? t("One more detail would help", "இன்னொரு விவரம் தேவை")
                    : tr(names[kinds.indexOf(q.kind)], ta)}
                </h2>
                <strong>
                  {app.ref} · {app.place?.village} {app.place?.survey} ·{" "}
                  {tr(labels[q.category], ta)}
                </strong>
                <small>
                  {when(q.created, ta)} · {tr(words[q.priority], ta)}{" "}
                  {q.deadline && t(" · Due ", " · கடைசி நாள் ") + q.deadline}
                </small>
                <p>{q.instructions}</p>
                <p>
                  {t("Reason", "காரணம்")} · {q.reason}
                </p>
                {q.at ? (
                  <>
                    <b>
                      {tr(modeNames[modes.indexOf(q.mode)], ta)} ·{" "}
                      {when(q.at, ta)}
                    </b>
                    <p>{q.answer}</p>
                    {q.doc && (
                      <a href={"/api/applications?id=" + aid + "&doc=" + q.doc}>
                        {t(
                          "Download response evidence",
                          "பதில் ஆவணத்தைப் பதிவிறக்கு",
                        )}
                      </a>
                    )}
                    {q.accepted ? (
                      <p>
                        {q.accepted > 0
                          ? tr(words.ACCEPTED, ta)
                          : t("Follow-up requested", "மேலும் விளக்கம் கோரப்பட்டது")}
                      </p>
                    ) : (
                      can && (
                        <div className="row6">
                          <button
                            disabled={busy}
                            className="btn6"
                            onClick={() => submit("accept", q.id)}
                          >
                            {t("Accept response", "பதிலை ஏற்க")}
                          </button>
                          <button
                            onClick={() => {
                              follow(q.id);
                              document
                                .getElementById("responses")
                                ?.scrollIntoView();
                            }}
                          >
                            {t("Ask again", "மீண்டும் கேளுங்கள்")}
                          </button>
                        </div>
                      )
                    )}
                  </>
                ) : (
                  !dept && (
                    <form
                      className="stack6"
                      onSubmit={(e) => {
                        e.preventDefault();
                        submit("respond", q.id, e.currentTarget);
                      }}
                    >
                      <label>
                        {t("Response type", "பதில் வகை")}
                        <select name="mode">
                          {modes.map((m, i) => (
                            <option key={m} value={m}>
                              {tr(modeNames[i], ta)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {t("Clarification or explanation", "விளக்கம்")}
                        <textarea name="answer" maxLength={1200} />
                      </label>
                      <label>
                        {t("Choose from vault", "காப்பகத்திலிருந்து தேர்வு")}
                        <select name="doc">
                          <option value="">—</option>
                          {data.docs.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {t("Or upload a new file", "அல்லது புதிய ஆவணம்")}
                        <input
                          name="file"
                          type="file"
                          accept=".png,.jpg,.jpeg,.pdf"
                        />
                      </label>
                      <label>
                        {t(
                          "New upload replaces a copy of",
                          "புதிய நகலின் முந்தைய ஆவணம்",
                        )}
                        <select name="version">
                          <option value="">—</option>
                          {data.docs.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button className="btn6 blue6" disabled={busy}>
                        {t(
                          "Share response with reviewer",
                          "பதிலை அலுவலருடன் பகிர்க",
                        )}
                      </button>
                    </form>
                  )
                )}
              </article>
            ))}
          </>
        )}
        {tab === 3 && (
          <>
            {app.docs.map((d) => (
              <a
                key={d.id}
                href={"/intelligence?scope=" + aid + "&doc=" + d.id}
              >
                {d.name} · {t("View analysis", "ஆய்வு காண்க")}
              </a>
            ))}
            {!app.docs.length && t("No evidence attached", "இணைப்பு இல்லை")}
          </>
        )}
        {tab === 4 && history}
        {tab === 5 &&
          (data?.report ? (
            <>
              <b>{when(data.report.at, ta)}</b>
              <p>{data.report.text}</p>
              <button
                onClick={async () => {
                  const { pdfText } = await import("../requests/receipt");
                  await pdfText(app.ref, [app.ref, data.report!.text]);
                }}
              >
                {t("Download PDF", "PDF பதிவிறக்கு")}
              </button>
            </>
          ) : can && data && qs.every((q) => q.accepted) ? (
            <form
              className="stack6"
              onSubmit={(e) => {
                e.preventDefault();
                if (
                  confirm(
                    t(
                      "Publish this text to the citizen?",
                      "இந்த அறிக்கையை வெளியிடவா?",
                    ),
                  )
                )
                  submit("publish", crypto.randomUUID(), e.currentTarget);
              }}
            >
              <label>
                {t("Citizen-facing review report", "குடிமக்களுக்கான அறிக்கை")}
                <textarea name="answer" required maxLength={1200} />
              </label>
              <button disabled={busy} className="btn6 blue6">
                {t("Publish report", "அறிக்கை வெளியிடு")}
              </button>
            </form>
          ) : (
            <p>
              {t(
                "Your published review reports will appear here.",
                "வெளியான அறிக்கைகள் இங்கு தோன்றும்.",
              )}
            </p>
          ))}
      </div>
    </div>
  );
}
