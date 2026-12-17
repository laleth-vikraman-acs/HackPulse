import { spawn } from "node:child_process";
const launch = (args) =>
  spawn(process.execPath, args, { stdio: "inherit", windowsHide: true });
const site = launch([
  "node_modules/next/dist/bin/next",
  "dev",
  "--webpack",
  "-H",
  "127.0.0.1",
  "-p",
  "3174",
]);
const investigation = launch([
  "--env-file-if-exists=.env.development.local",
  "scripts/investigate.mjs",
]);
let worker;
function start() {
  worker = launch([
    "--env-file-if-exists=.env.development.local",
    "scripts/worker.mjs",
  ]);
  worker.on("exit", (code) => {
    if (code === 2) setTimeout(start, 1000);
  });
}
start();
site.on("exit", (code) => {
  investigation.kill();
  worker.kill();
  process.exit(code || 0);
});
