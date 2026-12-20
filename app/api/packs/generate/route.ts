import { NextResponse } from "next/server";
import { isAuthorizedAdmin } from "@/lib/cloud-packs";
import { validatePack } from "@/lib/validate";

export const runtime = "nodejs";

function slug(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
}

export async function POST(request: Request) {
  if (!isAuthorizedAdmin(request)) {
    return NextResponse.json({ error: "Mã quản lý không đúng hoặc chưa được cấu hình." }, { status: 401 });
  }
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "Chưa cấu hình OPENAI_API_KEY trên máy chủ. Bạn vẫn có thể tải file đã trích xuất hoặc dùng JSON." }, { status: 503 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Yêu cầu không phải JSON hợp lệ." }, { status: 400 });
  }
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return NextResponse.json({ error: "Yêu cầu phải là một đối tượng JSON." }, { status: 400 });
  }
  const input = payload as Record<string, unknown>;
  if (input.confirmedToSend !== true) {
    return NextResponse.json({ error: "Cần xác nhận đồng ý gửi văn bản tới OpenAI trước khi tạo nháp." }, { status: 400 });
  }

  const fields = ["title", "grade", "term", "year", "book"] as const;
  const values = Object.fromEntries(fields.map((field) => [field, typeof input[field] === "string" ? input[field].trim() : ""])) as Record<(typeof fields)[number], string>;
  const sourceText = typeof input.sourceText === "string" ? input.sourceText.trim() : "";
  const maximums = { title: 120, grade: 20, term: 40, year: 20, book: 80 };
  if (fields.some((field) => !values[field] || values[field].length > maximums[field]) || values.title.length < 4 || sourceText.length < 60) {
    return NextResponse.json({ error: "Cần đủ tên bộ đề, lớp, học kỳ, năm học, sách và ít nhất 60 ký tự nội dung." }, { status: 400 });
  }
  if (sourceText.length > 20_000) {
    return NextResponse.json({ error: "Nội dung gửi tạo nháp tối đa 20.000 ký tự." }, { status: 413 });
  }

  const system = `Bạn là giáo viên tiếng Anh THCS có kinh nghiệm. Chuyển phần tài liệu nguồn thành một bộ ôn tập bằng tiếng Việt, giữ câu hỏi tiếng Anh khi phù hợp. Chỉ xuất JSON hợp lệ, không markdown. Không bịa dữ kiện về tài liệu; câu trắc nghiệm cần đúng ngữ pháp và có đúng một đáp án. Mỗi đáp án cần giải thích ngắn, rõ. Giáo viên sẽ kiểm tra lại trước khi dùng.\n\nCấu trúc JSON bắt buộc: {"ma":"...","tieuDe":"...","moTa":"...","lop":"...","hocKy":"...","namHoc":"...","sach":"...","phan":[...]}. Trong phan, dùng các loại: ghi-chu với the:[{tieuDe,congThuc,giaiThich,meo}], trac-nghiem với nhom:[{tieuDe,huongDan,cau:[{ma,de,dapAn:["A","B","C","D"],dung:0,giaiThich}]}], viet-cau với dang:[{tieuDe,kieu:"viet-lai",cau:[{ma,de,dapAn:["..."],giaiThich}]}]. Mã câu và phần chỉ gồm chữ thường, số, gạch ngang. Mỗi bộ nên có tối đa 8 ghi chú và 12 câu trắc nghiệm, ưu tiên nội dung có căn cứ trong nguồn. Nếu nguồn quá ngắn hoặc mơ hồ, tạo ít câu hơn thay vì đoán.`;
  const user = `Thông tin bộ đề:\nTên: ${values.title}\nLớp: ${values.grade}\nHọc kỳ: ${values.term}\nNăm học: ${values.year}\nSách: ${values.book}\n\nTài liệu đã trích xuất:\n${sourceText}`;

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        temperature: 0.2,
        max_tokens: 5000,
        response_format: { type: "json_object" },
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
      }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!response.ok) {
      return NextResponse.json({ error: response.status === 429 ? "Dịch vụ AI đang bận hoặc đã hết hạn mức. Thử lại sau." : "Không tạo được nháp từ dịch vụ AI. Kiểm tra cấu hình khóa và thử lại." }, { status: response.status === 429 ? 429 : 502 });
    }
    const result = await response.json();
    const content = result.choices?.[0]?.message?.content;
    if (typeof content !== "string") return NextResponse.json({ error: "Dịch vụ AI không trả về nội dung hợp lệ." }, { status: 502 });
    const generated = JSON.parse(content) as Record<string, unknown>;
    const candidate = {
      ...generated,
      ma: slug(`${values.title}-${values.grade}-${values.term}`),
      tieuDe: values.title,
      lop: values.grade,
      hocKy: values.term,
      namHoc: values.year,
      sach: values.book,
    };
    const validated = validatePack(candidate);
    if (!validated.ok) {
      return NextResponse.json({ error: "Bản nháp chưa đúng cấu trúc bộ đề. Thử rút gọn tài liệu hoặc chỉnh lại nội dung nguồn.", details: validated.errors }, { status: 422 });
    }
    return NextResponse.json({ data: candidate });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      return NextResponse.json({ error: "AI phản hồi quá lâu. Hãy rút ngắn tài liệu rồi thử lại." }, { status: 504 });
    }
    return NextResponse.json({ error: "Không đọc được phản hồi AI. Thử lại hoặc nhập file JSON." }, { status: 502 });
  }
}