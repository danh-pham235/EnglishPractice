import fs from "fs";
import path from "path";
import seed from "@/content/packs/anh9-hk1.json";
import { summarize } from "./stats";
import type { ContentProblem, Pack, PackSummary } from "./types";
import { validatePack } from "./validate";

const DIR = path.join(process.cwd(), "content", "packs");

type RawFile = { file: string; data: unknown; parseError?: string };

function readDir(): RawFile[] {
  try {
    if (!fs.existsSync(DIR)) return [];
    return fs
      .readdirSync(DIR)
      .filter((file) => file.endsWith(".json"))
      .sort((a, b) => a.localeCompare(b, "en"))
      .map((file) => {
        try {
          return { file, data: JSON.parse(fs.readFileSync(path.join(DIR, file), "utf8")) };
        } catch (error) {
          return { file, data: null, parseError: error instanceof Error ? error.message : "JSON lỗi" };
        }
      });
  } catch {
    return [];
  }
}

export function loadPacks(): { packs: Pack[]; problems: ContentProblem[] } {
  const rows = readDir();
  if (!rows.some((row) => row.file === "anh9-hk1.json")) {
    rows.unshift({ file: "anh9-hk1.json", data: seed });
  }
  const packs: Pack[] = [];
  const problems: ContentProblem[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    if (row.parseError) {
      problems.push({ file: row.file, errors: [`Không đọc được JSON: ${row.parseError}`] });
      continue;
    }
    const result = validatePack(row.data);
    if (!result.ok) {
      problems.push({ file: row.file, errors: result.errors });
      continue;
    }
    if (seen.has(result.pack.id)) continue;
    seen.add(result.pack.id);
    packs.push(result.pack);
  }
  packs.sort((a, b) => {
    if (a.id === "anh9-hk1") return -1;
    if (b.id === "anh9-hk1") return 1;
    return a.title.localeCompare(b.title, "vi");
  });
  return { packs, problems };
}

export function getPack(id: string) {
  return loadPacks().packs.find((pack) => pack.id === id) ?? null;
}

export function listSummaries(): { packs: PackSummary[]; problems: ContentProblem[] } {
  const { packs, problems } = loadPacks();
  return { packs: packs.map(summarize), problems };
}

export function writePackFile(id: string, data: unknown) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    throw new Error("Mã không hợp lệ.");
  }
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(path.join(DIR, `${id}.json`), `${JSON.stringify(data, null, 2)}\n`, "utf8");
}
