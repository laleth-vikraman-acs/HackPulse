import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  createHash,
} from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
function key() {
  if (process.env.DOCUMENT_KEY) {
    const b = Buffer.from(process.env.DOCUMENT_KEY, "base64");
    if (b.length === 32) return b;
    throw Error("key");
  }
  if (process.env.NODE_ENV === "production") throw Error("key");
  const folder = join(homedir(), ".ent-private"),
    path = join(folder, "documents.key");
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  try {
    writeFileSync(path, randomBytes(32), { flag: "wx", mode: 0o600 });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
  }
  return readFileSync(path);
}
export function seal(bytes: Buffer, uid: number, hash: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(Buffer.from(uid + ":" + hash));
  return Buffer.concat([
    iv,
    cipher.update(bytes),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
}
export function unseal(row: Record<string, unknown>, uid: number) {
  let b = Buffer.from(row.bytes as Uint8Array);
  if (row.sealed) {
    const d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
    d.setAAD(Buffer.from(uid + ":" + row.hash));
    d.setAuthTag(b.subarray(-16));
    b = Buffer.concat([d.update(b.subarray(12, -16)), d.final()]);
  }
  if (createHash("sha256").update(b).digest("hex") !== row.hash)
    throw Error("integrity");
  return b;
}
