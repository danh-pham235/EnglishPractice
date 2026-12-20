import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { deleteCloudPack, isAuthorizedAdmin, isStorageConfigured } from "@/lib/cloud-packs";
import { getPack } from "@/lib/packs";

export const runtime = "nodejs";

export async function DELETE(request: Request, { params }: { params: Promise<{ packId: string }> }) {
  if (!isAuthorizedAdmin(request)) {
    return NextResponse.json({ error: "Mã quản lý không đúng hoặc chưa được cấu hình." }, { status: 401 });
  }
  const { packId } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(packId)) {
    return NextResponse.json({ error: "Mã bộ đề không hợp lệ." }, { status: 400 });
  }
  if (getPack(packId)) {
    return NextResponse.json({ error: "Bộ đề gốc trong dự án không thể xóa tại đây." }, { status: 409 });
  }
  if (!isStorageConfigured()) {
    return NextResponse.json({ error: "Chưa cấu hình Supabase Storage trên máy chủ." }, { status: 503 });
  }
  try {
    await deleteCloudPack(packId);
    revalidatePath("/");
    return NextResponse.json({ message: "Đã xóa bộ ôn tập." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Không thể xóa bộ đề.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}