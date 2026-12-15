import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { scramjetPath } from "@mercuryworkshop/scramjet/path";

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "dist");

async function copyDir(source, destination) {
  await fs.mkdir(destination, { recursive: true });
  await fs.cp(source, destination, { recursive: true });
}
function packageDir(name) {
  return path.dirname(require.resolve(name));
}

await fs.rm(out, { recursive: true, force: true });
await fs.mkdir(out, { recursive: true });

for (const file of ["index.html", "styles.css", "app.js"]) {
  await fs.copyFile(path.join(here, file), path.join(out, file));
}
await copyDir(path.join(here, "public"), out);
await copyDir(scramjetPath, path.join(out, "scram"));
await copyDir(packageDir("@mercuryworkshop/scramjet-controller"), path.join(out, "controller"));
await copyDir(packageDir("@mercuryworkshop/scramjet-utils"), path.join(out, "utils"));
await copyDir(packageDir("@mercuryworkshop/libcurl-transport"), path.join(out, "libcurl"));

const required = [
  "sw.js",
  "scram/scramjet.js",
  "scram/scramjet.wasm",
  "controller/controller.api.js",
  "controller/controller.inject.js",
  "controller/controller.sw.js",
  "utils/scramjet-utils.js",
  "libcurl/index.mjs"
];
for (const file of required) {
  try { await fs.access(path.join(out, file)); }
  catch { throw new Error(`Required Scramjet asset was not found after copying: ${file}`); }
}

console.log("WMC Research Browser built into ./dist");
