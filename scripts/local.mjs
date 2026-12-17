import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
writeFileSync(
  ".env.development.local",
  readFileSync(".env.example", "utf8").replace(
    "AUTH_SECRET=",
    "AUTH_SECRET=" + randomBytes(48).toString("hex"),
  ),
  { flag: "wx", mode: 0o600 },
);
