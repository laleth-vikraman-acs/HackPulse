import { database, transaction, run, one } from "../src/lib/db.ts";
import { hashPassword } from "../src/lib/password.ts";
import { z } from "zod";
database();
if (process.argv.includes("department")) {
  const input = z
    .object({
      DEPT_ID: z.string().regex(/^[a-z0-9_-]{3,48}$/i),
      DEPT_NAME: z.string().trim().min(1).max(80),
      DEPT_EMAIL: z.email().max(254),
      DEPT_PASSWORD: z.string().min(16).max(128),
    })
    .safeParse(process.env);
  if (!input.success) {
    console.error(
      "Set DEPT_ID, DEPT_NAME, DEPT_EMAIL and a 16–128 character DEPT_PASSWORD",
    );
    process.exit(1);
  }
  const { DEPT_ID, DEPT_EMAIL, DEPT_NAME, DEPT_PASSWORD } = input.data;
  const hash = await hashPassword(DEPT_PASSWORD);
  transaction(() => {
    if (
      one("SELECT 1 FROM department_profiles WHERE login=?", DEPT_ID) ||
      one(
        "SELECT 1 FROM users WHERE role='department' AND lower(email)=?",
        DEPT_EMAIL.toLowerCase(),
      )
    )
      throw Error("Department account already exists");
    const now = Date.now(),
      uid = run(
        "INSERT INTO users(role,email,created,updated) VALUES('department',?,?,?)",
        DEPT_EMAIL.toLowerCase(),
        now,
        now,
      ).lastInsertRowid;
    run(
      "INSERT INTO department_profiles(uid,login,name,password,position) VALUES(?,?,?,?,'Officer')",
      uid,
      DEPT_ID,
      DEPT_NAME,
      hash,
    );
    run(
      "INSERT INTO authentication_events(uid,event,at) VALUES(?,'provisioned',?)",
      uid,
      now,
    );
  });
  console.log("Department account created");
} else console.log("Database ready");
