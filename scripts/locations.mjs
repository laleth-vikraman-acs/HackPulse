import { readFileSync } from "node:fs";
import { z } from "zod";
import { database, transaction, run } from "../src/lib/db.ts";
import { directory } from "../src/lib/locations.ts";
const name = z.string().trim().min(1).max(100);
const places = z
  .array(
    z.object({
      id: name.regex(/^[a-z0-9_-]+$/),
      parent: name,
      en: name,
      ta: name,
      aliases: z.array(name).default([]),
      revenueCode: name.optional(),
      lgd: name.optional(),
      source: z
        .url()
        .refine((s) => /^https:\/\/[\w.-]+\.(?:gov|nic)\.in\//.test(s)),
    }),
  )
  .parse(JSON.parse(readFileSync(process.argv[2], "utf8")));
transaction(() => {
  const rows = directory(
    database()
      .prepare("SELECT metadata FROM location_imports")
      .all()
      .map((x) => JSON.parse(x.metadata)),
    false,
  );
  for (const place of places) {
    const parent = rows.find((x) => x.id === place.parent);
    if (
      !parent ||
      !(
        parent.parent === "tn" ||
        rows.some((x) => x.id === parent.parent && x.parent === "tn")
      ) ||
      rows.some(
        (x) =>
          x.id === place.id ||
          (x.parent === place.parent &&
            x.en.toLowerCase() === place.en.toLowerCase()),
      )
    )
      throw Error(
        "Unknown parent, incorrect level or duplicate location: " + place.id,
      );
    run(
      "INSERT INTO location_imports VALUES (?,?)",
      place.id,
      JSON.stringify(place),
    );
    rows.push(place);
  }
});
console.log("Imported", places.length, "locations");
