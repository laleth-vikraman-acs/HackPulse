import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { z } from "zod";
import { one, run, transaction } from "./db";
import { all, pack, unpack } from "./jobs";
import { seal } from "./seal";
import { event } from "./applications";
import { snapshot, scope, view, append } from "./work9";
import type { Account } from "./validation";
import type { Memory } from "./investigation/catalog";
import type { View, Piece } from "./types9";
const html = (s: unknown) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const lines = (ss: unknown[]) =>
  ss
    .filter(Boolean)
    .map((s) => "<p>" + html(s) + "</p>")
    .join("");
export function approval9(v: View, text: string) {
  return createHmac("sha256", process.env.AUTH_SECRET!)
    .update(JSON.stringify([v.revision, text]))
    .digest("hex");
}
const font = (family: string, part: string) =>
  readFileSync(
    "node_modules/@fontsource/" +
      family +
      "/files/" +
      family +
      "-" +
      part +
      "-400-normal.woff2",
  ).toString("base64");
function pedigree(v: View) {
  const people = v.people,
    by = new Map(people.map((p) => [p.id, p]));
  if (!people.length) return "";
  const levels = new Map<string, number>();
  function depth(id: string): number {
    if (levels.has(id)) return levels.get(id)!;
    levels.set(id, 0);
    const d =
      Math.max(
        -1,
        ...(by.get(id)?.parents || []).filter((key) => by.has(key)).map(depth),
      ) + 1;
    levels.set(id, d);
    return d;
  }
  const columns: number[] = [],
    coords = new Map(
      people.map((p) => {
        const y = depth(p.id),
          x = columns[y] || 0;
        columns[y] = x + 1;
        return [p.id, [x * 178 + 4, y * 85 + 8]];
      }),
    );
  let edges = "",
    nodes = "";
  for (const p of people) {
    const [x, y] = coords.get(p.id)!;
    for (const key of [...(p.parents || []), ...(p.partners || [])]) {
      const a = coords.get(key);
      if (!a) continue;
      const spouse = p.partners?.includes(key);
      edges +=
        '<path stroke="' +
        (spouse ? '#b05286" stroke-dasharray="4 4' : "#1a6490") +
        '" fill="none" d="M' +
        (a[0] + 78) +
        " " +
        (a[1] + 40) +
        " L" +
        (x + 78) +
        " " +
        y +
        '"/>';
    }
    nodes +=
      '<rect x="' +
      x +
      '" y="' +
      y +
      '" rx="7" width="156" height="42" fill="#e7f3ff" stroke="#3e67ae"/><text x="' +
      (x + 7) +
      '" y="' +
      (y + 17) +
      '" font-size="12">' +
      html(p.name.slice(0, 18)) +
      '</text><text x="' +
      (x + 7) +
      '" y="' +
      (y + 33) +
      '" font-size="10">' +
      html(p.relation.slice(0, 20)) +
      "</text>";
  }
  return (
    '<svg width="100%" style="max-height:580px" viewBox="0 0 ' +
    178 * Math.max(...columns) +
    " " +
    columns.length * 85 +
    '">' +
    edges +
    nodes +
    "</svg>"
  );
}
function map(pieces: Piece[]) {
  const points = pieces.flatMap((p) => p.shape || []);
  if (!points.length) return "";
  const x = points.map((p) => p[0]),
    y = points.map((p) => p[1]),
    left = Math.min(...x),
    top = Math.max(...y),
    scale = Math.min(
      550 / (Math.max(...x) - left),
      300 / (top - Math.min(...y)),
    );
  return (
    '<svg viewBox="0 0 610 360" width="100%">' +
    pieces
      .map(
        (p, i) =>
          '<polygon fill="' +
          ["#81acfa", "#5ecdb5", "#ffca77", "#d5adf8"][i % 4] +
          '" stroke="#1b3877" points="' +
          p.shape
            ?.map(([a, b]) =>
              [30 + (a - left) * scale, 30 + (top - b) * scale].join(","),
            )
            .join(" ") +
          '"/>',
      )
      .join("") +
    "</svg><small>↑ North · schematic from supplied vertices · no cadastral certification</small>"
  );
}
let rendering = false;
export async function render9(
  v: View,
  uid: number,
  kind: "plan" | "internal" | "citizen",
  text = "",
  seq = 0,
  ref = randomUUID() as string,
  at = Date.now(),
) {
  if (rendering) throw Error("PDF busy");
  const internal = kind === "internal",
    app = snapshot(uid, v.aid),
    version = v.reports.length + 1;
  const sections: { name: string; body: string }[] = [];
  function add(name: string, body: string) {
    if (body) sections.push({ name, body });
  }
  add(
    "Application / விண்ணப்பம்",
    lines([
      one("SELECT ref FROM applications WHERE id=?", v.aid)?.ref,
      app.profile.name,
      v.property,
      app.service,
    ]),
  );
  if (kind === "citizen") add("Approved review / ஆய்வறிக்கை", lines([text]));
  if (internal) {
    const r = one(
      "SELECT memory FROM investigations WHERE aid=? ORDER BY version DESC LIMIT 1",
      v.aid,
    );
    const m: Memory | undefined = r ? unpack(uid, r.memory) : undefined;
    add("Evidence / ஆதாரங்கள்", lines(v.docs.map((d) => d.name + " · " + d.id)));
    add(
      "Investigation · internal only",
      lines([
        m?.draft,
        m?.risk &&
          "Risk review · " + m.risk.classification + " " + m.risk.score,
        ...(m?.findings.map(
          (f) =>
            f.title +
            " — " +
            f.why +
            " · " +
            f.next +
            " " +
            f.refs.map((r) => r.doc + " p." + r.page).join(", "),
        ) || []),
      ]),
    );
    add(
      "Transactions",
      lines(
        m?.transactions.map((r) => [r.date, r.type, r.doc].join(" · ")) || [],
      ),
    );
    const actions = all(
      "SELECT subject,decision,payload FROM officer_actions WHERE aid=? ORDER BY seq DESC",
      v.aid,
    );
    add(
      "Review decisions / ஆய்வு முடிவுகள்",
      lines(
        actions.map((a) => {
          const note = unpack(uid, a.payload);
          return [
            m?.findings.find((f) => f.id === a.subject)?.title || a.subject,
            a.decision,
            note.reason,
            note.value,
          ]
            .filter(Boolean)
            .join(" · ");
        }),
      ),
    );
    const name = (id: string) => v.people.find((p) => p.id === id)?.name || "—";
    add(
      "Family / குடும்பம்",
      pedigree(v) +
        v.people
          .map(
            (p) =>
              '<div class="person">' +
              html(
                [
                  p.parents?.map(name).join(" + "),
                  p.name,
                  p.partners?.map(name).join(" + "),
                ]
                  .filter(Boolean)
                  .join(" → "),
              ) +
              lines([
                p.relation,
                p.evidence,
                p.participation,
                p.objection,
                p.review,
              ]) +
              "</div>",
          )
          .join(""),
    );
    add(
      "Participation and objections",
      lines(
        v.events
          .filter((e) => e.kind === "participation")
          .map((e) =>
            [e.data.person, e.data.choice, e.data.comment, e.data.hash].join(
              " · ",
            ),
          ),
      ),
    );
    const b = v.events.find((r) => r.kind === "boundary")?.data;
    add(
      "Survey / நில அளவை",
      lines([
        b?.boundary?.source,
        b?.boundary?.notes,
        b?.area && b.area.toFixed(2) + " m²",
        ...(m?.survey.map((f) => f.value + " · " + f.doc) || []),
      ]) +
        (b?.boundary?.shape
          ? map([{ name: "", area: 0, shape: b.boundary.shape }])
          : ""),
    );
    add(
      "Measurement comparison",
      v.measurements
        .map(
          (r) =>
            '<p style="color:' +
            (r.m2 && b?.area && Math.abs(r.m2 - b.area) > 0.01
              ? "#ab451b"
              : "#096552") +
            '">' +
            html(
              r.source +
                " · " +
                r.value +
                (r.m2 && b?.area
                  ? " Δ " + (b.area - r.m2).toFixed(2) + " m²"
                  : ""),
            ) +
            "</p>",
        )
        .join(""),
    );
    add(
      "Inspection / கள ஆய்வு",
      lines(
        v.events
          .filter((e) => e.data.visit)
          .map((e) =>
            [
              e.actor,
              new Date(e.at).toISOString(),
              e.data.visit?.state,
              e.data.visit?.measured,
              e.data.visit?.method,
              e.data.visit?.edges,
              e.data.visit?.neighbours,
              e.data.visit?.observation,
              e.data.visit?.discrepancy,
              e.data.hash,
            ]
              .filter(Boolean)
              .join(" · "),
          ),
      ),
    );
    add(
      "Recommendations / பரிந்துரைகள்",
      lines([...(m?.recommendations || []).map((r) => r.text), ...v.blockers]),
    );
  }
  if (kind !== "citizen") {
    const plans = v.events.filter(
      (e) => e.data.plan && (internal || e.seq === seq),
    );
    if (!internal && !plans.length) throw Error();
    for (const e of plans) {
      const r = e.data.proposal!,
        p = e.data.plan!;
      add(
        "Partition / பாகப்பிரிவு · " + p.name,
        map(r.pieces) +
          lines([
            v.events.find((x) => x.seq === p.geometry)?.data.boundary?.source,
            p.mode + " · " + p.angle + "° · " + r.total.toFixed(3) + " m²",
            ...r.pieces.map(
              (x) =>
                x.name +
                " · " +
                x.area.toFixed(3) +
                " m²" +
                (x.perimeter
                  ? " · perimeter " + x.perimeter.toFixed(2) + " m"
                  : ""),
            ),
            p.constraints,
            ...r.notes,
            "Planning simulation only. Official subdivision requires competent authority verification.",
          ]),
      );
    }
  }
  add(
    "Limitations / வரம்புகள்",
    lines([
      "Private review only. No legal title, certified survey or inheritance determination. GPS is not proof of a visit.",
      "இது அரசு சான்றிதழ் அல்ல.",
    ]),
  );
  const doc = `<!doctype html><meta charset=utf-8><style>
@font-face{font-family:English;src:url(data:font/woff2;base64,${font("noto-sans", "latin")})}
@font-face{font-family:Tamil;src:url(data:font/woff2;base64,${font("noto-sans-tamil", "tamil")})}
body{font:14px/1.8 English,Tamil,sans-serif;color:#25354e;overflow-wrap:anywhere}
header,nav{break-after:page}header{padding:65px 35px;background:#153785;color:white;border-top:12px solid #1ab897;min-height:660px}h1{font-size:34px;margin:100px 0 25px}h2{color:#174391;border-bottom:2px solid #31af9d;break-after:avoid}p{white-space:pre-wrap}svg,.person{break-inside:avoid}.person{background:#edf4fc;padding:10px;border-left:4px solid #159780;margin:8px}.person p{display:inline;margin:0 7px}
</style><header>e-Nizha_Thozhan <h1>${internal ? "Internal investigation" : kind === "plan" ? "Partition simulation" : "Citizen review"}<br>நில ஆய்வு</h1>${lines([v.property, ref, "Version " + version, new Date(at).toISOString()])}</header><nav><h2>Contents / உள்ளடக்கம்</h2>${lines(sections.map((s, i) => i + 1 + " · " + s.name))}</nav>${sections.map((s, i) => "<h2>" + (i + 1) + " · " + html(s.name) + "</h2>" + s.body).join("")}`;
  rendering = true;
  try {
    const browser = await chromium.launch({
      channel: "chrome",
      timeout: 20000,
    });
    try {
      const page = await browser.newPage({ javaScriptEnabled: false });
      await page.route("**/*", (route) => route.abort());
      await page.setContent(doc);
      await page.evaluate(() => document.fonts.ready.then(() => true));
      return await page.pdf({
        format: "A4",
        margin: { top: "18mm", bottom: "20mm", left: "17mm", right: "17mm" },
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate: "<span></span>",
        footerTemplate:
          '<div style="width:100%;text-align:center;font-size:9px">e-Nizha_Thozhan · ' +
          html(ref) +
          ' · <span class="pageNumber"></span> / <span class="totalPages"></span></div>',
      });
    } finally {
      await browser.close();
    }
  } finally {
    rendering = false;
  }
}
export async function release9(user: Account, before: View, input: unknown) {
  const x = z
    .object({
      text: z.string().trim().min(1).max(12000),
      approval: z.string(),
      checked: z.literal(true),
      approved: z.literal(true),
    })
    .parse(input);
  if (
    before.role !== "reviewer" ||
    before.blockers.length ||
    x.approval !== approval9(before, x.text) ||
    !["UNDER_REVIEW", "REPORT_READY"].includes(before.status)
  )
    throw Error();
  const { aid } = before,
    { uid } = scope(user, aid),
    id = randomUUID(),
    at = Date.now(),
    bytes = await render9(before, uid, "citizen", x.text, 0, id, at),
    hash = createHash("sha256").update(bytes).digest("hex"),
    encrypted = seal(bytes, uid, hash);
  transaction(() => {
    const v = view(user, aid);
    if (
      v.role !== "reviewer" ||
      v.revision !== before.revision ||
      v.blockers.length
    )
      throw Error();
    run(
      "INSERT INTO land_reports VALUES(?,?,?,?,?,?)",
      id,
      aid,
      v.reports.length + 1,
      at,
      hash,
      encrypted,
    );
    run(
      "INSERT OR REPLACE INTO report_publications VALUES(?,?,?)",
      aid,
      pack(uid, x.text),
      at,
    );
    run(
      "UPDATE applications SET status='REPORT_READY',updated=? WHERE id=?",
      at,
      aid,
    );
    event(aid, "REPORT_READY", user);
    run(
      "INSERT INTO notifications(uid,aid,event,at,dedup) VALUES(?,?,'REPORT_READY',?,?)",
      uid,
      aid,
      at,
      id,
    );
    append(
      user,
      v,
      "publication",
      { ref: id, hash, note: "Checklist confirmed and citizen text approved" },
      false,
    );
  });
}
