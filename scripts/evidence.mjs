import { database, one, run, transaction } from "../src/lib/db.ts";
import { seal, unseal } from "../src/lib/seal.ts";
import { execFileSync } from "node:child_process";
const mode = process.argv[2] || "report";
if (!["report", "encrypt-legacy", "expire-unlinked"].includes(mode))
  throw Error("Invalid action");
const days = Number(process.env.UNLINKED_DAYS);
const configured = Number.isInteger(days) && days >= 1 && days <= 36500;
const cutoff = configured ? Date.now() - days * 86400000 : 0;
const eligible =
  "origin IS NOT NULL AND NOT EXISTS(SELECT 1 FROM citizen_family WHERE doc=evidence.id) AND NOT EXISTS(SELECT 1 FROM vault_labels WHERE doc=evidence.id) AND created<? AND NOT EXISTS(SELECT 1 FROM application_documents WHERE doc=evidence.id) AND NOT EXISTS(SELECT 1 FROM evidence newer WHERE newer.previous=evidence.id) AND NOT EXISTS(SELECT 1 FROM application_events WHERE doc=evidence.id AND at>=?)";
transaction(() => {
  const old = database()
    .prepare("SELECT id FROM property_documents WHERE sealed=0")
    .all();
  console.log("Unencrypted legacy originals", old.length);
  console.log(
    "Eligible unlinked uploads",
    one("SELECT count(*) n FROM evidence WHERE " + eligible, cutoff, cutoff).n,
  );
  if (mode === "encrypt-legacy") {
    for (const { id } of old) {
      const r = one("SELECT * FROM property_documents WHERE id=?", id);
      const original = unseal(r, r.uid);
      const bytes = seal(original, r.uid, r.hash);
      if (!unseal({ ...r, bytes, sealed: 1 }, r.uid).equals(original))
        throw Error("Integrity failure");
      let quality = null;
      if (r.mime === "application/pdf") {
        const pages = JSON.parse(
          execFileSync(
            process.execPath,
            ["--max-old-space-size=192", "scripts/read-pdf.mjs", "text"],
            {
              input: original,
              maxBuffer: 2200000,
              timeout: 15000,
              windowsHide: true,
            },
          ),
        );
        const text = pages.join("").trim().length;
        quality = JSON.stringify({
          pages: pages.length,
          text,
          grade: text > 60 ? "good" : text ? "fair" : "unknown",
        });
      }
      run(
        "UPDATE property_documents SET bytes=?,sealed=1,quality=coalesce(quality,?) WHERE id=?",
        bytes,
        quality,
        id,
      );
    }
  }
  if (mode === "expire-unlinked") {
    if (!configured || !process.argv.includes("--apply"))
      throw Error("Configure UNLINKED_DAYS and explicitly pass --apply");
    run("DELETE FROM evidence WHERE " + eligible, cutoff, cutoff);
  }
});
