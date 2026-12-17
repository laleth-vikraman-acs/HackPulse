import { argon2, randomBytes, timingSafeEqual } from "node:crypto";
function derive(message: string, nonce: Buffer) {
  return new Promise<Buffer>((resolve, reject) =>
    argon2(
      "argon2id",
      {
        message,
        nonce,
        parallelism: 1,
        memory: 65536,
        passes: 3,
        tagLength: 32,
      },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  );
}
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return (
    salt.toString("hex") + "." + (await derive(password, salt)).toString("hex")
  );
}
export async function matches(password: string, stored?: string) {
  const [salt, hash] = stored?.split(".") ?? ["00".repeat(16), "00".repeat(32)];
  const valid = timingSafeEqual(
    await derive(password, Buffer.from(salt, "hex")),
    Buffer.from(hash, "hex"),
  );
  return !!stored && valid;
}
