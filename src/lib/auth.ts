import { one, run, transaction } from "./db";
import {
  allowed,
  check,
  deliver,
  digest,
  localInbox,
  simulator,
  token,
} from "./otp";
import { audit, issue } from "./session";
import { matches } from "./password";
import { details, type Input, type Pending } from "./validation";
import { findService } from "@/config/services";
type Challenge = {
  id: string;
  binding: string;
  mobile: string;
  purpose: "register" | "login";
  provider: string;
  profile: string | null;
  service: string | null;
  created: number;
  expires: number;
  attempts: number;
  busy: number;
  proof: string | null;
  sid: string | null;
};
export class Failure extends Error {}
function limit(key: string, max: number, ms: number) {
  const bucket = digest(key),
    now = Date.now();
  run("DELETE FROM limits WHERE until<=?", now);
  const row = one(
    "INSERT INTO limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits",
    bucket,
    now + ms,
  );
  return Number(row?.hits) <= max;
}
function challenge(binding: string) {
  return one(
    "SELECT * FROM verification_challenges WHERE binding=? AND provider=?",
    digest(binding),
    process.env.OTP_PROVIDER || "",
  ) as Challenge | undefined;
}
function view(c: Challenge): Pending {
  return {
    id: c.id,
    masked: "+91 ******" + c.mobile.slice(-4),
    expires: c.expires,
    resend: c.created + 60000,
    ...(simulator() &&
    allowed(c.mobile) &&
    c.proof &&
    c.expires > Date.now() &&
    c.attempts < 5
      ? { inbox: localInbox(c.id) }
      : {}),
  };
}
export function restore(
  binding: string,
  purpose: string,
  service: string | null,
) {
  const c = challenge(binding);
  return c &&
    c.purpose === purpose &&
    c.service === service &&
    c.expires > Date.now() &&
    !!(c.proof || c.sid)
    ? view(c)
    : null;
}
export async function begin(
  data: Extract<Input, { action: "register" | "login" | "resend" }>,
  binding: string,
) {
  const old = challenge(binding);
  if (
    data.action === "resend" &&
    (!old || data.id !== old.id || old.expires + 300000 <= Date.now())
  )
    throw new Failure("expired");
  const mobile = data.action === "resend" ? old!.mobile : data.mobile;
  if (!allowed(mobile)) throw new Failure("test");
  const purpose = data.action === "resend" ? old!.purpose : data.action;
  const service =
    data.action === "resend"
      ? old!.service
      : (findService(data.service ?? null)?.id ?? null);
  const profile =
    data.action === "resend"
      ? old!.profile
      : data.action === "register"
        ? JSON.stringify(data.profile)
        : null;
  const now = Date.now(),
    id = token(),
    secret = token();
  const previous = transaction(() => {
    const prior = one(
      "SELECT sid,created FROM verification_challenges WHERE mobile=?",
      mobile,
    );
    if (prior && Number(prior.created) > now - 60000)
      throw new Failure("cooldown");
    if (
      !limit("send:" + mobile, 6, 3600000) ||
      !limit("all:send", 120, 600000) ||
      !limit("wait:" + mobile, 1, 60000)
    )
      throw new Failure("rate");
    run(
      "DELETE FROM verification_challenges WHERE binding=? OR mobile=? OR expires<?",
      digest(binding),
      mobile,
      now - 300000,
    );
    run(
      "INSERT INTO verification_challenges(id,binding,mobile,purpose,provider,profile,service,created,expires) VALUES(?,?,?,?,?,?,?,?,?)",
      id,
      digest(secret),
      mobile,
      purpose,
      process.env.OTP_PROVIDER || "",
      profile,
      service,
      now,
      now + 300000,
    );
    return prior?.sid as string | undefined;
  });
  try {
    const { proof, sid } = await deliver(id, mobile, previous);
    if (
      !run(
        "UPDATE verification_challenges SET proof=?,sid=? WHERE id=?",
        proof,
        sid,
        id,
      ).changes
    )
      throw new Failure("expired");
    return { pending: view(challenge(secret)!), secret };
  } catch {
    run("DELETE FROM verification_challenges WHERE id=?", id);
    throw new Failure("provider");
  }
}
export async function verify(
  data: Extract<Input, { action: "verify" }>,
  binding: string,
  session: string,
) {
  const c = challenge(binding);
  if (
    !c ||
    c.id !== data.id ||
    c.purpose !== data.purpose ||
    c.expires <= Date.now()
  )
    throw new Failure("expired");
  if (c.attempts >= 5) throw new Failure("locked");
  if (
    !run(
      "UPDATE verification_challenges SET attempts=attempts+1,busy=1 WHERE id=? AND busy=0 AND attempts<5 AND expires>?",
      c.id,
      Date.now(),
    ).changes
  )
    throw new Failure("locked");
  let approved = false;
  try {
    approved = await check(c, data.code);
  } catch {
    throw new Failure("provider");
  } finally {
    if (!approved) {
      run("UPDATE verification_challenges SET busy=0 WHERE id=?", c.id);
      audit("otp_rejected");
    }
  }
  if (!approved) throw new Failure(c.attempts >= 4 ? "locked" : "code");
  return transaction(() => {
    const now = Date.now();
    if (
      !run(
        "DELETE FROM verification_challenges WHERE id=? AND expires>? AND busy=1",
        c.id,
        now,
      ).changes
    )
      throw new Failure("expired");
    const account = one(
      "SELECT id,active FROM users WHERE mobile=? AND role='citizen'",
      c.mobile,
    );
    if (account && !account.active) return { error: "inactive" };
    if (!account && c.purpose === "login") return { error: "register" };
    let uid = Number(account?.id);
    if (!account) {
      const p = details.parse(JSON.parse(c.profile!));
      uid = Number(
        run(
          "INSERT INTO users(role,mobile,verified,email,created,updated) VALUES('citizen',?,?,?,?,?)",
          c.mobile,
          now,
          p.email || null,
          now,
          now,
        ).lastInsertRowid,
      );
      run(
        "INSERT INTO citizen_profiles VALUES(?,?,?,?,?)",
        uid,
        "ENT-CIT-" + String(uid).padStart(6, "0"),
        p.name,
        p.language,
        p.district || null,
      );
      run("INSERT INTO consent_records VALUES(?,1,?)", uid, c.created);
      audit("registered", uid);
    }
    return {
      session: issue(uid, session),
      created: !account,
      service: c.service,
    };
  });
}
export async function department(
  data: Extract<Input, { action: "department" }>,
  session: string,
) {
  if (
    !limit("dept:" + data.login, 6, 900000) ||
    !limit("all:department", 80, 600000)
  ) {
    audit("department_limited");
    throw new Failure("rate");
  }
  const row = one(
    "SELECT uid,password FROM department_profiles d JOIN users u ON u.id=d.uid WHERE role='department' AND (login=? OR lower(email)=?)",
    data.login,
    data.login,
  );
  const ok = await matches(data.password, row?.password as string | undefined);
  return transaction(() => {
    if (
      !ok ||
      !row ||
      !one(
        "SELECT 1 FROM department_profiles d JOIN users u ON u.id=d.uid WHERE uid=? AND password=? AND d.active=1 AND u.active=1 AND u.role='department'",
        row.uid,
        row.password,
      )
    ) {
      audit("department_rejected");
      return { error: "credentials" };
    }
    return { session: issue(Number(row.uid), session) };
  });
}
