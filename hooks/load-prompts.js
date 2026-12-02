// Copyright (c) 2026 Manicode Worldwide, Inc. Proprietary and confidential.
var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};

// repo-root.js
var require_repo_root = __commonJS({
  "repo-root.js"(exports2, module2) {
    var { execFileSync } = require("child_process");
    var UntrustedRepoError = class extends Error {
    };
    function repoRoot() {
      try {
        return execFileSync("git", ["rev-parse", "--show-toplevel"], {
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"]
        }).trim();
      } catch (error) {
        if (error.code === "ENOENT") throw new Error("git not found", { cause: error });
        const stderr = error.stderr ?? "";
        const untrusted = /dubious ownership in repository at '(.+)'/.exec(stderr);
        if (untrusted) {
          const [, dir] = untrusted;
          throw new UntrustedRepoError(
            `git won't run in ${dir} because another user owns it; to trust it, run: git config --global --add safe.directory ${dir}`
          );
        }
        const [reason] = stderr.replace(/^fatal: /, "").split("\n");
        throw new Error(reason || error.message, { cause: error });
      }
    }
    module2.exports = { repoRoot, UntrustedRepoError };
  }
});

// list-files.js
var require_list_files = __commonJS({
  "list-files.js"(exports2, module2) {
    var { execFileSync } = require("child_process");
    function listFiles(root) {
      const out = execFileSync(
        "git",
        ["ls-files", "--cached", "--others", "--exclude-standard"],
        { cwd: root, encoding: "utf8" }
      );
      return out.split("\n").filter(Boolean);
    }
    module2.exports = { listFiles };
  }
});

// detect-language.js
var require_detect_language = __commonJS({
  "detect-language.js"(exports2, module2) {
    var { extname } = require("path");
    var { listFiles } = require_list_files();
    var LANGUAGE_BY_EXT = {
      ".js": "javascript",
      ".jsx": "javascript",
      ".mjs": "javascript",
      ".cjs": "javascript"
    };
    function detectLanguages(root) {
      const found = /* @__PURE__ */ new Set();
      for (const file of listFiles(root)) {
        const lang = LANGUAGE_BY_EXT[extname(file)];
        if (lang) found.add(lang);
      }
      return [...found].sort();
    }
    module2.exports = { detectLanguages };
  }
});

// stack-detection/js-technologies.js
var require_js_technologies = __commonJS({
  "stack-detection/js-technologies.js"(exports2, module2) {
    var STACK_GROUP = "js";
    var JAVASCRIPT_VERSION = "ES2026";
    var PACKAGE_TECHNOLOGIES = [
      { technology: "react", npmPackage: "react" },
      { technology: "nextjs", npmPackage: "next" },
      { technology: "express", npmPackage: "express" }
    ];
    module2.exports = { STACK_GROUP, JAVASCRIPT_VERSION, PACKAGE_TECHNOLOGIES };
  }
});

// detect-stack.js
var require_detect_stack = __commonJS({
  "detect-stack.js"(exports2, module2) {
    var { readFileSync } = require("fs");
    var { join } = require("path");
    var { detectLanguages } = require_detect_language();
    var {
      STACK_GROUP,
      JAVASCRIPT_VERSION,
      PACKAGE_TECHNOLOGIES
    } = require_js_technologies();
    function readJson(path) {
      try {
        return JSON.parse(readFileSync(path, "utf8"));
      } catch {
        return null;
      }
    }
    function lowestVersion(range) {
      if (typeof range !== "string") return null;
      const match = /^[\s^~>=v]*(\d+)(?:\.(\d+))?(?:\.(\d+))?/.exec(range);
      if (!match) return null;
      const [, major, minor = "0", patch = "0"] = match;
      return `${major}.${minor}.${patch}`;
    }
    function packageVersion(root, npmPackage, range, lockfile) {
      const installed = readJson(
        join(root, "node_modules", npmPackage, "package.json")
      );
      const locked = lockfile?.packages?.[`node_modules/${npmPackage}`];
      return installed?.version ?? locked?.version ?? lowestVersion(range);
    }
    function stackItem(technology, version) {
      return { group: STACK_GROUP, technology, version };
    }
    function detectStack(root) {
      const stack = [];
      if (detectLanguages(root).includes("javascript")) {
        stack.push(stackItem("javascript", JAVASCRIPT_VERSION));
      }
      const manifest = readJson(join(root, "package.json"));
      if (!manifest) return stack;
      stack.push(stackItem("nodejs", process.versions.node));
      const declared = { ...manifest.dependencies, ...manifest.devDependencies };
      const lockfile = readJson(join(root, "package-lock.json"));
      for (const { technology, npmPackage } of PACKAGE_TECHNOLOGIES) {
        if (!(npmPackage in declared)) continue;
        const version = packageVersion(
          root,
          npmPackage,
          declared[npmPackage],
          lockfile
        );
        if (version) stack.push(stackItem(technology, version));
      }
      return stack;
    }
    module2.exports = { detectStack };
  }
});

