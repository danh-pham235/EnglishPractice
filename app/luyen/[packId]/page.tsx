import { notFound } from "next/navigation";
import PracticeSession from "@/components/practice/session";
import SiteHeader from "@/components/site-header";
import { getCloudPack } from "@/lib/cloud-packs";
import { getPack } from "@/lib/packs";

export const dynamic = "force-dynamic";

export default async function PracticePage({ params }: { params: Promise<{ packId: string }> }) {
  const { packId } = await params;
  const pack = getPack(packId) ?? await getCloudPack(packId);
  if (!pack) notFound();

  return (
    <>
      <SiteHeader active="study" />
      <PracticeSession pack={pack} />
    </>
  );
}