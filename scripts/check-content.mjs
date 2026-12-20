import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
require.extensions[".ts"] = (module, filename) => {
  const source = fs.readFileSync(filename, "utf8");
  const javascript = ts.transpile(source, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 });
  module._compile(javascript, filename);
};

const { validatePack } = require("../lib/validate.ts");
const directory = path.join(process.cwd(), "content", "packs");
const files = fs.readdirSync(directory).filter((file) => file.endsWith(".json")).sort();
let failed = false;

for (const file of files) {
  try {
    const data = JSON.parse(fs.readFileSync(path.join(directory, file), "utf8"));
    const result = validatePack(data);
    if (result.ok) console.log(`OK  ${file} (${result.pack.sections.length} phần)`);
    else {
      failed = true;
      console.error(`LỖI ${file}`);
      result.errors.forEach((error) => console.error(`  - ${error}`));
    }
  } catch (error) {
    failed = true;
    console.error(`LỖI ${file}: ${error instanceof Error ? error.message : "Không đọc được file."}`);
  }
}

if (!files.length) {
  console.error("Không tìm thấy file JSON nào trong content/packs.");
  process.exitCode = 1;
} else if (failed) {
  process.exitCode = 1;
}