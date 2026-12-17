import { PDFDocument } from "pdf-lib";
import { findService } from "@/config/services";
import { type Entry, tr, labels } from "@/lib/requests";
export async function download(app: Entry, ta: boolean, preview = false) {
  const s = findService(app.service)!,
    p = app.place,
    f = app.form;
  const t = (en: string, tamil: string) => (ta ? tamil : en);
  const lines = [
    "e-Nizha_Thozhan",
    t("Submission acknowledgement", "விண்ணப்பம் சமர்ப்பித்ததற்கான ஒப்புகை"),
    app.ref,
    new Date(app.submitted).toLocaleString(ta ? "ta-IN" : "en-IN", {
      timeZone: "Asia/Kolkata",
    }),
    app.profile.name,
    ta ? s.ta : s.title,
    p
      ? [p.ref, p.district, p.taluk, p.village, p.survey, p.area, p.unit].join(
          " · ",
        )
      : "",
    t("Files attached", "இணைத்த கோப்புகள்") + " · " + app.docs.length,
    t("Missing records", "இல்லாத ஆவணங்கள்") +
      " · " +
      Object.keys(f.missing).length,
    t(
      "This is a platform receipt only. It is not an official government filing, approval or certificate.",
      "இது தளத்தின் ஒப்புகை மட்டுமே. அரசு விண்ணப்பம், ஒப்புதல் அல்லது சான்றிதழ் அல்ல.",
    ),
    ...f.links.map((l) => tr(labels[l.kind], ta) + " · " + l.label),
    ...Object.keys(f.missing).map(
      (k) => tr(labels[k], ta) + " · " + tr(f.missing[k].reason, ta),
    ),
  ];
  return pdfText(app.ref, lines, preview);
}
export async function pdfText(ref: string, lines: string[], preview = false) {
  const pdf = await PDFDocument.create();
  pdf.setTitle("e-Nizha_Thozhan " + ref);
  const canvas = document.createElement("canvas");
  canvas.width = 1240;
  canvas.height = 1754;
  const c = canvas.getContext("2d")!;
  const font = '30px "Noto Sans Tamil Variable","Inter Variable",sans-serif';
  await document.fonts.load(font, lines.join(" "));
  function clear() {
    c.fillStyle = "white";
    c.fillRect(0, 0, 1240, 1754);
    c.fillStyle = "#174bbd";
    c.fillRect(0, 0, 1240, 22);
  }
  async function finish() {
    const png = await pdf.embedPng(canvas.toDataURL());
    pdf.addPage([620, 877]).drawImage(png, { width: 620, height: 877 });
  }
  clear();
  let y = 110;
  for (const [i, line] of lines.entries()) {
    c.fillStyle = i < 3 ? "#174bbd" : "#10284d";
    c.font = i < 3 ? "700 42px " + font.slice(5) : font;
    let row = "";
    for (const v of new Intl.Segmenter(undefined, {
      granularity: "grapheme",
    }).segment(line)) {
      if (c.measureText(row + v.segment).width > 1070) {
        c.fillText(row, 80, y);
        row = "";
        y += 58;
      }
      if (y > 1640) {
        await finish();
        clear();
        c.fillStyle = "#10284d";
        y = 110;
      }
      row += v.segment;
    }
    c.fillText(row, 80, y);
    y += 76;
  }
  await finish();
  const a = document.createElement("a"),
    url = URL.createObjectURL(
      new Blob([new Uint8Array(await pdf.save())], { type: "application/pdf" }),
    );
  a.href = url;
  if (preview) return url;
  a.download = ref + ".pdf";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
