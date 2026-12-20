import { countWords } from "./text";
import type {
  Choice,
  EssayUnit,
  NoteCard,
  Pack,
  QuizGroup,
  Section,
  SpeakPart,
  WritingBlock,
  WritingItem,
} from "./types";

export type Validation = { ok: true; pack: Pack } | { ok: false; errors: string[] };

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LETTERS = "ABCDE";

function isObj(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, min: number, max: number) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) return null;
  return trimmed;
}

export function validatePack(input: unknown): Validation {
  const errors: string[] = [];
  if (!isObj(input)) return { ok: false, errors: ["File phải là một đối tượng JSON, không phải mảng hay chữ."] };

  const id = text(input.ma, 2, 40);
  if (!id || !ID.test(id)) errors.push('Thiếu "ma": chữ thường, số và dấu gạch ngang, ví dụ anh9-hk1.');
  const title = text(input.tieuDe, 4, 160);
  if (!title) errors.push('Thiếu "tieuDe" (4–160 ký tự).');
  const subtitle = text(input.moTa, 4, 400);
  if (!subtitle) errors.push('Thiếu "moTa" (một câu mô tả tập đề cương).');
  const grade = text(input.lop, 1, 20);
  if (!grade) errors.push('Thiếu "lop", ví dụ "9".');
  const term = text(input.hocKy, 1, 40);
  if (!term) errors.push('Thiếu "hocKy", ví dụ "Học kỳ I".');
  const year = text(input.namHoc, 4, 20);
  if (!year) errors.push('Thiếu "namHoc", ví dụ "2026–2027".');
  const book = text(input.sach, 2, 80);
  if (!book) errors.push('Thiếu "sach", ví dụ "Global Success".');

  const rawSections = Array.isArray(input.phan) ? input.phan : null;
  if (!rawSections || rawSections.length < 1 || rawSections.length > 12) {
    errors.push('"phan" phải là mảng từ 1 đến 12 phần ôn.');
  }

  const seenSection = new Set<string>();
  const seenQuestion = new Set<string>();
  const sections: Section[] = [];

  rawSections?.forEach((raw, index) => {
    const label = `Phần ${index + 1}`;
    if (!isObj(raw)) {
      errors.push(`${label} không phải đối tượng.`);
      return;
    }
    const sectionId = text(raw.ma, 2, 40);
    const nav = text(raw.tenNgan, 2, 32);
    const sectionTitle = text(raw.tieuDe, 4, 160);
    const kind = text(raw.loai, 2, 20);
    if (!sectionId || !ID.test(sectionId)) errors.push(`${label}: "ma" chưa đúng dạng (chữ thường, gạch ngang).`);
    if (sectionId && seenSection.has(sectionId)) errors.push(`${label}: mã "${sectionId}" bị trùng.`);
    if (sectionId) seenSection.add(sectionId);
    if (!nav) errors.push(`${label}: thiếu "tenNgan" (tên trên thanh chọn, tối đa 32 ký tự).`);
    if (!sectionTitle) errors.push(`${label}: thiếu "tieuDe".`);
    if (!sectionId || !nav || !sectionTitle || !kind) return;

    const where = `${label} (${nav})`;
    if (kind === "ghi-chu") {
      const notes = readNotes(raw.the, where, errors);
      if (notes.length) sections.push({ id: sectionId, nav, title: sectionTitle, kind: "notes", notes });
      return;
    }
    if (kind === "trac-nghiem") {
      const groups = readGroups(raw.nhom, where, errors, seenQuestion);
      const tips = readTips(raw.meo, where, errors);
      if (groups.length) {
        sections.push({ id: sectionId, nav, title: sectionTitle, kind: "quiz", tips, groups });
      }
      return;
    }
    if (kind === "viet-cau") {
      const blocks = readBlocks(raw.dang, where, errors, seenQuestion);
      const tips = readTips(raw.meo, where, errors);
      if (blocks.length) {
        sections.push({ id: sectionId, nav, title: sectionTitle, kind: "writing", tips, blocks });
      }
      return;
    }
    if (kind === "noi") {
      const parts = readSpeak(raw.chuDe, where, errors);
      if (parts.length) sections.push({ id: sectionId, nav, title: sectionTitle, kind: "speak", parts });
      return;
    }
    if (kind === "viet-doan") {
      const essay = readEssay(raw, where, errors);
      if (essay) {
        sections.push({ id: sectionId, nav, title: sectionTitle, kind: "essay", ...essay });
      }
      return;
    }
    errors.push(`${where}: "loai" phải là ghi-chu, trac-nghiem, viet-cau, noi hoặc viet-doan.`);
  });

  if (!id || !title || !subtitle || !grade || !term || !year || !book || errors.length || !sections.length) {
    return { ok: false, errors: errors.length ? errors.slice(0, 40) : ["Tập đề cương chưa có phần nào hợp lệ."] };
  }

  return {
    ok: true,
    pack: { id, title, subtitle, grade, term, year, book, sections },
  };
}

