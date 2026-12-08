import type { Metadata } from "next";
import ReaderApp from "@/components/ReaderApp";
import { getChapterByNum, getChapters, getSettings } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: { num: string };
}): Promise<Metadata> {
  const num = Number(params.num) || 1;
  const chapter = await getChapterByNum(num, false);
  if (!chapter) {
    return { title: "La libreta de Baudilio" };
  }
  const title = `Entrega ${chapter.entrega_num}: ${chapter.title}`;
  const description =
    chapter.subtitle ||
    chapter.quote ||
    "Novela por entregas semanales de Moris Polanco.";
  return {
    title,
    description,
    openGraph: {
      title: `${title} · La libreta de Baudilio`,
      description,
      type: "article",
      locale: "es_GT",
    },
  };
}

export default async function EntregaPage({
  params,
}: {
  params: { num: string };
}) {
  const num = Number(params.num) || 1;
  const [chapters, settings] = await Promise.all([
    getChapters(false),
    getSettings(false),
  ]);

  const validNum = chapters.some((c) => c.entrega_num === num) ? num : 1;

  return (
    <ReaderApp
      chapters={chapters}
      settings={settings}
      initialEntrega={validNum}
    />
  );
}
