import { summarize } from "./stats";
import { emptyProgress } from "./stats";
import type { Pack, PackSummary, Progress } from "./types";
import { validatePack } from "./validate";

const PROGRESS = (id: string) => `phieu-on:progress:${id}`;
const LOCAL = "phieu-on:local-packs";
const THEME = "phieu-on-theme";

function canStore() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function record(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export function loadProgress(id: string): Progress {
  const empty = emptyProgress();
  if (!canStore()) return empty;
  try {
    const raw = record(JSON.parse(localStorage.getItem(PROGRESS(id)) || "null"));
    if (!raw) return empty;
    const mc: Record<string, number> = {};
    const tx: Record<string, string> = {};
    const es: Record<string, string> = {};
    const sourceMc = record(raw.mc) ?? {};
    const sourceTx = record(raw.tx) ?? {};
    const sourceEs = record(raw.es) ?? {};
    for (const [key, value] of Object.entries(sourceMc)) {
      if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 8) mc[key] = value;
    }
    for (const [key, value] of Object.entries(sourceTx)) {
      if (typeof value === "string" && value.length < 2000) tx[key] = value;
    }
    for (const [key, value] of Object.entries(sourceEs)) {
      if (typeof value === "string" && value.length < 8000) es[key] = value;
    }
    const esSel = typeof raw.esSel === "string" && /^\d+-\d+$/.test(raw.esSel) ? raw.esSel : "0-0";
    return { mc, tx, es, esSel };
  } catch {
    return empty;
  }
}

export function saveProgress(id: string, progress: Progress) {
  if (!canStore()) return;
  localStorage.setItem(PROGRESS(id), JSON.stringify(progress));
}

export function readLocalPack(id: string): Pack | null {
  const all = readLocalMap();
  const result = validatePack(all[id]);
  return result.ok ? result.pack : null;
}

export function listLocalSummaries(): PackSummary[] {
  const all = readLocalMap();
  const summaries: PackSummary[] = [];
  for (const value of Object.values(all)) {
    const result = validatePack(value);
    if (result.ok) summaries.push(summarize(result.pack));
  }
  return summaries.sort((a, b) => a.title.localeCompare(b.title, "vi"));
}

export function saveLocalPack(data: unknown) {
  const result = validatePack(data);
  if (!result.ok) return result;
  const all = readLocalMap();
  if (!all[result.pack.id] && Object.keys(all).length >= 8) {
    return { ok: false as const, errors: ["Trình duyệt này đã lưu 8 gói thử. Hãy xóa bớt một gói trên trang chủ."] };
  }
  all[result.pack.id] = data;
  localStorage.setItem(LOCAL, JSON.stringify(all));
  return result;
}

export function deleteLocalPack(id: string) {
  const all = readLocalMap();
  delete all[id];
  if (canStore()) localStorage.setItem(LOCAL, JSON.stringify(all));
}

function readLocalMap(): Record<string, unknown> {
  if (!canStore()) return {};
  try {
    const raw = record(JSON.parse(localStorage.getItem(LOCAL) || "{}"));
    return raw ?? {};
  } catch {
    return {};
  }
}

export function loadTheme(): "light" | "dark" | null {
  if (!canStore()) return null;
  const value = localStorage.getItem(THEME);
  return value === "light" || value === "dark" ? value : null;
}

export function saveTheme(theme: "light" | "dark") {
  if (!canStore()) return;
  localStorage.setItem(THEME, theme);
}