function readTips(value: unknown, where: string, errors: string[]) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length > 8) {
    errors.push(`${where}: "meo" phải là danh sách tối đa 8 câu.`);
    return undefined;
  }
  const tips: string[] = [];
  value.forEach((item, index) => {
    const line = text(item, 4, 240);
    if (!line) errors.push(`${where}: mẹo ${index + 1} cần từ 4 đến 240 ký tự.`);
    else tips.push(line);
  });
  return tips;
}

function readNotes(value: unknown, where: string, errors: string[]) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 24) {
    errors.push(`${where}: "the" cần từ 1 đến 24 thẻ ghi chú.`);
    return [];
  }
  const notes: NoteCard[] = [];
  value.forEach((item, index) => {
    const name = `${where}, thẻ ${index + 1}`;
    if (!isObj(item)) {
      errors.push(`${name} không phải đối tượng.`);
      return;
    }
    const title = text(item.tieuDe, 2, 80);
    const form = text(item.congThuc, 2, 280);
    const explain = text(item.giaiThich, 8, 700);
    const tip = text(item.meo, 4, 280);
    if (!title || !form || !explain || !tip) {
      errors.push(`${name} cần đủ tieuDe, congThuc, giaiThich, meo.`);
      return;
    }
    notes.push({ title, form, explain, tip });
  });
  return notes;
}

function readChoice(item: unknown, where: string, errors: string[], seen: Set<string>): Choice | null {
  if (!isObj(item)) {
    errors.push(`${where} không phải đối tượng.`);
    return null;
  }
  const id = text(item.ma, 2, 40);
  if (!id || !ID.test(id)) errors.push(`${where}: "ma" câu hỏi chưa đúng dạng.`);
  if (id && seen.has(id)) errors.push(`${where}: mã câu "${id}" bị trùng trong cả tập.`);
  if (id) seen.add(id);
  const prompt = item.de === undefined ? undefined : text(item.de, 1, 500) ?? undefined;
  if (item.de !== undefined && !prompt) errors.push(`${where}: "de" quá dài hoặc rỗng.`);
  const options = Array.isArray(item.dapAn)
    ? item.dapAn.map((option) => text(option, 1, 240)).filter((option): option is string => Boolean(option))
    : [];
  if (!Array.isArray(item.dapAn) || options.length < 2 || options.length > 6 || options.length !== item.dapAn.length) {
    errors.push(`${where}: "dapAn" cần 2–6 phương án, mỗi phương án tối đa 240 ký tự.`);
  }
  const answer = item.dung;
  if (typeof answer !== "number" || !Number.isInteger(answer) || answer < 0 || answer >= options.length) {
    errors.push(`${where}: "dung" phải là số thứ tự đáp án đúng, bắt đầu từ 0.`);
  }
  const explain = text(item.giaiThich, 2, 800);
  if (!explain) errors.push(`${where}: thiếu "giaiThich".`);
  const sign = item.bien === undefined ? undefined : text(item.bien, 1, 80) ?? undefined;
  if (item.bien !== undefined && !sign) errors.push(`${where}: "bien" tối đa 80 ký tự.`);
  const lines = readLines(item.dong, where, errors);
  if (!id || !explain || options.length < 2 || typeof answer !== "number") return null;
  return { id, prompt: prompt || undefined, options, answer, explain, sign, lines };
}

