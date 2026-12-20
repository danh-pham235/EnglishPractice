import ContentStudio from "@/components/studio/content-studio";
import SiteHeader from "@/components/site-header";
import { listAllSummaries } from "@/lib/cloud-packs";
import { listSummaries } from "@/lib/packs";

export const dynamic = "force-dynamic";

export default async function ContentPage() {
  const local = listSummaries();
  const result = await listAllSummaries(local.packs);

  return (
    <>
      <SiteHeader active="content" />
      <main className="page-wrap studio-wrap">
        <section className="intro studio-intro" aria-labelledby="studio-title">
          <div>
            <p className="eyebrow">Góc dành cho giáo viên</p>
            <h1 id="studio-title">Tạo bộ ôn tập</h1>
            <p className="intro-copy">Chọn tài liệu, xem lại bản nháp rồi chia sẻ bộ ôn tập với học sinh.</p>
          </div>
        </section>
        <ContentStudio
          packs={result.packs}
          bundledIds={local.packs.map((pack) => pack.id)}
          storageConfigured={result.storageConfigured}
          storageError={result.storageError}
        />
      </main>
    </>
  );
}