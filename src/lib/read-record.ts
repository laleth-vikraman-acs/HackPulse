import { blankTx, type Source, type Tx } from "./property.ts";
import { metres, metricColumns } from "./land-area.ts";
const labels: Record<string, string> = {
  "survey number": "reference",
  "survey no": "reference",
  "survey reference": "reference",
  "புல எண்": "reference",
  "patta number": "patta",
  "patta no": "patta",
  "பட்டா எண்": "patta",
  holder: "holderName",
  "recorded holder": "holderName",
  classification: "classification",
  "land classification": "classification",
  "document number": "docNo",
  "document no": "docNo",
  "registration date": "registrationDate",
  "registration year": "year",
  "execution date": "executionDate",
  "transaction type": "type",
  executant: "executant",
  claimant: "claimant",
  consideration: "consideration",
  "property description": "description",
  "registration office": "office",
  extent: "area",
  area: "area",
  hectares: "hectares",
  ares: "ares",
};
const unitMap: Record<string, string> = {
  acre: "acres",
  acres: "acres",
  cent: "cents",
  cents: "cents",
  hectares: "hectares",
  ares: "ares",
  "sq ft": "ft2",
  "sq m": "m2",
  "sq yd": "yd2",
  grounds: "grounds",
  m2: "m2",
  ft2: "ft2",
  ஏக்கர்: "acres",
  சென்ட்: "cents",
};
export function extract(pages: string[], kind: string) {
  const records: Source[] = [];
  pages.forEach((text, i) => {
    const page = String(i + 1);
    const blocks =
      kind === "EC"
        ? text.split(/(?=^document (?:no\.?|number)\s*:)/im)
        : [text];
    for (const block of blocks) {
      const fields: Record<string, string> = {};
      for (const line of block.split(/[\r\n;]+/)) {
        const m = line.trim().match(/^([^:]{1,36}):\s*(.{1,120})$/);
        if (!m) continue;
        const key = labels[m[1].trim().toLowerCase().replace(/\.$/, "")];
        if (key)
          fields[key] = m[2]
            .trim()
            .replace(/(?:\+91[\s-]?)?[6-9](?:[\s-]?\d){9}\b/g, "••••••••••");
      }
      let area = "",
        unit = "";
      try {
        const m = fields.area?.match(/^(\d+(?:\.\d+)?)\s+(.+)$/);
        if (m && unitMap[m[2].toLowerCase()]) {
          const u = unitMap[m[2].toLowerCase()];
          metres(m[1], u);
          area = m[1];
          unit = u;
        } else if (fields.hectares && fields.ares) {
          area = String(metricColumns(fields.hectares, fields.ares));
          unit = "m2";
        }
      } catch {}
      const { reference, classification, patta, holderName } = fields;
      const row: Source = {
        source: kind,
        original:
          fields.area ||
          (fields.hectares && fields.ares
            ? fields.hectares + " ha + " + fields.ares + " a"
            : undefined),
        page,
        reference,
        classification,
        patta,
        holderName,
        area,
        unit,
      };
      if (fields.docNo || fields.type || fields.claimant) {
        const tx = blankTx();
        for (const key of Object.keys(tx) as (keyof Tx)[])
          tx[key] = fields[key] || "";
        row.transactions = [{ ...tx, extent: area, unit, page }];
        if (kind === "EC") {
          row.area = "";
          row.unit = "";
        }
      }
      if (
        reference ||
        classification ||
        patta ||
        holderName ||
        area ||
        row.transactions
      )
        records.push(row);
      if (records.length >= 100) return;
    }
  });
  return records.slice(0, 100);
}
