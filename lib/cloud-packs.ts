import { summarize } from "./stats";
import type { Pack, PackSummary } from "./types";
import { validatePack } from "./validate";

type StorageConfig = { url: string; key: string; bucket: string };

function storageConfig(): StorageConfig | null {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return { url, key, bucket: process.env.SUPABASE_STORAGE_BUCKET || "revision-packs" };
}

function headers(config: StorageConfig) {
  return { apikey: config.key, Authorization: `Bearer ${config.key}` };
}

export function isStorageConfigured() {
  return Boolean(storageConfig());
}

export function isAuthorizedAdmin(request: Request) {
  const expected = process.env.CONTENT_ADMIN_TOKEN;
  const received = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!expected || !received || expected.length !== received.length) return false;
  let mismatch = 0;
  for (let index = 0; index < expected.length; index += 1) {
    mismatch |= expected.charCodeAt(index) ^ received.charCodeAt(index);
  }
  return mismatch === 0;
}

export async function loadCloudPacks(): Promise<{ packs: Pack[]; error: string | null }> {
  const config = storageConfig();
  if (!config) return { packs: [], error: null };
  const endpoint = `${config.url}/storage/v1/object/list/${encodeURIComponent(config.bucket)}`;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { ...headers(config), "Content-Type": "application/json" },
      body: JSON.stringify({ prefix: "", limit: 500, offset: 0, sortBy: { column: "name", order: "asc" } }),
      cache: "no-store",
    });
    if (!response.ok) return { packs: [], error: "Không đọc được kho nội dung Supabase Storage." };
    const objects = (await response.json()) as { name?: unknown }[];
    const files = objects.filter((object) => typeof object.name === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*\.json$/.test(object.name));
    const results = await Promise.all(
      files.map(async (object) => {
        const name = object.name as string;
        const fileUrl = `${config.url}/storage/v1/object/${encodeURIComponent(config.bucket)}/${encodeURIComponent(name)}`;
        const fileResponse = await fetch(fileUrl, { headers: headers(config), cache: "no-store" });
        if (!fileResponse.ok) return null;
        try {
          const result = validatePack(await fileResponse.json());
          return result.ok ? result.pack : null;
        } catch {
          return null;
        }
      }),
    );
    return { packs: results.filter((pack): pack is Pack => Boolean(pack)), error: null };
  } catch {
    return { packs: [], error: "Không kết nối được Supabase Storage. Kiểm tra cấu hình và thử lại." };
  }
}

export async function listAllSummaries(localPacks: PackSummary[]) {
  const cloud = await loadCloudPacks();
  const byId = new Map(localPacks.map((pack) => [pack.id, pack]));
  for (const pack of cloud.packs) {
    if (!byId.has(pack.id)) byId.set(pack.id, summarize(pack));
  }
  return { packs: [...byId.values()], storageConfigured: isStorageConfigured(), storageError: cloud.error };
}

export async function getCloudPack(id: string): Promise<Pack | null> {
  const config = storageConfig();
  if (!config || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) return null;
  try {
    const response = await fetch(
      `${config.url}/storage/v1/object/${encodeURIComponent(config.bucket)}/${encodeURIComponent(`${id}.json`)}`,
      { headers: headers(config), cache: "no-store" },
    );
    if (!response.ok) return null;
    const result = validatePack(await response.json());
    return result.ok ? result.pack : null;
  } catch {
    return null;
  }
}

export async function saveCloudPack(pack: Pack) {
  const config = storageConfig();
  if (!config) throw new Error("Chưa cấu hình Supabase Storage trên máy chủ.");
  const response = await fetch(
    `${config.url}/storage/v1/object/${encodeURIComponent(config.bucket)}/${encodeURIComponent(`${pack.id}.json`)}`,
    {
      method: "POST",
      headers: {
        ...headers(config),
        "Content-Type": "application/json",
        "x-upsert": "true",
      },
      body: JSON.stringify(pack),
      cache: "no-store",
    },
  );
  if (!response.ok) throw new Error("Không lưu được bộ đề vào Supabase Storage.");
}

export async function deleteCloudPack(id: string) {
  const config = storageConfig();
  if (!config) throw new Error("Chưa cấu hình Supabase Storage trên máy chủ.");
  const response = await fetch(`${config.url}/storage/v1/object/${encodeURIComponent(config.bucket)}`, {
    method: "DELETE",
    headers: { ...headers(config), "Content-Type": "application/json" },
    body: JSON.stringify({ prefixes: [`${id}.json`] }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Không xóa được bộ đề khỏi Supabase Storage.");
}