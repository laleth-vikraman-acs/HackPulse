export type Person = {
  id: string;
  name: string;
  relation: string;
  living?: string;
  participation?: string;
  notes?: string;
  pid?: string;
  doc?: string;
  parents?: string[];
  partners?: string[];
  evidence?: string;
  objection?: string;
  review?: string;
};
export function validateFamily(rows: Person[]) {
  const by = new Map(rows.map((r) => [r.id, r])),
    done = new Set<string>(),
    path = new Set<string>();
  if (rows.length > 500 || by.size !== rows.length)
    throw Error("Family size or duplicate");
  function visit(id: string) {
    if (path.has(id)) throw Error("Circular ancestry");
    if (done.has(id)) return;
    const row = by.get(id);
    if (!row) throw Error("Unknown person");
    path.add(id);
    for (const other of [...(row.parents || []), ...(row.partners || [])])
      if (other === id || !by.has(other) || row.pid !== by.get(other)?.pid)
        throw Error("Invalid link");
    for (const p of row.parents || []) visit(p);
    path.delete(id);
    done.add(id);
  }
  rows.forEach((r) => visit(r.id));
}
