import {demoEnabled} from "./demo";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { one, run } from "./db";
import { digest, token } from "./otp";
import type { Account } from "./validation";
export const options = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};
export const lifetime = 8 * 3600;
const recording=demoEnabled()&&process.env.VIDEO_DEMO==="1";
export const sessionName = recording?"ent-video": options.secure ? "__Host-ent" : "ent";
export const pendingName = recording?"pending-video": options.secure ? "__Host-pending" : "pending";
export function audit(event: string, uid: number | null = null) {
  run(
    "INSERT INTO authentication_events(event,uid,at) VALUES(?,?,?)",
    event,
    uid,
    Date.now(),
  );
}
export function issue(uid: number, old: string) {
  const value = token(),
    now = Date.now();
  run("DELETE FROM sessions WHERE token=? OR expires<=?", digest(old), now);
  run(
    "INSERT INTO sessions VALUES(?,?,?)",
    digest(value),
    uid,
    now + lifetime * 1000,
  );
  run("UPDATE users SET last_login=?,updated=? WHERE id=?", now, now, uid);
  audit("signed_in", uid);
  return value;
}
export const current = cache(async function current(): Promise<Account | null> {
  const value = (await cookies()).get(sessionName)?.value;
  if (!value) return null;
  const user = one(
    `SELECT role,coalesce(c.name,d.name) name,coalesce(reference,login) reference,position,language,district
FROM sessions s JOIN users u ON s.uid=u.id LEFT JOIN citizen_profiles c ON c.uid=u.id LEFT JOIN department_profiles d ON d.uid=u.id
WHERE token=? AND expires>? AND u.active=1 AND ((role='citizen' AND verified IS NOT NULL AND c.uid IS NOT NULL) OR (role='department' AND d.active=1))`,
    digest(value),
    Date.now(),
  );
  return user ? ({ ...user } as Account) : null;
});
export async function requireRole(role: Account["role"], service?: string) {
  const user = await current();
  if (!user)
    redirect(
      "/" +
        role +
        "/login" +
        (service ? "?service=" + encodeURIComponent(service) : ""),
    );
  if (user.role !== role) redirect("/" + user.role + "/dashboard");
  return user;
}
