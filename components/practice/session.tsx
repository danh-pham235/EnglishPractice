"use client";

import { useEffect, useMemo, useState } from "react";
import type { EssayUnit, Pack, Progress, Section, WritingItem } from "@/lib/types";
import { correctCount, emptyProgress, questionsIn } from "@/lib/stats";
import { loadProgress, saveProgress } from "@/lib/progress";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

function normalizeAnswer(value: string) {
  return value.toLowerCase().replace(/[’‘`]/g, "'").replace(/[.,!?;:"→]/g, " ").replace(/\s+/g, " ").trim();
}

function sectionCount(section: Section) {
  if (section.kind === "quiz") return `${questionsIn(section).length} câu`;
  if (section.kind === "notes") return `${section.notes.length} ghi nhớ`;
  if (section.kind === "writing") return `${section.blocks.reduce((sum, block) => sum + block.items.length, 0)} bài viết`;
  if (section.kind === "speak") return `${section.parts.reduce((sum, part) => sum + part.questions.length, 0)} câu hỏi`;
  return `${section.units.reduce((sum, unit) => sum + unit.topics.length, 0)} đề viết`;
}

  function SectionIcon({ kind }: { kind: Section["kind"] }) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="section-icon">
        {kind === "notes" && <><path d="M5 4.5h14v15H5z" /><path d="M8 8h8M8 12h8M8 16h5" /></>}
        {kind === "quiz" && <><circle cx="12" cy="12" r="8.5" /><path d="m8.5 12 2.2 2.2 4.8-5" /></>}
        {kind === "writing" && <><path d="m4 16.8-.8 4 4-.8L19 8.2 15.8 5z" /><path d="m14.5 6.3 3.2 3.2M4 4.5h6" /></>}
        {kind === "speak" && <><path d="M5 5.5h14v11H11l-4.5 3v-3H5z" /><path d="M8.5 9.5h7M8.5 13h4" /></>}
        {kind === "essay" && <><path d="M6 3.5h8l4 4v13H6z" /><path d="M14 3.5v4h4M9 12h6M9 15.5h6" /></>}
      </svg>
    );
  }

function QuizSection({ section, progress, onAnswer }: {
  section: Extract<Section, { kind: "quiz" }>;
  progress: Progress;
  onAnswer: (questionId: string, answer: number) => void;
}) {
  return (
    <div className="lesson-stack">
      {section.tips?.length ? (
        <details className="study-tips">
          <summary>Mẹo làm bài</summary>
          <ul>{section.tips.map((tip) => <li key={tip}>{tip}</li>)}</ul>
        </details>
      ) : null}
      {section.groups.map((group, groupIndex) => (
        <section className="lesson-group" id={`group-${groupIndex}`} key={group.title}>
          <div className="group-heading">
            <span className="group-index" aria-hidden="true">{String(groupIndex + 1).padStart(2, "0")}</span>
            <div className="group-heading-copy">
              <h3>{group.title}</h3>
              {group.instruction && <p>{group.instruction}</p>}
            </div>
            <span className="group-count">{group.questions.length} câu</span>
          </div>
          {group.passage && (
            <div className="reading-passage">
              {group.passage.title && <h4>{group.passage.title}</h4>}
              {group.passage.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
              {group.passage.source && <small>{group.passage.source}</small>}
            </div>
          )}
          {group.fill && (
            <div className="fill-passage" aria-label="Đoạn hội thoại có chỗ trống">
              {group.fill.bank.length > 0 && <p className="word-bank">{group.fill.bank.join(" / ")}</p>}
              {group.fill.lines.map((line, index) => <p key={index}>{line.replace(/\{(\d+)\}/g, "________ ($1)")}</p>)}
            </div>
          )}
          {group.questions.map((question, questionIndex) => {
            const picked = progress.mc[question.id];
            const answered = picked !== undefined;
            const isCorrect = picked === question.answer;
            return (
              <article className="question" id={`question-${question.id}`} key={question.id}>
                <h4><span className="question-number">{questionIndex + 1}</span>{question.prompt || "Chọn đáp án đúng nhất."}</h4>
                {question.sign && <div className="sign-board">{question.sign}</div>}
                {question.lines && <ul className="dialogue-lines">{question.lines.map((line) => <li key={line}>{line}</li>)}</ul>}
                <div className="answer-options">
                  {question.options.map((option, optionIndex) => (
                    <button
                      className={`answer-option${answered && optionIndex === question.answer ? " is-correct" : ""}${answered && picked === optionIndex && !isCorrect ? " is-wrong" : ""}`}
                      key={`${question.id}-${optionIndex}`}
                      type="button"
                      disabled={answered}
                      onClick={() => onAnswer(question.id, optionIndex)}
                      aria-label={`${LETTERS[optionIndex]}. ${option}`}
                    >
                      <span className="option-letter" aria-hidden="true">{LETTERS[optionIndex]}</span>
                      <span>{option}</span>
                    </button>
                  ))}
                </div>
                {answered && (
                  <p className={`answer-feedback ${isCorrect ? "feedback-correct" : "feedback-wrong"}`} role="status">
                    <strong>{isCorrect ? "Chính xác." : `Chưa đúng. Đáp án ${LETTERS[question.answer]}.`}</strong> {question.explain}
                  </p>
                )}
              </article>
            );
          })}
        </section>
      ))}
    </div>
  );
}

function WritingSection({ section, progress, onChange }: {
  section: Extract<Section, { kind: "writing" }>;
  progress: Progress;
  onChange: (id: string, value: string) => void;
}) {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [shown, setShown] = useState<Record<string, boolean>>({});
  const check = (item: WritingItem, value: string) => {
    setChecked((previous) => ({ ...previous, [item.id]: item.answers.some((answer) => normalizeAnswer(answer) === normalizeAnswer(value)) }));
  };

  return (
    <div className="lesson-stack">
      {section.tips?.length ? <details className="study-tips"><summary>Mẹo làm bài</summary><ul>{section.tips.map((tip) => <li key={tip}>{tip}</li>)}</ul></details> : null}
      {section.blocks.map((block) => (
        <section className="lesson-group" key={block.title}>
          <div className="group-heading"><h3>{block.title}</h3></div>
          {block.items.map((item, index) => {
            const value = progress.tx[item.id] ?? "";
            const result = checked[item.id];
            return (
              <article className="writing-item" key={item.id}>
                <label htmlFor={`write-${item.id}`}><span className="question-number">{index + 1}</span>{item.prompt}</label>
                {item.cue && <p className="writing-cue">Từ gợi ý: <strong>{item.cue}</strong></p>}
                {(item.lead || item.tail) && <p className="sentence-frame">{item.lead} <span>câu trả lời</span> {item.tail}</p>}
                <input
                  id={`write-${item.id}`}
                  value={value}
                  onChange={(event) => { onChange(item.id, event.target.value); setChecked((previous) => { const next = { ...previous }; delete next[item.id]; return next; }); }}
                  onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); check(item, value); } }}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Viết câu trả lời của bạn"
                />
                <div className="inline-actions">
                  <button className="text-button" type="button" onClick={() => check(item, value)}>Kiểm tra</button>
                  <button className="text-button secondary" type="button" onClick={() => setShown((previous) => ({ ...previous, [item.id]: !previous[item.id] }))}>{shown[item.id] ? "Ẩn đáp án" : "Xem đáp án"}</button>
                </div>
                {result !== undefined && <p className={`answer-feedback ${result ? "feedback-correct" : "feedback-wrong"}`} role="status">{result ? "Câu trả lời chính xác." : "Chưa khớp đáp án. Kiểm tra cấu trúc câu hoặc xem đáp án tham khảo."}</p>}
                {shown[item.id] && <p className="sample-answer"><strong>Đáp án:</strong> {item.answers.join(" / ")}{item.explain ? ` ${item.explain}` : ""}</p>}
              </article>
            );
          })}
        </section>
      ))}
    </div>
  );
}

function EssayEditor({ units, min, max, progress, onChange, selected, onSelect }: {
  units: EssayUnit[];
  min: number;
  max: number;
  progress: Progress;
  onChange: (key: string, value: string) => void;
  selected: string;
  onSelect: (value: string) => void;
}) {
  const [showSample, setShowSample] = useState(false);
  const [unitIndex, topicIndex] = selected.split("-").map(Number);
  const unit = units[unitIndex] ?? units[0];
  const topic = unit.topics[topicIndex] ?? unit.topics[0];
  const key = `${unitIndex}-${topicIndex}`;
  const draft = progress.es[key] ?? "";
  const words = (draft.match(/[A-Za-zÀ-ỹ0-9'’-]+/g) ?? []).length;

  return (
    <section className="lesson-group essay-editor">
      <label className="field-label" htmlFor="essay-topic">Chọn đề viết</label>
      <select id="essay-topic" value={selected} onChange={(event) => { onSelect(event.target.value); setShowSample(false); }}>
        {units.map((essayUnit, unitNo) => (
          <optgroup label={essayUnit.title} key={essayUnit.title}>
            {essayUnit.topics.map((essayTopic, topicNo) => <option value={`${unitNo}-${topicNo}`} key={`${unitNo}-${topicNo}`}>{essayTopic}</option>)}
          </optgroup>
        ))}
      </select>
      <h3 className="essay-title">{topic}</h3>
      <p className="essay-hint">{unit.hints}</p>
      <label className="sr-only" htmlFor="essay-draft">Bài viết của bạn</label>
      <textarea id="essay-draft" value={draft} onChange={(event) => onChange(key, event.target.value)} placeholder="Bắt đầu viết tại đây…" />
      <div className="essay-tools"><span className={words >= min && words <= max ? "word-count in-range" : "word-count"}>Số từ: {words} / {min}–{max}</span><button className="text-button secondary" type="button" onClick={() => setShowSample((value) => !value)}>{showSample ? "Ẩn bài mẫu" : "Xem bài mẫu"}</button></div>
      {showSample && <div className="sample-answer"><strong>Bài mẫu:</strong><p>{unit.sample}</p></div>}
    </section>
  );
}

export default function PracticeSession({ pack }: { pack: Pack }) {
  const [progress, setProgress] = useState<Progress>(() => emptyProgress());
  const [activeId, setActiveId] = useState(pack.sections[0]?.id ?? "");
  const [ready, setReady] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const activeSection = pack.sections.find((section) => section.id === activeId) ?? pack.sections[0];
  const summary = useMemo(() => correctCount(pack, progress), [pack, progress]);
  const percent = summary.total ? Math.round((summary.answered / summary.total) * 100) : 0;

  useEffect(() => {
    setProgress(loadProgress(pack.id));
    setReady(true);
  }, [pack.id]);

  useEffect(() => {
    if (!ready) return;
    try { saveProgress(pack.id, progress); setSaveError(false); }
    catch { setSaveError(true); }
  }, [pack.id, progress, ready]);

  const update = (mutate: (current: Progress) => Progress) => setProgress((current) => mutate(current));
  const activeQuestions = activeSection ? questionsIn(activeSection) : [];

  return (
    <main className="practice-page">
      <div className="practice-wrap">
        <section className="practice-hero" aria-labelledby="pack-title">
          <div className="practice-hero-grid">
            <div className="practice-hero-copy">
              <p className="eyebrow"><span className="course-mark" aria-hidden="true" />Lớp {pack.grade}<span aria-hidden="true">/</span>{pack.term}<span aria-hidden="true">/</span>{pack.book}</p>
              <h1 id="pack-title">{pack.title}</h1>
              <p>{pack.subtitle}</p>
            </div>
            <aside className="practice-summary" aria-label="Tiến độ bộ ôn tập">
              <div className="summary-heading"><span>Tiến độ làm bài</span><strong>{percent}%</strong></div>
              <div className="progress-track" role="progressbar" aria-label="Tiến độ làm trắc nghiệm" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${percent}%` }} /></div>
              <div className="practice-score">
                <div><strong>{summary.answered}<span>/{summary.total}</span></strong><small>đã làm</small></div>
                <div><strong>{summary.correct}</strong><small>câu đúng</small></div>
                <div><strong>{summary.answered ? `${Math.round(summary.correct / summary.answered * 100)}%` : "—"}</strong><small>chính xác</small></div>
              </div>
            </aside>
          </div>
        </section>

        <nav className="section-nav" aria-label="Các phần ôn tập">
          <div className="section-nav-inner">
            {pack.sections.map((section) => (
              <button type="button" key={section.id} aria-current={section.id === activeSection?.id ? "page" : undefined} onClick={() => setActiveId(section.id)}>
                <SectionIcon kind={section.kind} />
                <span className="section-tab-copy"><span>{section.nav}</span><small>{sectionCount(section)}</small></span>
              </button>
            ))}
          </div>
        </nav>

        <div className="section-title-row">
          <div className="section-heading-main"><span className="section-heading-icon"><SectionIcon kind={activeSection.kind} /></span><div><p className="eyebrow">{pack.term} · Năm học {pack.year}</p><h2>{activeSection?.title}</h2></div></div>
          {activeQuestions.length > 0 && <span className="section-total">{activeQuestions.filter((question) => progress.mc[question.id] !== undefined).length} / {activeQuestions.length} câu đã làm</span>}
        </div>

        {activeSection?.kind === "notes" && (
          <div className="notes-list">
            {activeSection.notes.map((note, index) => <article className="note-entry" key={note.title}><div className="note-index">{String(index + 1).padStart(2, "0")}</div><div><h3>{note.title}</h3><p className="grammar-form">{note.form}</p><p>{note.explain}</p><p className="note-tip">Gợi ý: {note.tip}</p></div></article>)}
          </div>
        )}
        {activeSection?.kind === "quiz" && <QuizSection section={activeSection} progress={progress} onAnswer={(questionId, answer) => update((current) => ({ ...current, mc: { ...current.mc, [questionId]: answer } }))} />}
        {activeSection?.kind === "writing" && <WritingSection section={activeSection} progress={progress} onChange={(id, value) => update((current) => ({ ...current, tx: { ...current.tx, [id]: value } }))} />}
        {activeSection?.kind === "speak" && (
          <div className="lesson-stack">{activeSection.parts.map((part) => <section className="lesson-group" key={part.title}><div className="group-heading"><h3>{part.title}</h3>{part.hint && <p>{part.hint}</p>}</div>{part.questions.map((question, index) => <details className="speaking-prompt" key={`${part.title}-${index}`}><summary><span className="question-number">{index + 1}</span>{question.ask}</summary><p>{question.sample}</p></details>)}</section>)}</div>
        )}
        {activeSection?.kind === "essay" && <EssayEditor units={activeSection.units} min={activeSection.min} max={activeSection.max} progress={progress} selected={progress.esSel} onSelect={(value) => update((current) => ({ ...current, esSel: value }))} onChange={(key, value) => update((current) => ({ ...current, es: { ...current.es, [key]: value } }))} />}

        {saveError && <p className="storage-notice" role="status">Không thể lưu tiến độ trên thiết bị này. Hãy kiểm tra dung lượng trình duyệt.</p>}
        {!ready && <p className="loading-note" role="status">Đang tải tiến độ đã lưu…</p>}
        <footer className="practice-footer">Tiến độ chỉ lưu trên thiết bị và trình duyệt này.</footer>
      </div>
    </main>
  );
}