import { spawn } from "node:child_process";
import { resolve } from "node:path";

const children = [
  spawn(process.execPath, [resolve("server/index.mjs")], { stdio: "inherit" }),
  spawn(process.execPath, [resolve("node_modules/vite/bin/vite.js"), "--host", "127.0.0.1"], { stdio: "inherit" }),
];
let stopping = false;

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode === null) child.kill();
  }
  process.exitCode = code;
}

for (const child of children) {
  child.on("error", (error) => {
    console.error("Unable to start a development process:", error.message);
    stop(1);
  });
  child.on("exit", (code) => {
    if (!stopping) stop(code ?? 1);
  });
}

process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
