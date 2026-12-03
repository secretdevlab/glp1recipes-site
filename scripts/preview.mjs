import { mkdtempSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { loadSite } from "./content.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const site = loadSite(root);
const port = process.env.PORT || "4173";
let dir = join(root, "_site");
let urlPath = "/";

if (site.base) {
  const parent = mkdtempSync(join(tmpdir(), "glp1-preview-"));
  const name = site.base.replace(/^\//, "");
  symlinkSync(join(root, "_site"), join(parent, name), "dir");
  dir = parent;
  urlPath = `${site.base}/`;
}

console.log(`Preview at http://127.0.0.1:${port}${urlPath}`);
const child = spawn("python3", ["-m", "http.server", String(port), "-d", dir], { stdio: "inherit" });
child.on("exit", (code) => process.exit(code ?? 0));
