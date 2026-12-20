"use client";

import { useEffect, useState } from "react";
import type { Pack, PackSummary } from "@/lib/types";
import { summarize } from "@/lib/stats";
import { validatePack } from "@/lib/validate";
import { extractStudyText } from "./extract-text";

type Draft = { data: unknown; pack: Pack; summary: PackSummary; filename: string };

export default function ContentStudio({ packs: initialPacks, bundledIds, storageConfigured, storageError }: {
  packs: PackSummary[];
  bundledIds: string[];
  storageConfigured: boolean;
  storageError: string | null;
}) {
  const [packs, setPacks] = useState(initialPacks);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftJson, setDraftJson] = useState("");
  const [showDraftJson, setShowDraftJson] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [token, setToken] = useState("");
  const [tokenInput, setTokenInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [documentBusy, setDocumentBusy] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [sourceName, setSourceName] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [sourceStatus, setSourceStatus] = useState("");
  const [sourceError, setSourceError] = useState("");
  const [aiConsent, setAiConsent] = useState(false);
  const [metadata, setMetadata] = useState({ title: "Ôn tập tiếng Anh", grade: "9", term: "Học kỳ I", year: "2026–2027", book: "Global Success" });

  useEffect(() => {
    const saved = window.sessionStorage.getItem("phieu-on-admin-token");
    if (saved) { setToken(saved); setTokenInput(saved); }
  }, []);

  async function handleFile(file?: File) {
    setDraft(null);
    setErrors([]);
    setMessage("");
    if (!file) return;
    if (file.size > 1_000_000) { setErrors(["File vượt quá giới hạn 1 MB."]); return; }
    try {
      const data: unknown = JSON.parse(await file.text());
      acceptDraft(data, file.name);
    } catch {
      setErrors(["Không đọc được JSON. Hãy kiểm tra dấu ngoặc, dấu phẩy và mã hóa UTF-8 của file."]);
    }
  }

  function acceptDraft(data: unknown, filename: string) {
    const result = validatePack(data);
    if (!result.ok) { setErrors(result.errors); return false; }
    setDraft({ data, pack: result.pack, summary: summarize(result.pack), filename });
    setDraftJson(`${JSON.stringify(data, null, 2)}\n`);
    setShowDraftJson(false);
    setErrors([]);
    return true;
  }

  async function handleDocument(file?: File) {
    setSourceError("");
    setSourceStatus("");
    setSourceText("");
    setSourceName("");
    setAiConsent(false);
    setDraft(null);
    if (!file) return;
    if (file.size > 15_000_000) { setSourceError("Tệp vượt giới hạn 15 MB."); return; }
    setDocumentBusy(true);
    setSourceName(file.name);
    setSourceStatus("Đang trích xuất văn bản trong trình duyệt…");
    try {
      const text = await extractStudyText(file);
      if (text.length < 60) throw new Error("Chưa đọc được đủ nội dung. Hãy thử tài liệu khác hoặc chọn file PDF có thể bôi đen chữ.");
      setSourceText(text);
      setSourceStatus(`Đã đọc xong “${file.name}”. Bạn có thể xem và chỉnh nội dung bên dưới.`);
    } catch (error) {
      setSourceError(error instanceof Error ? error.message : "Không đọc được tệp này.");
      setSourceStatus("");
    } finally {
      setDocumentBusy(false);
    }
  }

  async function generateDraft() {
    if (!token || !aiConsent || sourceText.length < 80) return;
    setGenerating(true);
    setErrors([]);
    setMessage("");
    try {
      const response = await fetch("/api/packs/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...metadata, sourceText, confirmedToSend: aiConsent }),
      });
      const result = await response.json();
      if (!response.ok) {
        setErrors([result.error || "Không tạo được bản nháp.", ...(Array.isArray(result.details) ? result.details : [])]);
        return;
      }
      if (acceptDraft(result.data, `${sourceName} · bản nháp AI`)) {
        setMessage("Bản nháp đã sẵn sàng. Hãy xem lại câu hỏi và đáp án trước khi chia sẻ.");
      }
    } catch {
      setErrors(["Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại."]);
    } finally {
      setGenerating(false);
    }
  }

  function applyDraftJson() {
    try {
      if (acceptDraft(JSON.parse(draftJson), draft?.filename ?? "Bản nháp đã chỉnh sửa")) {
        setMessage("Đã kiểm tra và cập nhật bản nháp.");
      }
    } catch {
      setErrors(["JSON chưa hợp lệ. Sửa dấu ngoặc, dấu phẩy hoặc chuỗi ký tự rồi thử lại."]);
    }
  }

  function saveToken(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = tokenInput.trim();
    if (value) window.sessionStorage.setItem("phieu-on-admin-token", value);
    else window.sessionStorage.removeItem("phieu-on-admin-token");
    setToken(value);
    setMessage(value ? "Đã lưu mã quản lý trong phiên trình duyệt này." : "Đã xóa mã quản lý khỏi phiên này.");
  }

  function downloadDraft() {
    if (!draft) return;
    const blob = new Blob([`${JSON.stringify(draft.data, null, 2)}\n`], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${draft.pack.id}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function publishDraft() {
    if (!draft || !token) { setMessage("Bạn cần quyền giáo viên để chia sẻ bộ đề."); return; }
    if (bundledIds.includes(draft.pack.id)) { setMessage("Bộ đề này đã có sẵn cho học sinh."); return; }
    setBusy(true);
    setMessage("");
    setErrors([]);
    try {
      const response = await fetch("/api/packs", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(draft.data),
      });
      const result = await response.json();
      if (!response.ok) {
        setErrors([result.error || "Không xuất bản được bộ đề.", ...(Array.isArray(result.details) ? result.details : [])]);
        return;
      }
      setMessage("Bộ ôn tập đã được chia sẻ với học sinh.");
      setPacks((current) => [...current.filter((pack) => pack.id !== draft.pack.id), draft.summary].sort((a, b) => a.title.localeCompare(b.title, "vi")));
    } catch {
      setErrors(["Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại."]);
    } finally {
      setBusy(false);
    }
  }

  async function removePack(pack: PackSummary) {
    if (!window.confirm(`Xóa bộ ôn tập “${pack.title}”? Học sinh sẽ không còn truy cập được bộ này.`)) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/packs/${encodeURIComponent(pack.id)}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
      const result = await response.json();
      if (!response.ok) { setErrors([result.error || "Không xóa được bộ đề."]); return; }
      setPacks((current) => current.filter((item) => item.id !== pack.id));
      setMessage(result.message || "Đã xóa bộ ôn tập.");
    } catch {
      setErrors(["Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại."]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="studio-grid">
      <div className="studio-main">
        <section className="studio-panel document-panel" aria-labelledby="document-title">
          <div className="studio-panel-heading">
            <div><h2 id="document-title">Bắt đầu bằng tài liệu</h2><p>Tải tài liệu Word, Excel hoặc PDF để tạo bản nháp.</p></div>
          </div>
          <label className="file-picker document-picker">
            <input type="file" accept=".docx,.xlsx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(event) => { void handleDocument(event.target.files?.[0]); event.currentTarget.value = ""; }} />
            <span className="file-picker-icon" aria-hidden="true">↑</span>
            <span><strong>{documentBusy ? "Đang đọc tài liệu…" : "Chọn tài liệu"}</strong><small>Word, Excel hoặc PDF · tối đa 15 MB</small></span>
          </label>
          {sourceStatus && <p className="import-status" role="status">{sourceStatus}</p>}
          {sourceError && <p className="studio-errors" role="alert">{sourceError}</p>}
          {sourceText && (
            <>
              <label className="field-label extracted-label" htmlFor="source-text">Nội dung đã đọc <span className="source-filename">{sourceName}</span></label>
              <textarea className="source-textarea" id="source-text" value={sourceText} maxLength={20_000} onChange={(event) => setSourceText(event.target.value)} />
              <div className="import-metadata">
                <label>Tên bộ đề<input value={metadata.title} maxLength={120} onChange={(event) => setMetadata((current) => ({ ...current, title: event.target.value }))} /></label>
                <label>Lớp<input value={metadata.grade} maxLength={20} onChange={(event) => setMetadata((current) => ({ ...current, grade: event.target.value }))} /></label>
                <label>Học kỳ<input value={metadata.term} maxLength={40} onChange={(event) => setMetadata((current) => ({ ...current, term: event.target.value }))} /></label>
                <label>Năm học<input value={metadata.year} maxLength={20} onChange={(event) => setMetadata((current) => ({ ...current, year: event.target.value }))} /></label>
                <label>Sách<input value={metadata.book} maxLength={80} onChange={(event) => setMetadata((current) => ({ ...current, book: event.target.value }))} /></label>
              </div>
              <label className="consent-row"><input type="checkbox" checked={aiConsent} onChange={(event) => setAiConsent(event.target.checked)} /><span>Tôi đồng ý gửi phần chữ này tới dịch vụ AI để tạo bản nháp. File gốc vẫn ở trên thiết bị của tôi.</span></label>
              <button className="button-primary generate-button" type="button" disabled={!token || !aiConsent || sourceText.length < 60 || generating || documentBusy} onClick={() => void generateDraft()}>{generating ? "Đang tạo bản nháp…" : "Tạo bản nháp"}</button>
              {!token && <p className="setup-hint">Để tạo bản nháp, hãy xác nhận quyền giáo viên ở mục “Dành cho giáo viên”.</p>}
              <p className="source-privacy">Bản nháp có thể cần chỉnh sửa. Hãy kiểm tra câu hỏi và đáp án trước khi chia sẻ.</p>
            </>
          )}
        </section>

        <details className="advanced-import">
          <summary>Đã có sẵn bộ đề? Tải lên bản JSON</summary>
          <div className="advanced-import-body">
            <p>Chỉ dùng mục này nếu bạn đã có sẵn file bộ đề.</p>
            <a className="template-link" href="/goi-mau.json" download>Tải file mẫu</a>
            <label className="file-picker">
              <input type="file" accept=".json,application/json" onChange={(event) => { void handleFile(event.target.files?.[0]); event.currentTarget.value = ""; }} />
              <span className="file-picker-icon" aria-hidden="true">＋</span>
              <span><strong>Chọn file bộ đề</strong><small>Tối đa 1 MB</small></span>
            </label>
          </div>
          {errors.length > 0 && <div className="studio-errors" role="alert"><strong>Chưa thể tiếp tục</strong><ul>{errors.map((error, index) => <li key={`${error}-${index}`}>{error}</li>)}</ul></div>}
          {draft && (
            <div className="draft-preview" aria-live="polite">
              <div className="draft-topline"><span className="valid-label">Đã kiểm tra</span><span>{draft.filename}</span></div>
              <h3>{draft.pack.title}</h3>
              <p>{draft.pack.subtitle}</p>
              <div className="pack-stats"><span>Lớp {draft.pack.grade}</span><span>{draft.pack.term}</span><span>{draft.summary.questionIds.length} câu trắc nghiệm</span><span>{draft.pack.sections.length} phần</span></div>
              <details className="draft-review">
                <summary>Rà soát câu hỏi và đáp án</summary>
                {draft.pack.sections.map((section) => section.kind === "quiz" ? <div className="review-section" key={section.id}><h4>{section.title}</h4>{section.groups.flatMap((group) => group.questions).map((question) => <article key={question.id}><strong>{question.prompt || question.id}</strong><p>Đáp án: {question.options[question.answer]}</p><small>{question.explain}</small></article>)}</div> : null)}
              </details>
              <details className="draft-json" open={showDraftJson} onToggle={(event) => setShowDraftJson(event.currentTarget.open)}>
                <summary>Rà soát hoặc chỉnh JSON</summary>
                <label className="sr-only" htmlFor="draft-json">Nội dung JSON của bản nháp</label>
                <textarea id="draft-json" value={draftJson} onChange={(event) => setDraftJson(event.target.value)} spellCheck={false} />
                <button className="text-button secondary" type="button" onClick={applyDraftJson}>Kiểm tra và áp dụng sửa đổi</button>
              </details>
              <div className="studio-actions">
                <button className="button-primary" type="button" onClick={() => void publishDraft()} disabled={!storageConfigured || !token || busy}>{busy ? "Đang chia sẻ…" : "Chia sẻ với học sinh"}</button>
                <details className="draft-export"><summary>Tải bản sao</summary><button className="text-button secondary" type="button" onClick={downloadDraft}>Tải file nội dung</button></details>
              </div>
              {!storageConfigured && <p className="setup-hint">Hiện chưa thể chia sẻ trực tuyến. Bạn vẫn có thể tải bản sao để lưu lại.</p>}
            </div>
          )}
          {message && <p className="studio-message" role="status">{message}</p>}
        </details>

        <section className="studio-panel" aria-labelledby="list-title">
          <div className="studio-panel-heading"><div><h2 id="list-title">Bộ đề hiện có</h2><p>{packs.length} bộ ôn tập</p></div></div>
          {packs.length ? <ul className="managed-list">{packs.map((pack) => {
            const bundled = bundledIds.includes(pack.id);
            return <li key={pack.id}><div><strong>{pack.title}</strong><span>Lớp {pack.grade} · {pack.term} · {pack.year}</span></div><span className={`source-tag${bundled ? " bundled" : ""}`}>{bundled ? "Có sẵn cho học sinh" : "Đang chia sẻ"}</span>{!bundled && token && <button className="remove-pack" type="button" disabled={busy} onClick={() => void removePack(pack)} aria-label={`Ngừng chia sẻ ${pack.title}`}>Ngừng chia sẻ</button>}</li>;
          })}</ul> : <p className="empty-state">Chưa có bộ đề nào.</p>}
        </section>
      </div>

      <aside className="studio-side">
        <details className="studio-panel teacher-access">
          <summary>Dành cho giáo viên</summary>
          <p>Nhập mã xác nhận để tạo và chia sẻ bộ ôn tập.</p>
          <form onSubmit={saveToken}>
            <label className="field-label" htmlFor="admin-token">Mã xác nhận</label>
            <input className="token-input" id="admin-token" type="password" autoComplete="current-password" value={tokenInput} onChange={(event) => setTokenInput(event.target.value)} />
            <button className="text-button" type="submit">Xác nhận</button>
          </form>
          <p className="storage-state"><span className={storageConfigured ? "state-dot online" : "state-dot"} />{storageConfigured ? "Sẵn sàng chia sẻ bộ ôn tập" : "Chưa thể chia sẻ bộ ôn tập trực tuyến"}</p>
          {!storageConfigured && <p className="setup-hint">Bạn vẫn có thể tạo và tải bản sao của bộ ôn tập.</p>}
          {storageError && <p className="setup-hint" role="status">Danh sách bộ ôn tập chưa tải được. Hãy thử tải lại trang sau.</p>}
        </details>
        <section className="studio-guide" aria-labelledby="guide-title">
          <h2 id="guide-title">Trước khi chia sẻ</h2>
          <ul><li>Xem lại câu hỏi và đáp án.</li><li>Học sinh có thể bắt đầu làm ngay sau khi chia sẻ.</li><li>Bạn có thể ngừng chia sẻ bộ đề bất cứ lúc nào.</li></ul>
        </section>
      </aside>
    </div>
  );
}