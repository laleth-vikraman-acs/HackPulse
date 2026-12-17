import {
  createHmac,
  randomBytes,
  timingSafeEqual,
  createHash,
} from "node:crypto";
export const token = () => randomBytes(32).toString("hex");
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export function simulator() {
  return (
    process.env.NODE_ENV === "development" &&
    process.env.OTP_PROVIDER === "development" &&
    /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(process.env.APP_ORIGIN || "")
  );
}
function mac(text: string) {
  const key = process.env.AUTH_SECRET;
  if (!key || key.length < 32) throw Error("Missing server secret");
  return createHmac("sha256", key).update(text).digest();
}
export function localInbox(id: string) {
  if (!simulator()) throw Error("Disabled");
  // Independent pseudorandom value per 256-bit nonce. No plaintext inbox storage.
  return String(mac("inbox:" + id).readUIntBE(0, 6) % 1000000).padStart(6, "0");
}
function proof(id: string, code: string) {
  return mac("verify:" + id + ":" + code);
}
async function managed() {
  const {
    TWILIO_ACCOUNT_SID: account,
    TWILIO_AUTH_TOKEN: key,
    TWILIO_VERIFY_SERVICE_SID: service,
  } = process.env;
  if (process.env.OTP_PROVIDER !== "twilio" || !account || !key || !service)
    throw Error("SMS unavailable");
  const { default: twilio } = await import("twilio");
  return twilio(account, key, { timeout: 10000 }).verify.v2.services(service);
}
export function allowed(mobile: string) {
  return (
    !simulator() ||
    process.env.DEV_MOBILES?.split(",")
      .map((s) => "+91" + s.trim())
      .includes(mobile)
  );
}
export async function deliver(id: string, mobile: string, previous?: string) {
  if (simulator() && allowed(mobile))
    return { proof: proof(id, localInbox(id)).toString("hex"), sid: null };
  const api = await managed();
  if (previous) {
    try {
      await api.verifications(previous).update({ status: "canceled" });
    } catch (e) {
      if ((e as { status?: number }).status !== 404) throw e;
    }
  }
  const result = await api.verifications.create({ to: mobile, channel: "sms" });
  if (result.status !== "pending") throw Error("SMS unavailable");
  return { sid: result.sid, proof: null };
}
export async function check(
  c: { provider: string; id: string; proof: string | null; sid: string | null },
  code: string,
) {
  if (c.provider !== process.env.OTP_PROVIDER) return false;
  if (simulator() && c.proof)
    return timingSafeEqual(proof(c.id, code), Buffer.from(c.proof, "hex"));
  if (!c.sid) return false;
  const answer = await (
    await managed()
  ).verificationChecks.create({ verificationSid: c.sid, code });
  return answer.status === "approved" && answer.sid === c.sid;
}
