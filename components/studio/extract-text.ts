const MAX_EXTRACTED_CHARACTERS = 20_000;

function limitText(value: string) {
  return value.replace(/\u0000/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX_EXTRACTED_CHARACTERS);
}

export async function extractStudyText(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase();
  const buffer = await file.arrayBuffer();

  if (extension === "docx") {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ arrayBuffer: buffer });
    return limitText(result.value);
  }

  if (extension === "xlsx") {
    const readExcelFile = await import("read-excel-file/browser");
    const sheets = await readExcelFile.default(file, { worker: false });
    const text = sheets.map(({ sheet, data }) => {
      const rows = data.map((row) => row.map((cell) => cell instanceof Date ? cell.toLocaleDateString("vi-VN") : String(cell ?? "")).join("\t"));
      return `Trang tính: ${sheet}\n${rows.join("\n")}`;
    }).join("\n\n");
    return limitText(text);
  }

  if (extension === "pdf") {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    const document = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
    const pageCount = Math.min(document.numPages, 80);
    const pages = await Promise.all(Array.from({ length: pageCount }, async (_, index) => {
      const page = await document.getPage(index + 1);
      const content = await page.getTextContent();
      return content.items.map((item) => "str" in item ? item.str : "").filter(Boolean).join(" ");
    }));
    const text = limitText(pages.join("\n\n"));
    if (text.length < 40) throw new Error("PDF này không có lớp văn bản đọc được. Nếu đây là bản scan, cần OCR trước khi nhập.");
    return text;
  }

  throw new Error("Định dạng chưa hỗ trợ. Chọn DOCX, XLSX hoặc PDF có thể bôi đen văn bản.");
}