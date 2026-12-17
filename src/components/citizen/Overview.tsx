"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  Plus,
  Sparkles,
  LandPlot,
  ClipboardList,
  FolderOpen,
  CircleAlert,
  Upload,
  FileSearch,
  Route,
  CheckCircle2,
  ChevronRight,
  ArrowRight,
  Clock3,
  Trash2,
  FilePlus2,
} from "lucide-react";
import { useLanguage } from "../shared";
import { Services } from "../Services";
import { useHub, when, words, path, propURL, service } from "./Layout";
import { tr, status, labels } from "@/lib/requests";
import type { Data } from "@/lib/hub";
export function target(n: Data["notices"][number], data: Data) {
  const p = data.properties.find((p) => p.id === n.target);
  return n.aid
    ? path +
        "applications/" +
        n.aid +
        (n.event === "MORE_INFORMATION_REQUIRED" ? "#responses" : "")
    : p
      ? propURL(p)
      : n.event === "SECURITY"
        ? path + "settings?tab=account"
        : n.event === "PROPERTY"
          ? path + "properties"
          : path + "documents?doc=" + n.target;
}
export function Actions({ short = false }: { short?: boolean }) {
  const { ta, t } = useLanguage(),
    {
      data: { requests, properties, apps },
    } = useHub();
  const tasks = [
    ...requests.map((q) => {
      const a = apps.find((a) => a.id === q.aid)!;
      return {
        title: tr(labels[q.category], ta) + " · " + q.instructions,
        info: q.reason,
        at: q.created,
        priority: q.priority,
        date: q.deadline,
        ref: [a.ref, a.place?.ref].filter(Boolean).join(" · "),
        href: path + "applications/" + a.id + "#responses",
        button: t("Respond", "பதில் அளி"),
      };
    }),
    ...apps
      .filter((a) => !a.submitted)
      .map((a) => ({
        title: service(a.service, ta),
        info: t("Finish your saved request", "வரைவை நிறைவு செய்யவும்"),
        priority: "NORMAL",
        at: a.created || a.updated,
        date: "",
        ref: a.place?.ref,
        href: path + "applications/" + a.id,
        button: t("Continue draft", "வரைவைத் தொடர்க"),
      })),
    ...properties
      .filter((p) => p.state === "draft")
      .map((p) => ({
        title: p.name,
        info: t("Finish adding your property", "சொத்து விவரங்களை நிறைவு செய்க"),
        priority: "NORMAL",
        at: p.created,
        date: "",
        ref: p.survey,
        href: propURL(p),
        button: t("Continue", "தொடர்க"),
      })),
  ].sort(
    (a, b) =>
      ["URGENT", "HIGH", "NORMAL", "INFORMATION"].indexOf(a.priority) -
      ["URGENT", "HIGH", "NORMAL", "INFORMATION"].indexOf(b.priority),
  );
  return (
    <section className="box6">
      <div className="between6">
        <h2>{t("Your next steps", "அடுத்த படிகள்")}</h2>
        {short && tasks.length > 0 && (
          <Link href={path + "actions"}>
            {t("View all", "அனைத்தும்")} <ArrowRight size={16} />
          </Link>
        )}
      </div>
      {!tasks.length && (
        <div className="empty6">
          <CheckCircle2 size={30} />
          <b>{t("You're all caught up.", "அனைத்தும் முடிந்தது.")}</b>
          {t(
            "New requests from reviewers will appear here.",
            "புதிய கோரிக்கைகள் இங்கு தோன்றும்.",
          )}
        </div>
      )}
      {tasks.slice(0, short ? 3 : undefined).map((a, i) => (
        <article className="item6" key={i}>
          <span className="icon6 amber6">
            <Clock3 />
          </span>
          <div>
            <strong>{a.title}</strong>
            <p>{a.info}</p>
            <small>
              {a.ref} · {when(a.at, ta)} · {tr(words[a.priority], ta)}{" "}
              {a.date && t("Due ", "கடைசி நாள் ") + a.date}
            </small>
          </div>
          <Link className="btn6" href={a.href}>
            {a.button}
            <ChevronRight size={15} />
          </Link>
        </article>
      ))}
    </section>
  );
}
export function Overview({ demo }: { demo: boolean }) {
  const { ta, t } = useLanguage(),
    { data } = useHub(),
    { user, apps, docs, properties, tasks, requests, notices } = data;
  const stats = [
    properties.length,
    apps.filter(
      (a) => a.submitted && !["CLOSED", "REPORT_READY"].includes(a.status),
    ).length,
    docs.length,
    tasks,
  ];
  const quick = [
    "properties/new",
    "dashboard#services",
    "documents?upload=1",
    "documents",
    "applications",
    "assistant",
  ];
  const issues = [
    ...requests.map((r) => [
      t("Department request", "துறைக் கோரிக்கை"),
      r.reason,
      apps.find((a) => a.id === r.aid)!.ref,
      path + "applications/" + r.aid + "#responses",
    ]),
    ...docs
      .filter(
        (d) =>
          d.grade === "low" ||
          ["FAILED", "PARTIALLY_COMPLETED"].includes(d.state),
      )
      .map((d) => [
        t("Check readability", "தெளிவைச் சரிபார்க்கவும்"),
        t(
          "Review the original or add a clearer copy.",
          "அசலைப் பார்க்கவும் அல்லது தெளிவான நகலைச் சேர்க்கவும்.",
        ),
        d.name,
        path + "documents?doc=" + d.id,
      ]),
    ...apps
      .filter((a) => a.missing && !a.submitted)
      .map((a) => [
        t("Reported missing records", "விடுபட்ட பதிவுகள்"),
        service(a.service, ta) + " · " + a.missing,
        t("Draft", "வரைவு"),
        path + "applications/" + a.id,
      ]),
  ];
  return (
    <main className="ui6 pad6 stack6">
      {demo && <p>{t("Fictional demo records", "கற்பனைப் பதிவுகள்")}</p>}
      <section className="hello6">
        <div>
          <h1>
            {t("Vanakkam, ", "வணக்கம், ")}
            {user.name.split(" ")[0]}!
          </h1>
          <p>
            {t(
              "Manage your land records, track your requests and get assistance from Nizha AI.",
              "நிலப் பதிவுகளை நிர்வகிக்கவும், விண்ணப்பங்களைக் கண்காணிக்கவும், நிழா AI உதவியைப் பெறவும்.",
            )}
          </p>
          <div className="row6">
            <Link className="btn6 blue6" href="#services">
              <Plus size={18} />
              {t("New Request", "புதிய கோரிக்கை")}
            </Link>
            <Link className="btn6" href={path + "assistant"}>
              <Sparkles size={17} />
              {t("Ask Nizha AI", "நிழா AI உதவி")}
            </Link>
          </div>
        </div>
        <Image priority src="/family.png" width={415} height={276} alt="" />
      </section>
      <div className="stats6">
        {[LandPlot, ClipboardList, FolderOpen, CircleAlert].map((I, i) => (
          <Link
            key={i}
            className="box6"
            href={
              path +
              ["properties", "applications?active=1", "documents", "actions"][i]
            }
          >
            <span className={"icon6 " + ["green6", "", "purple6", "amber6"][i]}>
              <I />
            </span>
            <div>
              <strong>{stats[i]}</strong>
              <p>
                {tr(
                  [
                    "My Properties|எனது சொத்துகள்",
                    "Active Applications|செயலில் உள்ள விண்ணப்பங்கள்",
                    "Saved Documents|சேமித்த ஆவணங்கள்",
                    "Action Required|நடவடிக்கை தேவை",
                  ][i],
                  ta,
                )}
              </p>
            </div>
            <ChevronRight size={17} />
          </Link>
        ))}
      </div>
      <div className="cols6">
        <Actions short />
        <section className="box6">
          <h2>{t("Quick Actions", "விரைவுச் செயல்கள்")}</h2>
          <div className="quick6">
            {[LandPlot, FilePlus2, Upload, FileSearch, Route, Sparkles].map(
              (I, i) => (
                <Link href={path + quick[i]} key={i}>
                  <I size={21} />
                  {tr(
                    [
                      "Add Property|சொத்து சேர்க்க",
                      "Start New Request|புதிய கோரிக்கை",
                      "Upload Document|ஆவணம் சேர்க்க",
                      "Understand a Document|ஆவண விளக்கம்",
                      "Track Application|நிலை அறிய",
                      "Ask Nizha AI|நிழா AI உதவி",
                    ][i],
                    ta,
                  )}
                </Link>
              ),
            )}
          </div>
        </section>
      </div>
      <div className="cols6">
        <section className="box6">
          <div className="between6">
            <h2>{t("Recent Activity", "சமீபத்திய செயல்பாடுகள்")}</h2>
            <Link href={path + "notifications"}>
              {t("View all", "அனைத்தும்")} <ArrowRight size={16} />
            </Link>
          </div>
          {notices.slice(0, 4).map((n) => (
            <Link className="item6" key={n.id} href={target(n, data)}>
              <Clock3 size={17} />
              <div>
                {tr(words[n.event] || n.event, ta)} ·{" "}
                {apps.find((a) => a.id === n.aid)?.ref ||
                  docs.find((d) => d.id === n.target)?.name ||
                  properties.find((p) => p.id === n.target)?.name ||
                  user.name}
                {n.detail && <p>{n.detail}</p>}
                <p>{when(n.at, ta)}</p>
              </div>
            </Link>
          ))}
          {!notices.length && (
            <p>
              {t("Your updates will appear here.", "புதுப்பிப்புகள் இங்கு தோன்றும்.")}
            </p>
          )}
        </section>
        <section className="box6 insight6">
          <h2>
            <Sparkles size={20} /> {t("Nizha AI Insights", "நிழா AI குறிப்புகள்")}
          </h2>
          {issues.slice(0, 4).map(([title, reason, source, url], i) => (
            <Link className="item6" key={i} href={url}>
              <div>
                {title}
                <p>{reason}</p>
                <small>
                  {source} · {t("Review", "பார்க்க")}
                </small>
              </div>
              <ChevronRight />
            </Link>
          ))}
          {!issues.length && (
            <p>
              {t(
                "Analyze a land record to check its readability and review supporting evidence.",
                "ஆவணத்தின் தெளிவையும் ஆதாரங்களையும் சரிபார்க்க நிலப் பதிவை ஆய்வு செய்யவும்.",
              )}
            </p>
          )}
          <Link href={path + "assistant"}>
            {t("Open Nizha AI", "நிழா AI திறக்க")} <ArrowRight size={16} />
          </Link>
        </section>
      </div>
      <Services choose={(s) => location.assign(s.workflowRoute)} />
    </main>
  );
}
export function Applications() {
  const { ta, t } = useLanguage(),
    {
      data: { apps, properties },
      act,
    } = useHub(),
    [q, set] = useState(""),
    [state, filter] = useState(
      useSearchParams().get("active") === "1" ? "active" : "",
    ),
    [order, sort] = useState("updated"),
    [max, more] = useState(15);
  const list = apps
    .filter(
      (a) =>
        (!state ||
          (state === "active"
            ? a.submitted && !["REPORT_READY", "CLOSED"].includes(a.status)
            : state === "CLOSED"
              ? ["CLOSED", "REPORT_READY"].includes(a.status)
              : a.status === state)) &&
        [
          a.ref,
          service(a.service, true),
          service(a.service, false),
          a.place?.survey,
          a.place?.village,
          properties.find((p) => p.id === a.place?.id)?.name,
        ]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .sort((a, b) =>
      order === "status"
        ? a.status.localeCompare(b.status)
        : order === "submitted"
          ? b.submitted - a.submitted
          : b.updated - a.updated,
    );
  return (
    <div className="ui6 stack6">
      <div className="between6">
        <h1>{t("My Applications", "எனது விண்ணப்பங்கள்")}</h1>
        <Link className="btn6 blue6" href={path + "dashboard#services"}>
          <Plus />
          {t("New Request", "புதிய கோரிக்கை")}
        </Link>
      </div>
      <div className="box6">
        <div className="tabs6">
          {[
            "",
            "DRAFT",
            "SUBMITTED",
            "UNDER_REVIEW",
            "MORE_INFORMATION_REQUIRED",
            "CLOSED",
            "active",
          ].map((k, i) => (
            <button
              key={k}
              aria-pressed={k === state}
              onClick={() => filter(k)}
            >
              {tr(
                [
                  "All|அனைத்தும்",
                  "Drafts|வரைவுகள்",
                  status.SUBMITTED,
                  status.UNDER_REVIEW,
                  "Action Required|நடவடிக்கை தேவை",
                  "Completed|முடிந்தவை",
                  "Active|செயலில்",
                ][i],
                ta,
              )}
            </button>
          ))}
        </div>
        <div className="row6">
          <input
            type="search"
            placeholder={t("Search applications", "விண்ணப்பம் தேடுக")}
            value={q}
            onChange={(e) => set(e.target.value)}
          />
          <select
            aria-label={t("Sort", "வரிசை")}
            onChange={(e) => sort(e.target.value)}
          >
            <option value="updated">
              {t("Recently updated", "சமீபத்தியவை")}
            </option>
            <option value="submitted">
              {t("Submission date", "சமர்ப்பித்த தேதி")}
            </option>
            <option value="status">{t("Status", "நிலை")}</option>
          </select>
        </div>
        {!list.length && (
          <p className="empty6">
            {t(
              "No applications here. Try another filter or start a new request.",
              "விண்ணப்பம் இல்லை. வேறு வகையைத் தேர்ந்தெடுக்கவும்.",
            )}
          </p>
        )}
        {list.slice(0, max).map((a) => (
          <div className="item6" key={a.id}>
            <div>
              <small>{a.ref || tr(status.DRAFT, ta)}</small>
              <h3>{service(a.service, ta)}</h3>
              <p>
                {[
                  properties.find((p) => p.id === a.place?.id)?.name,
                  a.place?.village,
                  a.place?.survey,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <small>
                {t("Updated", "மாற்றியது")} {when(a.updated, ta)}{" "}
                {a.submitted &&
                  t(" · Submitted ", " · சமர்ப்பித்தது ") + when(a.submitted, ta)}
              </small>
            </div>
            <span className="pill6">{tr(status[a.status], ta)}</span>
            <Link
              className="btn6"
              href={
                path +
                "applications/" +
                a.id +
                (a.status === "MORE_INFORMATION_REQUIRED" ? "#responses" : "")
              }
            >
              {!a.submitted
                ? t("Continue draft", "வரைவைத் தொடர்க")
                : a.status === "MORE_INFORMATION_REQUIRED"
                  ? t("Respond", "பதிலளி")
                  : t("View application", "பார்க்க")}
            </Link>
            {!a.submitted && (
              <button
                aria-label={t("Delete draft", "வரைவை நீக்கு")}
                onClick={() =>
                  confirm(
                    t(
                      "Delete draft? Uploaded documents stay in your vault.",
                      "வரைவை நீக்கவா? ஆவணங்கள் காப்பகத்தில் இருக்கும்.",
                    ),
                  ) && act({ action: "deleteDraft", id: a.id })
                }
              >
                <Trash2 size={18} />
              </button>
            )}
          </div>
        ))}
        {max < list.length && (
          <button onClick={() => more(max + 15)}>{t("More", "மேலும்")}</button>
        )}
      </div>
    </div>
  );
}
