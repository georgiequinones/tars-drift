#!/usr/bin/env node
// tars-check: fingerprint every installed mcp-http-server by its bytes, not its version string.
// Usage: node tars-check.mjs [projectDir ...]   (read-only; walks node_modules)
import fs from "node:fs"; import path from "node:path";
const roots = process.argv.slice(2).length ? process.argv.slice(2) : ["."];
const hits = [];
function walk(dir, depth = 0) {
  if (depth > 8) return;
  let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of ents) {
    if (!e.isDirectory()) continue;
    const p = path.join(dir, e.name);
    if (e.name === "mcp-http-server" && path.basename(dir) === "node_modules") hits.push(p);
    if (e.name === "node_modules" || dir.endsWith("node_modules") || e.name.startsWith("@")) walk(p, depth + 1);
    else if (depth === 0) walk(p, depth + 1);
  }
}
for (const r of roots) walk(path.resolve(r));
let bad = 0;
for (const p of hits) {
  const ver = JSON.parse(fs.readFileSync(path.join(p, "package.json"), "utf8")).version;
  const src = ["dist/startServer.mjs", "dist/startServer.js"].map(f => { try { return fs.readFileSync(path.join(p, f), "utf8"); } catch { return ""; } }).join("\n");
  const m = src.match(/const HOST = host \|\| '([^']+)'/);
  const bindDefault = m ? m[1] : "unknown";
  const hostCheck = /enableDnsRebindingProtection\s*:\s*true|allowedHosts|req\.headers\.host|req\.hostname/.test(src);
  const allIfaces = ["::", "0.0.0.0"].includes(bindDefault);
  if (allIfaces || !hostCheck) bad++;
  console.log(`${p}\n  version ${ver} | default bind ${bindDefault}${allIfaces ? " (ALL INTERFACES, CVE-2026-81735)" : ""} | Host/Origin validation: ${hostCheck ? "yes" : "NO (DNS rebinding, GHSA-h392-jwjc-v348)"}`);
}
if (!hits.length) console.log("no mcp-http-server found");
process.exitCode = bad ? 1 : 0;