// api-key.js
var require_api_key = __commonJS({
  "api-key.js"(exports2, module2) {
    var { spawnSync } = require("node:child_process");
    var { chmodSync, closeSync, mkdirSync, openSync, readFileSync, writeFileSync } = require("node:fs");
    var { homedir } = require("node:os");
    var { dirname, join } = require("node:path");
    var API_KEY_VAR = "MANICODE_REGISTRY_API_KEY";
    var API_KEY_FILE = "~/.config/forge/api-key";
    function apiKeyPath() {
      return join(homedir(), ".config", "forge", "api-key");
    }
    function savedApiKey() {
      try {
        return readFileSync(apiKeyPath(), "utf8").trim() || void 0;
      } catch (error) {
        if (error.code === "ENOENT") return void 0;
        throw error;
      }
    }
    function apiKey() {
      return process.env[API_KEY_VAR] || savedApiKey();
    }
    function saveApiKey(key) {
      const path = apiKeyPath();
      mkdirSync(dirname(dirname(path)), { recursive: true });
      mkdirSync(dirname(path), { recursive: true, mode: 448 });
      writeFileSync(path, `${key}
`, { mode: 384 });
      chmodSync(path, 384);
    }
    function terminalAvailable() {
      try {
        closeSync(openSync("/dev/tty", "r"));
        return true;
      } catch {
        return false;
      }
    }
    var PROMPT_SCRIPT = `
trap 'stty echo </dev/tty' EXIT
trap 'exit 130' INT
printf 'Manicode API key (input hidden): ' >/dev/tty
stty -echo </dev/tty
IFS= read -r key </dev/tty
printf '\\n' >/dev/tty
printf '%s' "$key"
`;
    function askForApiKey() {
      if (process.env.CI || !terminalAvailable()) return "";
      const result = spawnSync("sh", ["-c", PROMPT_SCRIPT], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "inherit"]
      });
      return result.status === 0 ? result.stdout.trim() : "";
    }
    module2.exports = { API_KEY_VAR, API_KEY_FILE, apiKey, askForApiKey, savedApiKey, saveApiKey };
  }
});

// fetch-prompts.js
var require_fetch_prompts = __commonJS({
  "fetch-prompts.js"(exports2, module2) {
    var { API_KEY_VAR, apiKey } = require_api_key();
    var DEFAULT_REGISTRY_URL = "https://manicode-context-registry.fly.dev";
    async function fetchPrompts(stack) {
      if (stack.length === 0) return [];
      const baseUrl = process.env.MANICODE_REGISTRY_URL || DEFAULT_REGISTRY_URL;
      const key = apiKey();
      if (!key) throw new Error(`no API key \u2014 run forge install-plugin, or set ${API_KEY_VAR}`);
      let response;
      try {
        response = await fetch(new URL("/api/prompts", baseUrl), {
          method: "POST",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ stack }),
          signal: AbortSignal.timeout(5e3)
        });
      } catch (error) {
        throw new Error(`registry at ${baseUrl} not reachable: ${error.message}`, {
          cause: error
        });
      }
      if (response.status === 401) {
        throw new Error("the registry rejected the API key");
      }
      if (!response.ok) {
        throw new Error(
          `registry at ${baseUrl} responded ${response.status} for /api/prompts`
        );
      }
      return response.json();
    }
    module2.exports = { fetchPrompts };
  }
});

// write-rule-files.js
var require_write_rule_files = __commonJS({
  "write-rule-files.js"(exports2, module2) {
    var {
      existsSync,
      mkdirSync,
      readdirSync,
      readFileSync,
      rmSync,
      writeFileSync
    } = require("fs");
    var { join } = require("path");
    var RULES_DIR = join(".claude", "rules", "forge");
    function writeRuleFiles(root, prompts) {
      const dir = join(root, RULES_DIR);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, ".gitignore"), "*\n");
      const wanted = new Map(
        prompts.map(({ technology, text }) => [`${technology}.md`, text])
      );
      let changed = false;
      for (const [name, text] of wanted) {
        const file = join(dir, name);
        if (existsSync(file) && readFileSync(file, "utf8") === text) continue;
        writeFileSync(file, text);
        changed = true;
      }
      for (const name of readdirSync(dir)) {
        if (name.endsWith(".md") && !wanted.has(name)) {
          rmSync(join(dir, name));
          changed = true;
        }
      }
      return changed;
    }
    module2.exports = { writeRuleFiles };
  }
});

// sync-prompts.js
var require_sync_prompts = __commonJS({
  "sync-prompts.js"(exports2, module2) {
    var { repoRoot } = require_repo_root();
    var { detectStack } = require_detect_stack();
    var { fetchPrompts } = require_fetch_prompts();
    var { writeRuleFiles } = require_write_rule_files();
    async function syncPrompts2() {
      const root = repoRoot();
      const prompts = await fetchPrompts(detectStack(root));
      return writeRuleFiles(root, prompts);
    }
    module2.exports = { syncPrompts: syncPrompts2 };
  }
});

// hooks/load-prompts.js
var { syncPrompts } = require_sync_prompts();
var RELOAD_NOTICE = {
  systemMessage: "Manicode prompts updated. Run /clear to load them."
};
async function main() {
  try {
    if (await syncPrompts()) {
      process.stdout.write(JSON.stringify(RELOAD_NOTICE) + "\n");
    }
  } catch (error) {
    const [reason] = error.message.split("\n");
    console.error(`forge: prompts not delivered: ${reason}`);
    process.exit(1);
  }
}
main();