function readLines(value: unknown, where: string, errors: string[]) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length < 1 || value.length > 8) {
    errors.push(`${where}: "dong" phải là 1–8 dòng hội thoại.`);
    return undefined;
  }
  const lines: string[] = [];
  value.forEach((line, index) => {
    const row = text(line, 1, 240);
    if (!row) errors.push(`${where}: dòng ${index + 1} không hợp lệ.`);
    else lines.push(row);
  });
  return lines.length ? lines : undefined;
}

function readGroups(value: unknown, where: string, errors: string[], seen: Set<string>) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 20) {
    errors.push(`${where}: "nhom" cần từ 1 đến 20 nhóm câu.`);
    return [];
  }
  const groups: QuizGroup[] = [];
  value.forEach((item, index) => {
    const name = `${where}, nhóm ${index + 1}`;
    if (!isObj(item)) {
      errors.push(`${name} không phải đối tượng.`);
      return;
    }
    const title = text(item.tieuDe, 2, 120);
    if (!title) errors.push(`${name}: thiếu "tieuDe".`);
    const instruction = item.huongDan === undefined ? undefined : text(item.huongDan, 4, 400) ?? undefined;
    if (item.huongDan !== undefined && !instruction) errors.push(`${name}: "huongDan" không hợp lệ.`);
    const passage = readPassage(item.baiDoc, name, errors);
    const fill = readFill(item.dien, name, errors);
    const questionsRaw = Array.isArray(item.cau) ? item.cau : null;
    if (!questionsRaw || questionsRaw.length < 1 || questionsRaw.length > 40) {
      errors.push(`${name}: "cau" cần từ 1 đến 40 câu.`);
      return;
    }
    const questions = questionsRaw
      .map((question, questionIndex) => readChoice(question, `${name}, câu ${questionIndex + 1}`, errors, seen))
      .filter((question): question is Choice => Boolean(question));
    if (fill && questions.length) {
      const same = questions.every(
        (question) => question.options.length === fill.bank.length && question.options.every((option, i) => option === fill.bank[i]),
      );
      if (!same) {
        errors.push(`${name}: mỗi chỗ trống phải dùng đúng các câu trong "kho", cùng thứ tự.`);
      }
      const blanks = fill.lines.join(" ").match(/\{(\d+)\}/g) ?? [];
      if (blanks.length !== questions.length) {
        errors.push(`${name}: số chỗ {1}, {2}... trong hội thoại phải bằng số câu.`);
      }
    }
    if (!title || !questions.length) return;
    groups.push({ title, instruction, passage, fill, questions });
  });
  return groups;
}

function readPassage(value: unknown, where: string, errors: string[]) {
  if (value === undefined) return undefined;
  if (!isObj(value) || !Array.isArray(value.doan) || value.doan.length < 1 || value.doan.length > 8) {
    errors.push(`${where}: "baiDoc.doan" cần 1–8 đoạn.`);
    return undefined;
  }
  const paragraphs: string[] = [];
  value.doan.forEach((paragraph, index) => {
    const row = text(paragraph, 20, 2500);
    if (!row) errors.push(`${where}: đoạn ${index + 1} của bài đọc cần 20–2500 ký tự.`);
    else paragraphs.push(row);
  });
  const title = value.tieuDe === undefined ? undefined : text(value.tieuDe, 2, 120) ?? undefined;
  const source = value.nguon === undefined ? undefined : text(value.nguon, 2, 160) ?? undefined;
  if (!paragraphs.length) return undefined;
  return { title, source, paragraphs };
}

