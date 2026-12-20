export type Choice = {
  id: string;
  prompt?: string;
  options: string[];
  answer: number;
  explain: string;
  sign?: string;
  lines?: string[];
};

export type QuizGroup = {
  title: string;
  instruction?: string;
  passage?: { title?: string; source?: string; paragraphs: string[] };
  fill?: { bank: string[]; lines: string[] };
  questions: Choice[];
};

export type NoteCard = {
  title: string;
  form: string;
  explain: string;
  tip: string;
};

export type WritingKind = "word" | "rewrite" | "order";

export type WritingItem = {
  id: string;
  prompt: string;
  cue?: string;
  lead?: string;
  tail?: string;
  answers: string[];
  explain?: string;
};

export type WritingBlock = {
  title: string;
  kind: WritingKind;
  items: WritingItem[];
};

export type SpeakPart = {
  title: string;
  hint?: string;
  questions: { ask: string; sample: string }[];
};

export type EssayUnit = {
  title: string;
  topics: string[];
  hints: string;
  sampleTopic: number;
  sample: string;
};

export type Section =
  | { id: string; nav: string; title: string; kind: "notes"; notes: NoteCard[] }
  | { id: string; nav: string; title: string; kind: "quiz"; tips?: string[]; groups: QuizGroup[] }
  | { id: string; nav: string; title: string; kind: "writing"; tips?: string[]; blocks: WritingBlock[] }
  | { id: string; nav: string; title: string; kind: "speak"; parts: SpeakPart[] }
  | {
      id: string;
      nav: string;
      title: string;
      kind: "essay";
      min: number;
      max: number;
      units: EssayUnit[];
    };

export type Pack = {
  id: string;
  title: string;
  subtitle: string;
  grade: string;
  term: string;
  year: string;
  book: string;
  sections: Section[];
};

export type PackSummary = {
  id: string;
  title: string;
  subtitle: string;
  grade: string;
  term: string;
  year: string;
  book: string;
  questionIds: string[];
  answers: Record<string, number>;
  noteCount: number;
  writingCount: number;
  speakCount: number;
  essayCount: number;
};

export type Progress = {
  mc: Record<string, number>;
  tx: Record<string, string>;
  es: Record<string, string>;
  esSel: string;
};

export type ContentProblem = { file: string; errors: string[] };
