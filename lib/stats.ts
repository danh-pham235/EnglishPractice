import type { Pack, PackSummary, Progress, Section } from "./types";

export function emptyProgress(): Progress {
  return { mc: {}, tx: {}, es: {}, esSel: "0-0" };
}

export function questionsIn(section: Section) {
  if (section.kind !== "quiz") return [];
  return section.groups.flatMap((group) => group.questions);
}

export function questionIds(pack: Pack) {
  return pack.sections.flatMap((section) => questionsIn(section).map((question) => question.id));
}

export function summarize(pack: Pack): PackSummary {
  let noteCount = 0;
  let writingCount = 0;
  let speakCount = 0;
  let essayCount = 0;
  const answers: Record<string, number> = {};
  for (const section of pack.sections) {
    if (section.kind === "notes") noteCount += section.notes.length;
    if (section.kind === "writing") {
      writingCount += section.blocks.reduce((sum, block) => sum + block.items.length, 0);
    }
    if (section.kind === "speak") speakCount += section.parts.length;
    if (section.kind === "essay") {
      essayCount += section.units.reduce((sum, unit) => sum + unit.topics.length, 0);
    }
    for (const question of questionsIn(section)) answers[question.id] = question.answer;
  }
  return {
    id: pack.id,
    title: pack.title,
    subtitle: pack.subtitle,
    grade: pack.grade,
    term: pack.term,
    year: pack.year,
    book: pack.book,
    questionIds: questionIds(pack),
    answers,
    noteCount,
    writingCount,
    speakCount,
    essayCount,
  };
}

export function correctCount(pack: Pack, progress: Progress) {
  let correct = 0;
  let answered = 0;
  for (const section of pack.sections) {
    for (const question of questionsIn(section)) {
      const picked = progress.mc[question.id];
      if (picked === undefined) continue;
      answered += 1;
      if (picked === question.answer) correct += 1;
    }
  }
  return { answered, correct, total: questionIds(pack).length };
}
