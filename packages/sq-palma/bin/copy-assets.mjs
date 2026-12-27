#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = path.join(pkgRoot, "assets");
const args = process.argv.slice(2);
const rivOnly = args.includes("--riv-only");
const targetArg = args.find((a) => !a.startsWith("-")) || "public";
const destDir = path.resolve(process.cwd(), targetArg);

const FILES = rivOnly
  ? ["sq_palma.riv"]
  : ["sq_palma.riv", "hand.hbin", "matcap_clay.png", "matcap_metal.png"];

fs.mkdirSync(destDir, { recursive: true });
for (const file of FILES) {
  const src = path.join(srcDir, file);
  const dst = path.join(destDir, file);
  if (!fs.existsSync(src)) {
    console.error(`[sq-palma-assets] Missing source asset: ${src}`);
    process.exit(1);
  }
  fs.copyFileSync(src, dst);
}

console.log(
  `[sq-palma-assets] Copied ${FILES.join(", ")} -> ${path.relative(process.cwd(), destDir) || "."}`
);
