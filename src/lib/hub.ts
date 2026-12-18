import { stored, familyChanged } from "./ledger9";
import { validateFamily } from "./kin9";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { one, run, transaction } from "./db";
import { owner } from "./properties";
import { authorized, event, listing, library, entry } from "./applications";
import { all, pack, unpack, latest } from "./jobs";
import { details, type Account } from "./validation";
import { reference } from "./property";
import { labels, tr, status, formSchema, type Form } from "./requests";
import { ask, type Record5 } from "./intelligence";
import { findService } from "@/config/services";
import { convert, units, type Unit } from "./land-area";

const str = (v: unknown) => String(v ?? "");
const parse = (v: unknown) => JSON.parse(str(v) || "null");
const clean = z.string().trim().max(1200);
const required = clean.min(1);
const prefs = z.object({
  quiet: z.boolean(),
  external: z.boolean(),
  investigationAI: z.boolean().optional(),
  large: z.boolean(),
  contrast: z.boolean(),
  motion: z.boolean(),
  voice: z.boolean(),
  mini: z.boolean(),
});
export function preferences(uid: number) {
  const saved = prefs.parse(
    parse(
      one("SELECT prefs FROM citizen_preferences WHERE uid=?", uid)?.prefs,
    ) || {
      quiet: false,
      external: false,
      large: false,
      contrast: false,
      motion: false,
      voice: true,
      mini: false,
    },
  );
  return { ...saved, investigationAI: saved.investigationAI ?? false };
}
export type Question = {
  id: string;
  aid: string;
  kind: string;
  category: string;
  reason: string;
  instructions: string;
  priority: string;
  deadline: string;
  created: number;
  at: number;
  mode: string;
  answer: string;
  doc: string;
  accepted: number;
  previous: string;
};
export function questions(uid: number, aid = "", pending = false) {
  return all(
    `SELECT q.id,q.aid,q.kind,q.category,q.reason,q.instructions,q.priority,q.deadline,q.created,q.accepted,q.previous,r.at,r.mode,r.answer,r.doc FROM information_requests q JOIN applications a ON q.aid=a.id LEFT JOIN information_responses r ON q.id=r.question WHERE a.uid=? AND (?='' OR q.aid=?) AND (?=0 OR r.at IS NULL) ORDER BY q.created DESC`,
    uid,
    aid,
    aid,
    +pending,
  ).map(
    (r) =>
      ({
        ...r,
        answer: r.answer ? String(unpack(uid, r.answer)) : "",
      }) as Question,
  );
}
function publish(
  user: Account,
  aid: string,
  uid: number,
  kind: string,
  key: string,
) {
  const now = Date.now();
  run("UPDATE applications SET status=?,updated=? WHERE id=?", kind, now, aid);
  event(aid, kind, user);
  run(
    "INSERT INTO notifications(uid,aid,event,at,dedup) VALUES(?,?,?,?,?)",
    uid,
    aid,
    kind,
    now,
    key,
  );
}
const review = z.object({
  action: z.enum(["request", "respond", "accept", "publish"]),
  aid: z.uuid(),
  id: z.uuid(),
  kind: clean.default(""),
  category: clean.default("other"),
  reason: clean.default(""),
  instructions: clean.default(""),
  priority: z
    .enum(["URGENT", "HIGH", "NORMAL", "INFORMATION"])
    .default("NORMAL"),
  deadline: z.union([z.literal(""), z.iso.date()]).default(""),
  doc: z.uuid().or(z.literal("")).default(""),
  mode: z
    .enum(["written", "document", "unavailable", "assistance"])
    .default("written"),
  answer: clean.default(""),
  previous: z.uuid().or(z.literal("")).default(""),
});
export function communicate(user: Account, input: unknown) {
  return transaction(() => reviewChange(user, input));
}
export function reviewChange(user: Account, input: unknown) {
  const x = review.parse(input);
  const a = authorized(user, x.aid);
  if (
    !a ||
    !a.submitted ||
    !["UNDER_REVIEW", "MORE_INFORMATION_REQUIRED"].includes(str(a.status))
  )
    throw Error();
  const uid = Number(a.uid),
    now = Date.now(),
    qs = questions(uid, x.aid),
    q = qs.find((r) => r.id === x.id);
  if (x.action === "respond") {
    if (
      owner(user) !== uid ||
      !q ||
      q.at ||
      (!x.answer && !x.doc && x.mode !== "assistance") ||
      (x.mode === "document" && !x.doc)
    )
      throw Error();
    if (x.doc) {
      if (!library(uid, "").some((d) => d.id === x.doc)) throw Error();
      run(
        "INSERT OR IGNORE INTO application_documents VALUES(?,?,?)",
        x.aid,
        x.doc,
        q.category,
      );
    }
    run(
      "INSERT INTO information_responses VALUES(?,?,?,?,?)",
      q.id,
      x.mode,
      pack(uid, x.answer),
      x.doc || null,
      now,
    );
    event(x.aid, "RESPONDED", user, x.doc || null);
    run(
      "INSERT INTO notifications(uid,aid,event,at,dedup) SELECT d.uid,?,'RESPONDED',?,? FROM department_profiles d WHERE d.login=?",
      x.aid,
      now,
      q.id,
      qReviewer(x.aid),
    );
    const pending = qs.some((v) => !v.at && v.id !== q.id);
    run(
      "UPDATE applications SET updated=?,status=? WHERE id=?",
      now,
      pending ? "MORE_INFORMATION_REQUIRED" : "UNDER_REVIEW",
      x.aid,
    );
    if (!pending) event(x.aid, "UNDER_REVIEW", user);
  } else {
    if (user.role !== "department" || qReviewer(x.aid) !== user.reference)
      throw Error();
    if (x.action === "request") {
      if (
        ![
          "additional",
          "clearer",
          "missing",
          "name",
          "survey",
          "relationship",
          "other",
        ].includes(x.kind) ||
        !Object.hasOwn(labels, x.category) ||
        !x.reason ||
        !x.instructions ||
        qs.some(
          (v) =>
            !v.at &&
            v.kind === x.kind &&
            v.category === x.category &&
            v.reason.toLowerCase() === x.reason.toLowerCase(),
        )
      )
        throw Error();
      if (x.previous) {
        if (!qs.some((v) => v.id === x.previous && v.at && !v.accepted))
          throw Error();
        run(
          "UPDATE information_requests SET accepted=-1 WHERE id=?",
          x.previous,
        );
      }
      run(
        "INSERT INTO information_requests VALUES(?,?,?,?,?,?,?,?,?,?,NULL,?)",
        x.id,
        x.aid,
        x.kind,
        x.category,
        x.reason,
        x.instructions,
        x.deadline,
        x.priority,
        now,
        user.reference,
        x.previous || null,
      );
      publish(user, x.aid, uid, "MORE_INFORMATION_REQUIRED", x.id);
    } else if (x.action === "accept") {
      if (!q?.at || q.accepted) throw Error();
      run("UPDATE information_requests SET accepted=? WHERE id=?", now, x.id);
      event(x.aid, "ACCEPTED", user);
      run(
        "INSERT INTO notifications(uid,aid,event,at,dedup) VALUES(?,?,'ACCEPTED',?,?)",
        uid,
        x.aid,
        now,
        "accepted" + x.id,
      );
      run("UPDATE applications SET updated=? WHERE id=?", now, x.aid);
    } else {
      if (
        one(
          "SELECT 1 FROM investigations WHERE aid=? UNION ALL SELECT 1 FROM land_events WHERE aid=? UNION ALL SELECT 1 FROM land_visits WHERE aid=? LIMIT 1",
          x.aid,
          x.aid,
          x.aid,
        )
      )
        throw Error("Use reviewed publication");
      if (!x.answer || qs.some((v) => !v.accepted)) throw Error();
      run(
        "INSERT INTO report_publications VALUES(?,?,?)",
        x.aid,
        pack(uid, x.answer),
        now,
      );
      publish(user, x.aid, uid, "REPORT_READY", "report" + x.aid);
    }
  }
  return { ok: true };
}
function qReviewer(aid: string) {
  return str(
    one("SELECT reviewer FROM review_queue WHERE aid=?", aid)?.reviewer,
  );
}
export function communication(user: Account, aid: string) {
  const app = authorized(user, aid);
  if (!app?.submitted) throw Error();
  const uid = Number(app.uid),
    r = one(
      "SELECT * FROM report_publications WHERE aid=? AND published IS NOT NULL",
      aid,
    );
  return {
    questions: questions(uid, aid),
    docs:
      user.role === "citizen"
        ? library(uid, "").map((d) => ({ name: d.name, id: d.id }))
        : [],
    report: r
      ? { text: str(unpack(uid, r.body)), at: Number(r.published) }
      : null,
  };
}
export function counters(uid: number) {
  const r = one(
    `SELECT (SELECT count(*) FROM notifications WHERE uid=? AND seen=0) unread,
(SELECT count(*) FROM applications WHERE uid=? AND status='DRAFT')+(SELECT count(*) FROM properties WHERE uid=? AND state='draft')+(SELECT count(*) FROM information_requests q JOIN applications a ON a.id=q.aid WHERE a.uid=? AND NOT EXISTS(SELECT 1 FROM information_responses WHERE question=q.id)) tasks`,
    uid,
    uid,
    uid,
    uid,
  )!;
  return { unread: Number(r.unread), tasks: Number(r.tasks) };
}
export function inbox(
  uid: number,
  page = 0,
  kind = "",
  only = false,
  size = 25,
) {
  return all(
    "SELECT rowid id,aid,event,at,seen,target,(SELECT instructions FROM information_requests WHERE id=notifications.dedup AND aid=notifications.aid) detail FROM notifications WHERE uid=? AND (?='' OR event=?) AND (?=0 OR seen=0) ORDER BY at DESC,rowid DESC LIMIT ? OFFSET ?",
    uid,
    kind,
    kind,
    Number(only),
    size,
    page * size,
  ) as {
    id: number;
    aid: string;
    event: string;
    at: number;
    seen: number;
    target: string;
    detail: string;
  }[];
}
export function hub(user: Account, section: string) {
  const uid = owner(user);
  const properties = all(
    "SELECT id,seq,details,state,updated,step,(SELECT min(at) FROM property_events WHERE pid=properties.id) created FROM properties WHERE uid=? AND state!='archived' ORDER BY updated DESC",
    uid,
  ).map((r) => {
    const d = parse(r.details);
    return {
      id: str(r.id),
      name: str(d.nickname) || "ENT-PRP-" + str(r.seq).padStart(6, "0"),
      survey: reference(d),
      location: [d.village, d.taluk, d.district].filter(Boolean).join(", "),
      state: str(r.state),
      updated: Number(r.updated),
      step: Number(r.step),
      created: Number(r.created || r.updated),
    };
  });
  const apps = listing(user);
  const requests = questions(uid, "", true);
  const linked = all(
    "SELECT doc,aid FROM application_documents JOIN applications ON applications.id=aid WHERE uid=?",
    uid,
  );
  const linksByDocument = new Map<string, Set<string>>();
  for (const link of linked) {
    const key = str(link.doc);
    if (!linksByDocument.has(key)) linksByDocument.set(key, new Set());
    linksByDocument.get(key)!.add(str(link.aid));
  }
  const docs = all(
    `WITH files AS (SELECT id,name,kind,size,quality,created,pid,previous,origin,mime,1 removable FROM evidence WHERE uid=? UNION ALL SELECT id,coalesce(filename,kind),kind,length(bytes)-28*sealed,quality,created,pid,NULL,NULL,mime,0 FROM property_documents WHERE active=1 AND uid=?)
SELECT f.*,v.label,v.pid linked,p.state,p.updated FROM files f LEFT JOIN vault_labels v ON v.doc=f.id AND v.uid=? LEFT JOIN processing p ON p.id=(SELECT id FROM processing WHERE uid=? AND doc=f.id ORDER BY updated DESC,rowid DESC LIMIT 1) ORDER BY created DESC`,
    uid,
    uid,
    uid,
    uid,
  ).map((d) => ({
    id: str(d.id),
    name: str(d.label || d.name),
    kind: str(d.kind),
    size: Number(d.size),
    grade: str(parse(d.quality)?.grade),
    at: Number(d.created),
    pid: str(d.linked || d.pid),
    previous: str(d.previous),
    state: str(d.state) || "NEW",
    updated: Number(d.updated),
    removable: !!d.removable,
    apps: Array.from(linksByDocument.get(str(d.id)) || []),
  }));
  const notices = inbox(
    uid,
    0,
    "",
    false,
    section === "notifications" ? 25 : 6,
  );
  const profile = one(
    "SELECT mobile,email,last_login FROM users WHERE id=?",
    uid,
  )!;
  const family: Member[] = [];
  if (section === "family") {
    for (const row of all(
      "SELECT details FROM citizen_family WHERE uid=?",
      uid,
    ))
      family.push(unpack(uid, row.details));
    for (const row of all(
      "SELECT id,form,pid FROM applications WHERE uid=?",
      uid,
    )) {
      (parse(row.form) as Form).people.forEach((p, i) => {
        const id = row.id + "-" + i;
        if (p.name && !family.some((f) => f.id === id))
          family.push({
            id,
            name: p.name,
            relation: p.relation || "",
            living: p.life || p.living || "",
            residence: p.residence || "",
            participation: p.participation || "",
            notes: p.evidence || "",
            pid: str(row.pid),
            doc: "",
          });
      });
    }
  }
  const reports = all(
    "SELECT aid,published FROM report_publications JOIN applications ON applications.id=aid WHERE uid=? AND published IS NOT NULL",
    uid,
  ) as { aid: string; published: number }[];
  const chats =
    section === "assistant"
      ? all(
          "SELECT content FROM citizen_chats WHERE uid=? ORDER BY rowid DESC LIMIT 100",
          uid,
        )
          .reverse()
          .map((r) => unpack(uid, r.content) as Message)
      : [];
  const activity =
    section === "properties"
      ? (all(
          "SELECT pid,event,at FROM property_events JOIN properties ON pid=properties.id WHERE uid=? ORDER BY at DESC",
          uid,
        ) as { pid: string; event: string; at: number }[])
      : [];
  return {
    user,
    properties,
    apps,
    docs,
    requests,
    notices,
    noticeKinds:
      section === "notifications"
        ? all("SELECT DISTINCT event FROM notifications WHERE uid=?", uid).map(
            (r) => str(r.event),
          )
        : [],
    profile: {
      email: str(profile.email),
      mobile: str(profile.mobile),
      login: Number(profile.last_login),
    },
    family,
    reports,
    chats,
    activity,
    prefs: preferences(uid),
    ...counters(uid),
  };
}
export type Data = ReturnType<typeof hub>;
const member = z.object({
  parents: z.array(required).max(8).optional(),
  partners: z.array(required).max(8).optional(),
  evidence: clean.optional(),
  objection: clean.optional(),
  remove: z.boolean().optional(),
  id: required,
  name: required,
  relation: required,
  living: clean,
  residence: clean,
  participation: clean,
  notes: clean,
  pid: clean,
  doc: clean,
});
export type Member = z.infer<typeof member>;
export type Message = {
  id: string;
  question: string;
  answer: string;
  links: { href: string; text: string }[];
  docs: string[];
  pid: string;
  aid: string;
};
function chat(user: Account, body: unknown) {
  const x = z
    .object({
      id: z.uuid(),
      question: required,
      docs: z.array(z.uuid()).max(4),
      pid: clean,
      aid: clean,
      ta: z.boolean(),
    })
    .parse(body);
  const uid = owner(user),
    data = hub(user, "chat"),
    t = (e: string, a: string) => (x.ta ? a : e);
  if (
    (x.pid && !data.properties.some((p) => p.id === x.pid)) ||
    (x.aid && !data.apps.some((a) => a.id === x.aid))
  )
    throw Error();
  const selected = x.docs.map((id) => {
    const d = data.docs.find((d) => d.id === id);
    if (!d) throw Error();
    return d;
  });
  const links: Message["links"] = [],
    q = x.question.toLowerCase(),
    parts: string[] = [];
  const properties = data.properties.filter((p) => !x.pid || p.id === x.pid);
  const apps = data.apps.filter(
    (a) => (!x.aid || x.aid === a.id) && (!x.pid || x.pid === a.place?.id),
  );
  const docs = data.docs.filter(
    (d) => (!x.pid || d.pid === x.pid) && (!x.aid || d.apps.includes(x.aid)),
  );
  const add = (href: string, text: string) =>
    links.push({ href: "/citizen/" + href, text });
  const amounts = q.match(
    /(\d+(?:\.\d+)?)\s*(acres|cents|hectares|ares|ft2|m2|grounds|yd2)\s+(?:to|in)\s+(\w+)/,
  );
  if (amounts && units.includes(amounts[3] as Unit))
    parts.push(
      String(+convert(amounts[1], amounts[2], amounts[3] as Unit).toFixed(5)) +
        " " +
        amounts[3],
    );
  else if (/report|அறிக்கை/.test(q)) {
    for (const r of data.reports.filter((r) =>
      apps.some((a) => a.id === r.aid),
    )) {
      parts.push(str(apps.find((a) => a.id === r.aid)?.ref));
      add("reports", t("Published report", "வெளியான அறிக்கை"));
    }
  } else if (
    /missing|request.*document|pending|next|தேவை|நிலுவை|அடுத்து/.test(q)
  ) {
    for (const a of apps) {
      const pending = data.requests.filter((r) => r.aid === a.id);
      const missing = Object.keys(
        (
          parse(
            one("SELECT form FROM applications WHERE uid=? AND id=?", uid, a.id)
              ?.form,
          ) as Form
        ).missing,
      );
      if (pending.length || missing.length || !a.submitted) {
        parts.push(
          [
            a.ref || tr(status.DRAFT, x.ta),
            ...pending.map((r) => r.instructions),
            ...missing.map((k) => tr(labels[k], x.ta)),
            ...(!a.submitted ? [t("Continue draft", "வரைவைத் தொடர்க")] : []),
          ].join(" · "),
        );
        add(
          "applications/" + a.id + (pending.length ? "#responses" : ""),
          a.ref || tr(status.DRAFT, x.ta),
        );
      }
    }
    if (!x.aid)
      for (const p of properties.filter((p) => p.state === "draft")) {
        parts.push(p.name);
        add("properties/" + p.id + "/edit", p.name);
      }
  } else if (/status|application|விண்ணப்ப/.test(q)) {
    for (const a of apps.filter(
      (a) =>
        !/inheritance|வாரிச/.test(q) || a.service === "inheritance-name-update",
    )) {
      const s = findService(a.service)!;
      parts.push(
        [a.ref, x.ta ? s.ta : s.title, tr(status[a.status], x.ta)]
          .filter(Boolean)
          .join(" · "),
      );
      add("applications/" + a.id, a.ref || tr(status.DRAFT, x.ta));
    }
  } else if (/propert|சொத்த/.test(q)) {
    parts.push(t("Properties", "சொத்துகள்") + " · " + properties.length);
    for (const p of properties) {
      parts.push([p.name, p.survey, p.location].join(" · "));
      add("properties/" + p.id + (p.state === "draft" ? "/edit" : ""), p.name);
    }
  } else if (/clearer|readab|தெளிவ|list document|how many doc/.test(q)) {
    const list = docs.filter(
      (d) =>
        /list|how many/.test(q) ||
        d.grade === "low" ||
        ["PARTIALLY_COMPLETED", "FAILED"].includes(d.state),
    );
    parts.push(
      t("Matching documents", "பொருந்தும் ஆவணங்கள்") + " · " + list.length,
    );
    for (const d of list) {
      parts.push(d.name);
      add("documents?doc=" + d.id, d.name);
    }
  } else {
    const subset = selected.length
      ? selected
      : docs
          .filter((d) =>
            /patta|பட்டா/.test(q)
              ? d.kind === "Patta" ||
                (/compare|ஒப்பிட/.test(q) && d.kind === "sale")
              : docs.length === 1,
          )
          .slice(0, 4);
    const records = subset.map((d) => {
      const job = str(latest(uid, d.id)?.id);
      return {
        ...d,
        total: 0,
        job,
        log: [],
        notes: all(
          "SELECT * FROM annotations WHERE doc=? AND uid=? AND scope=? AND status='accepted'",
          d.id,
          uid,
          x.aid || (x.pid ? "p:" + x.pid : "vault"),
        ).map((n) => ({ ...n, ...unpack(uid, n.payload) })),
        pages: all(
          "SELECT result FROM analysis_pages WHERE job=? ORDER BY page",
          job,
        ).map((p) => unpack(uid, p.result)),
      } as Record5;
    });
    if (records.length) {
      const result = ask(
        records,
        x.question.replace(/எவ்வளவு நிலம்/g, "பரப்பளவு"),
        x.ta,
      );
      parts.push(result.answer);
      for (const r of result.refs.slice(0, 20))
        links.push({
          href: "/intelligence?scope=vault&doc=" + r.doc,
          text:
            r.name + " · " + t("Page", "பக்கம்") + " " + r.page + " · " + r.quote,
        });
    } else
      parts.push(
        t(
          "Select a relevant document to check its contents.",
          "ஆய்வு செய்ய ஆவணத்தைத் தேர்ந்தெடுக்கவும்.",
        ),
      );
  }
  const msg: Message = {
    ...x,
    links,
    answer:
      parts.join("\n") ||
      t("No matching information is available.", "பொருந்தும் தகவல் இல்லை."),
  };
  run(
    "INSERT INTO citizen_chats VALUES(?,?,?,?)",
    uid,
    x.id,
    Date.now(),
    pack(uid, msg),
  );
  return msg;
}
export function update(user: Account, input: unknown, token: string) {
  const uid = owner(user),
    x = z
      .object({
        action: required,
        id: clean.default(""),
        pid: clean.default(""),
        aid: clean.default(""),
        label: clean.default(""),
        prefs: prefs.partial().optional(),
        member: member.optional(),
      })
      .parse(input);
  const id = x.id;
  if (x.action === "chat") return chat(user, input);
  return transaction(() => {
    if (x.action === "read") {
      if (
        !run(
          "UPDATE notifications SET seen=1 WHERE uid=? AND (?='' OR rowid=?)",
          uid,
          id,
          id,
        ).changes &&
        id
      )
        throw Error();
    } else if (x.action === "prefs" && x.prefs) {
      run(
        "INSERT OR REPLACE INTO citizen_preferences VALUES(?,?)",
        uid,
        JSON.stringify({ ...preferences(uid), ...x.prefs }),
      );
    } else if (x.action === "profile") {
      const p = details.omit({ consent: true }).parse(input);
      run(
        "UPDATE citizen_profiles SET name=?,district=?,language=? WHERE uid=?",
        p.name,
        p.district,
        p.language,
        uid,
      );
      run(
        "UPDATE users SET email=?,updated=? WHERE id=?",
        p.email,
        Date.now(),
        uid,
      );
    } else if (x.action === "logoutOthers")
      run("DELETE FROM sessions WHERE uid=? AND token!=?", uid, token);
    else if (x.action === "deleteDraft") {
      if (
        !one(
          "SELECT id FROM applications WHERE uid=? AND id=? AND status='DRAFT' AND submitted IS NULL",
          uid,
          id,
        )
      )
        throw Error();
      run("UPDATE evidence SET origin=NULL WHERE origin=? AND uid=?", id, uid);
      for (const table of [
        "application_documents",
        "application_events",
        "notifications",
      ])
        run("DELETE FROM " + table + " WHERE aid=?", id);
      run("DELETE FROM discussions WHERE scope=? AND actor=?", id, uid);
      run("DELETE FROM applications WHERE id=? AND uid=?", id, uid);
    } else {
      const docs = library(uid, "");
      const pid = x.member?.pid || x.pid;
      if (
        pid &&
        !one(
          "SELECT id FROM properties WHERE uid=? AND id=? AND state='saved'",
          uid,
          pid,
        )
      )
        throw Error();
      if (x.action === "family" && x.member) {
        const f = x.member;
        const rows = stored(uid),
          prior = rows.find((r) => r.id === f.id);
        const next = rows.filter((r) => r.id !== f.id);
        if (!f.remove) next.push(f);
        validateFamily(next);
        if (f.remove) {
          if (!prior) throw Error();
          run("DELETE FROM citizen_family WHERE uid=? AND id=?", uid, f.id);
          familyChanged(uid, prior.pid || "", user.reference);
          return { ok: true };
        }
        if (f.doc && !docs.some((d) => d.id === f.doc)) throw Error();
        if (
          !run(
            "INSERT INTO citizen_family VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET details=excluded.details,doc=excluded.doc WHERE uid=excluded.uid",
            uid,
            f.id,
            pack(uid, f),
            f.doc,
          ).changes
        )
          throw Error();
        familyChanged(uid, f.pid, user.reference);
        if (prior?.pid && prior.pid !== f.pid)
          familyChanged(uid, prior.pid, user.reference);
      } else {
        const d = docs.find((d) => d.id === id);
        if (!d) throw Error();
        if (x.action === "remove") {
          if (
            one(
              "SELECT 1 FROM application_documents WHERE doc=? UNION ALL SELECT 1 FROM evidence WHERE previous=? UNION ALL SELECT 1 FROM citizen_family WHERE doc=? UNION ALL SELECT 1 FROM information_responses WHERE doc=? UNION ALL SELECT 1 FROM processing WHERE doc=? AND lease IS NOT NULL",
              id,
              id,
              id,
              id,
              id,
            )
          )
            throw Error();
          if (
            !run("DELETE FROM evidence WHERE id=? AND uid=?", id, uid).changes
          )
            throw Error();
          run("DELETE FROM annotations WHERE doc=? AND uid=?", id, uid);
          run("DELETE FROM processing WHERE doc=? AND uid=?", id, uid);
          run("DELETE FROM vault_labels WHERE doc=? AND uid=?", id, uid);
          run("DELETE FROM notifications WHERE uid=? AND target=?", uid, id);
        } else if (x.action === "label") {
          run(
            "INSERT OR REPLACE INTO vault_labels VALUES(?,?,?,?)",
            uid,
            id,
            x.label.slice(0, 180) || null,
            x.pid || null,
          );
        } else if (x.action === "link") {
          const a = authorized(user, x.aid);
          if (!a || a.status !== "DRAFT" || !Object.hasOwn(labels, d.kind))
            throw Error();
          const f = parse(a.form) as Form;
          if (!f.links.some((l) => l.id === id)) {
            f.links.push({
              id,
              kind: d.kind,
              label: d.name,
              year: "",
              date: "",
              survey: "",
              description: "",
            });
            formSchema.parse(f);
            run(
              "INSERT INTO application_documents VALUES(?,?,?)",
              x.aid,
              id,
              d.kind,
            );
            run(
              "UPDATE applications SET form=?,updated=?,version=version+1 WHERE id=?",
              JSON.stringify(f),
              Date.now(),
              x.aid,
            );
            event(x.aid, "link", user, id);
          }
        } else throw Error();
      }
    }
    return { ok: true };
  });
}
export function getReport(user: Account, id: string) {
  const uid = owner(user),
    a = entry(user, id);
  if (!a?.submitted) throw Error();
  return a;
}
