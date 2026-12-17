import { chromium } from "playwright";
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
const dir = ".data/fixtures/";
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 1550, height: 1050 } });
const en = [
  "PATTA",
  "Survey number: 125/2A",
  "Holder: R. Muthu",
  "Extent: 2.50 acres",
  "Village: Annur",
  "District: Coimbatore",
  "Date: 12-04-2024",
  "Interest: Full",
];
const ta = [
  "பட்டா",
  "புல எண்: 125/2A",
  "பெயர்: ரா. முத்து",
  "பரப்பளவு: 2.50 ஏக்கர்",
  "கிராமம்: அன்னூர்",
  "மாவட்டம்: கோயம்புத்தூர்",
];
const tests = [];
async function add(id, lines, kind, expected, modify, asPDF = false) {
  let pages = Array.isArray(lines[0]) ? lines : [lines];
  const filename = id + (asPDF ? ".pdf" : ".png");
  const pdf = await PDFDocument.create();
  for (const group of pages) {
    const rows = [...group, "FICTIONAL SAMPLE"];
    if (asPDF) {
      const sheet = pdf.addPage([640, 500]);
      rows.forEach((s, i) =>
        sheet.drawText(s, { x: 45, y: 450 - i * 42, size: 18 }),
      );
      continue;
    }
    await p.setContent(
      '<style>body{padding:42px 74px;font:48px/1.85 "Nirmala UI",Arial;color:#181818}div:last-child{color:#354357;font:36px Arial;margin-top:48px}</style>' +
        rows.map((v) => "<div>" + v + "</div>").join(""),
    );
    await p.evaluate(() => document.fonts.ready);
    const b = await p.screenshot();
    await (modify ? modify(sharp(b)) : sharp(b)).png().toFile(dir + filename);
  }
  if (asPDF) writeFileSync(dir + filename, await pdf.save());
  tests.push({
    id,
    filename,
    pages: pages.map((a) => [...a, "FICTIONAL SAMPLE"].join("\n")),
    kind,
    expected,
  });
}
const gold = { survey: ["125/2A"], holder: ["R. Muthu"], area: ["2.50 acres"] },
  tgold = { ...gold, holder: ["ரா. முத்து"], area: ["2.50 ஏக்கர்"] };
await add("tamil", ta, "Patta", tgold);
await add("mixed", ["CHITTA", ta[1], ta[2], ...en.slice(3)], "Chitta", {
  ...gold,
  holder: tgold.holder,
});
await add(
  "ec",
  ["ENCUMBRANCE CERTIFICATE", "Document number: 81/2024", ...en.slice(1)],
  "EC",
  gold,
  null,
  true,
);
await add("blur", en, "Patta", gold, (s) => s.blur(3));
await add("faded", en, "Patta", gold, (s) => s.linear(0.17, 204));
await add("shadow", en, "Patta", gold, (s) =>
  s.composite([
    {
      input: Buffer.from(
        '<svg width="1550" height="1050"><defs><linearGradient id="a"><stop stop-color="black" stop-opacity=".72"/><stop offset="1" stop-opacity="0"/></linearGradient></defs><rect width="1550" height="1050" fill="url(#a)"/></svg>',
      ),
    },
  ]),
);
await add("rotated", en, "Patta", gold, (s) => s.rotate(90));
await add(
  "partial",
  en.filter((_, i) => i !== 2),
  "Patta",
  { survey: gold.survey, area: gold.area },
  (s) =>
    s.composite([
      {
        input: Buffer.from(
          '<svg width="1550" height="1050"><polygon points="1550,0 900,0 1550,820" fill="#bbb"/></svg>',
        ),
      },
    ]),
);
await add("multiple", [...en, "Survey number: 129/4B"], "Patta", {
  ...gold,
  survey: ["125/2A", "129/4B"],
});
await add(
  "conflict",
  en.map((v) => v.replace("2.50", "2.75")),
  "Patta",
  { ...gold, area: ["2.75 acres"] },
);
await add(
  "spelling",
  ta.map((v) => v.replace("முத்து", "முத்தா")),
  "Patta",
  { ...tgold, holder: ["ரா. முத்தா"] },
);
await add(
  "sale",
  [
    ["SALE DEED", ...en.slice(1)],
    [
      "SALE DEED",
      "Seller: S. Ram",
      "Purchaser: R. Muthu",
      "Registration number: 42/2024",
    ],
  ],
  "sale",
  gold,
  null,
  true,
);
await add("blank", [], "unknown", {}, (s) => s.linear(0, 255));
tests.at(-1).pages = [""];
writeFileSync(dir + "expected.json", JSON.stringify(tests, null, 2));
await browser.close();