function readFill(value: unknown, where: string, errors: string[]) {
  if (value === undefined) return undefined;
  if (!isObj(value)) {
    errors.push(`${where}: "dien" không phải đối tượng.`);
    return undefined;
  }
  const bank = Array.isArray(value.kho)
    ? value.kho.map((line) => text(line, 1, 240)).filter((line): line is string => Boolean(line))
    : [];
  const lines = Array.isArray(value.thoai)
    ? value.thoai.map((line) => text(line, 1, 300)).filter((line): line is string => Boolean(line))
    : [];
  if (bank.length < 2 || bank.length > 6 || !Array.isArray(value.kho) || bank.length !== value.kho.length) {
    errors.push(`${where}: "dien.kho" cần 2–6 câu chọn.`);
  }
  if (lines.length < 2 || !Array.isArray(value.thoai) || lines.length !== value.thoai.length) {
    errors.push(`${where}: "dien.thoai" cần các dòng hội thoại, dùng {1}, {2} cho chỗ trống.`);
  }
  if (bank.length < 2 || lines.length < 2) return undefined;
  if (bank.length > LETTERS.length) errors.push(`${where}: kho đáp án tối đa ${LETTERS.length} câu.`);
  return { bank, lines };
}

function readBlocks(value: unknown, where: string, errors: string[], seen: Set<string>) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 8) {
    errors.push(`${where}: "dang" cần 1–8 dạng bài viết câu.`);
    return [];
  }
  const kinds: Record<string, WritingBlock["kind"]> = {
    "dang-tu": "word",
    "viet-lai": "rewrite",
    "sap-xep": "order",
  };
  const blocks: WritingBlock[] = [];
  value.forEach((item, index) => {
    const name = `${where}, dạng ${index + 1}`;
    if (!isObj(item)) {
      errors.push(`${name} không phải đối tượng.`);
      return;
    }
    const title = text(item.tieuDe, 2, 80);
    const kind = typeof item.kieu === "string" ? kinds[item.kieu] : undefined;
    if (!title) errors.push(`${name}: thiếu "tieuDe".`);
    if (!kind) errors.push(`${name}: "kieu" phải là dang-tu, viet-lai hoặc sap-xep.`);
    const rawItems = Array.isArray(item.cau) ? item.cau : [];
    if (!rawItems.length || rawItems.length > 30) errors.push(`${name}: "cau" cần 1–30 câu.`);
    const items: WritingItem[] = [];
    rawItems.forEach((raw, itemIndex) => {
      const rowName = `${name}, câu ${itemIndex + 1}`;
      if (!isObj(raw)) {
        errors.push(`${rowName} không phải đối tượng.`);
        return;
      }
      const id = text(raw.ma, 2, 40);
      if (!id || !ID.test(id)) errors.push(`${rowName}: thiếu "ma" hợp lệ.`);
      if (id && seen.has(id)) errors.push(`${rowName}: mã "${id}" bị trùng.`);
      if (id) seen.add(id);
      const prompt = text(raw.de, 4, 400);
      if (!prompt) errors.push(`${rowName}: thiếu "de".`);
      const answers = Array.isArray(raw.dapAn)
        ? raw.dapAn.map((answer) => text(answer, 1, 300)).filter((answer): answer is string => Boolean(answer))
        : [];
      if (!answers.length || !Array.isArray(raw.dapAn) || answers.length !== raw.dapAn.length) {
        errors.push(`${rowName}: "dapAn" cần ít nhất một câu được chấp nhận.`);
      }
      const cue = raw.goiY === undefined ? undefined : text(raw.goiY, 1, 40) ?? undefined;
      const lead = raw.batDau === undefined ? undefined : text(raw.batDau, 1, 40) ?? undefined;
      const tail = raw.ketThuc === undefined ? undefined : text(raw.ketThuc, 1, 40) ?? undefined;
      const explain = raw.giaiThich === undefined ? undefined : text(raw.giaiThich, 2, 500) ?? undefined;
      if (!id || !prompt || !answers.length || !kind) return;
      items.push({ id, prompt, cue, lead, tail, answers, explain });
    });
    if (title && kind && items.length) blocks.push({ title, kind, items });
  });
  return blocks;
}

