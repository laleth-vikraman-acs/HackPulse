import { tick } from "../src/lib/investigation/engine.ts";
import { run } from "../src/lib/db.ts";
import { setTimeout as sleep } from "node:timers/promises";
let heartbeat = 0;
console.log("Local investigation worker started");
while (true) {
  try {
    if (Date.now() - heartbeat > 10000) {
      heartbeat = Date.now();
      run("INSERT OR REPLACE INTO investigation_worker VALUES(1,?)", heartbeat);
    }
    if (!(await tick())) await sleep(800);
  } catch {
    console.error("Investigation store unavailable. Retrying.");
    await sleep(5000);
  }
}
