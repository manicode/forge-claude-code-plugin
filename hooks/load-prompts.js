// Copyright (c) 2026 Manicode Worldwide, Inc. Proprietary and confidential.

// claude-code-plugin/hooks/load-prompts.js
var { spawnSync } = require("node:child_process");
var { existsSync } = require("node:fs");
var { homedir } = require("node:os");
var { join } = require("node:path");
var FORGE = join(homedir(), ".local", "bin", "forge");
var WROTE_PROMPTS = "[DONE] wrote the prompts";
var FAILED = "[FAILED] ";
var NOT_WRITTEN = "prompts not written: ";
var RELOAD_NOTICE = {
  systemMessage: "Manicode prompts updated. Run /clear to load them."
};
function notDelivered(reason) {
  console.error(`forge: prompts not delivered: ${reason}`);
  process.exit(1);
}
function failureReason(result) {
  if (result.error) return result.error.message;
  const lines = result.stderr.split("\n").filter(Boolean);
  const failed = lines.find((line) => line.startsWith(FAILED));
  if (!failed) return lines[0] || `forge exited with status ${result.status}`;
  const reason = failed.slice(FAILED.length);
  return reason.startsWith(NOT_WRITTEN) ? reason.slice(NOT_WRITTEN.length) : reason;
}
function main() {
  if (!existsSync(FORGE)) {
    notDelivered("the forge command isn't installed; run the install from https://github.com/manicode/install");
  }
  const result = spawnSync(FORGE, ["install-prompts"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, NO_COLOR: "1" }
  });
  if (result.status !== 0) notDelivered(failureReason(result));
  if (result.stdout.includes(WROTE_PROMPTS)) {
    process.stdout.write(JSON.stringify(RELOAD_NOTICE) + "\n");
  }
}
main();
