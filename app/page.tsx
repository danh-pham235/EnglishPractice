import Link from "next/link";
import SiteHeader from "@/components/site-header";
import { listAllSummaries } from "@/lib/cloud-packs";
import { listSummaries } from "@/lib/packs";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const local = listSummaries();
  const { packs } = await listAllSummaries(local.packs);

  return (
    <>
      <SiteHeader active="study" />
      <main className="page-wrap">
        <section className="intro" aria-labelledby="page-title">
          <div>
            <p className="eyebrow">Góc học tập tiếng Anh</p>
            <h1 id="page-title">Ôn từng phần, vững từng bài.</h1>
            <p className="intro-copy">Chọn bộ đề theo lớp và học kỳ. Làm câu hỏi, xem lời giải ngay và tiếp tục từ nơi bạn đã dừng lại.</p>
          </div>
          <div className="progress-note">
            <strong>{packs.length}</strong>
            <span>bộ ôn tập đang có</span>
          </div>
        </section>

        <section aria-labelledby="packs-title">
          <div className="section-heading">
            <div>
              <h2 id="packs-title">Bộ ôn tập</h2>
              <p>Các bộ đề có sẵn trên trang</p>
            </div>
          </div>
          {packs.length ? (
            <div className="pack-list">
              {packs.map((pack) => (
                <article className="pack-card" key={pack.id}>
                  <div>
                    <div className="pack-meta">
                      <span className="meta-tag">Lớp {pack.grade}</span>
                      <span className="meta-tag term">{pack.term}</span>
                      <span className="meta-tag">{pack.year}</span>
                    </div>
                    <h3>{pack.title}</h3>
                    <p>{pack.subtitle}</p>
                    <div className="pack-stats" aria-label="Nội dung bộ đề">
                      <span>{pack.questionIds.length} câu trắc nghiệm</span>
                      {pack.noteCount > 0 && <span>{pack.noteCount} điểm ghi nhớ</span>}
                      {pack.writingCount > 0 && <span>{pack.writingCount} bài viết câu</span>}
                      {pack.speakCount > 0 && <span>{pack.speakCount} chủ đề nói</span>}
                      {pack.essayCount > 0 && <span>{pack.essayCount} đề viết đoạn</span>}
                    </div>
                  </div>
                  <Link className="button-primary" href={`/luyen/${pack.id}`}>
                    Bắt đầu ôn <span aria-hidden="true">→</span>
                  </Link>
                </article>
              ))}
            </div>
          ) : (
            <p className="empty-state">Chưa có bộ ôn tập. Mở Quản lý nội dung để thêm file JSON đầu tiên.</p>
          )}
        </section>

        <footer className="page-footer">Tiến độ làm bài được lưu trên thiết bị của bạn.</footer>
      </main>
    </>
  );
}