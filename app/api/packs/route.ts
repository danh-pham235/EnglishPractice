import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { isAuthorizedAdmin, isStorageConfigured, listAllSummaries, saveCloudPack } from "@/lib/cloud-packs";
import { getPack, listSummaries } from "@/lib/packs";
import { validatePack } from "@/lib/validate";

export const runtime = "nodejs";

export async function GET() {
  const local = listSummaries();
  const result = await listAllSummaries(local.packs);
  return NextResponse.json({ ...result, problems: local.problems });
}

export async function POST(request: Request) {
  if (!isAuthorizedAdmin(request)) {
    return NextResponse.json({ error: "Mã quản lý không đúng hoặc chưa được cấu hình." }, { status: 401 });
  }
  if (!isStorageConfigured()) {
    return NextResponse.json({ error: "Chưa cấu hình Supabase Storage trên máy chủ." }, { status: 503 });
  }
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 1_000_000) return NextResponse.json({ error: "File vượt quá giới hạn 1 MB." }, { status: 413 });

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Nội dung gửi lên không phải JSON hợp lệ." }, { status: 400 });
  }
  const result = validatePack(input);
  if (!result.ok) return NextResponse.json({ error: "Bộ đề chưa hợp lệ.", details: result.errors }, { status: 400 });
  if (getPack(result.pack.id)) {
    return NextResponse.json({ error: "Mã này đã được dùng cho bộ đề trong dự án. Hãy chọn một mã khác." }, { status: 409 });
  }

  try {
    await saveCloudPack(result.pack);
    revalidatePath("/");
    revalidatePath(`/luyen/${result.pack.id}`);
    return NextResponse.json({ pack: result.pack, message: "Đã xuất bản bộ ôn tập." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Không thể lưu bộ đề.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}