function readSpeak(value: unknown, where: string, errors: string[]) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 8) {
    errors.push(`${where}: "chuDe" cần 1–8 chủ đề nói.`);
    return [];
  }
  const parts: SpeakPart[] = [];
  value.forEach((item, index) => {
    const name = `${where}, chủ đề ${index + 1}`;
    if (!isObj(item)) {
      errors.push(`${name} không phải đối tượng.`);
      return;
    }
    const title = text(item.tieuDe, 2, 80);
    const hint = item.goiY === undefined ? undefined : text(item.goiY, 4, 240) ?? undefined;
    if (!title) errors.push(`${name}: thiếu "tieuDe".`);
    const rawQuestions = Array.isArray(item.cau) ? item.cau : [];
    if (rawQuestions.length < 1 || rawQuestions.length > 12) errors.push(`${name}: cần 1–12 câu hỏi.`);
    const questions: SpeakPart["questions"] = [];
    rawQuestions.forEach((raw, questionIndex) => {
      if (!isObj(raw)) {
        errors.push(`${name}, câu ${questionIndex + 1} không phải đối tượng.`);
        return;
      }
      const ask = text(raw.hoi, 8, 240);
      const sample = text(raw.mau, 8, 600);
      if (!ask || !sample) errors.push(`${name}, câu ${questionIndex + 1} cần "hoi" và "mau".`);
      else questions.push({ ask, sample });
    });
    if (title && questions.length) parts.push({ title, hint, questions });
  });
  return parts;
}

function readEssay(raw: Record<string, unknown>, where: string, errors: string[]) {
  const min = raw.toiThieu;
  const max = raw.toiDa;
  if (typeof min !== "number" || typeof max !== "number" || min < 40 || max > 250 || min >= max) {
    errors.push(`${where}: "toiThieu" và "toiDa" phải là số từ, 40 ≤ tối thiểu < tối đa ≤ 250.`);
    return null;
  }
  if (!Array.isArray(raw.chuDe) || raw.chuDe.length < 1 || raw.chuDe.length > 12) {
    errors.push(`${where}: "chuDe" cần 1–12 unit.`);
    return null;
  }
  const units: EssayUnit[] = [];
  raw.chuDe.forEach((item, index) => {
    const name = `${where}, unit ${index + 1}`;
    if (!isObj(item)) {
      errors.push(`${name} không phải đối tượng.`);
      return;
    }
    const title = text(item.tieuDe, 2, 80);
    const hints = text(item.goiY, 8, 400);
    const topics = Array.isArray(item.de)
      ? item.de.map((topic) => text(topic, 8, 200)).filter((topic): topic is string => Boolean(topic))
      : [];
    if (!title || !hints || topics.length < 1 || topics.length > 6 || !Array.isArray(item.de) || topics.length !== item.de.length) {
      errors.push(`${name} cần tieuDe, goiY, và 1–6 đề trong "de".`);
      return;
    }
    const sampleTopic = item.baiMauChoDe;
    const sample = text(item.baiMau, 40, 2500);
    if (typeof sampleTopic !== "number" || sampleTopic < 0 || sampleTopic >= topics.length) {
      errors.push(`${name}: "baiMauChoDe" phải là số thứ tự đề (bắt đầu từ 0) mà bài mẫu trả lời.`);
    }
    if (!sample) {
      errors.push(`${name}: thiếu "baiMau".`);
      return;
    }
    const words = countWords(sample);
    if (words < min || words > max) {
      errors.push(`${name}: bài mẫu đang ${words} từ, cần nằm trong khoảng ${min}–${max}.`);
    }
    if (typeof sampleTopic !== "number") return;
    units.push({ title, topics, hints, sampleTopic, sample });
  });
  if (!units.length) return null;
  return { min, max, units };
}
