import { test } from "node:test";
import assert from "node:assert/strict";
import { mobile, details, districts } from "../src/lib/validation.ts";
import { hashPassword, matches } from "../src/lib/password.ts";
import {
  simulator,
  deliver,
  localInbox,
  check,
  token,
} from "../src/lib/otp.ts";
test("registration validation", () => {
  for (const n of ["9000000001", "+91 90000 00001", "09000000001"])
    assert.equal(mobile.parse(n), "+919000000001");
  assert(!mobile.safeParse("1234567890").success);
  for (const name of ["R. Muthu", "ரா. முத்து", "Vigneshwaran S"])
    assert(
      details.safeParse({
        name,
        language: "ta",
        email: "",
        consent: true,
        district: "சென்னை",
      }).success,
    );
  assert.equal(districts.length, 39);
});
test("department hash", async () => {
  const pw = token(),
    hash = await hashPassword(pw);
  assert(await matches(pw, hash));
  assert(!(await matches(token(), hash)));
});
test("development challenge and production refusal", async () => {
  Object.assign(process.env, {
    APP_ORIGIN: "http://127.0.0.1:3175",
    NODE_ENV: "development",
    AUTH_SECRET: token(),
    OTP_PROVIDER: "development",
    DEV_MOBILES: "9000000001",
  });
  const id = token(),
    c = {
      id,
      provider: "development",
      ...(await deliver(id, "+919000000001")),
    };
  assert(await check(c, localInbox(id)));
  assert.notEqual(localInbox(id), c.proof);
  process.env.NODE_ENV = "production";
  assert(!simulator());
  assert.throws(() => localInbox(id));
  await assert.rejects(deliver(id, "+919000000001"));
  assert(!(await check(c, "000000")));
});
