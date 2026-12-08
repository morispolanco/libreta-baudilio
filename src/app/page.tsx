import ReaderApp from "@/components/ReaderApp";
import { getChapters, getSettings } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: { entrega?: string };
}) {
  const [chapters, settings] = await Promise.all([
    getChapters(false),
    getSettings(false),
  ]);

  const requested = searchParams?.entrega ? Number(searchParams.entrega) : NaN;
  const published = chapters.filter((c) => c.status === "publicada");
  const defaultNum =
    !Number.isNaN(requested) && chapters.some((c) => c.entrega_num === requested)
      ? requested
      : published.length > 0
      ? published[published.length - 1].entrega_num
      : 1;

  return (
    <ReaderApp
      chapters={chapters}
      settings={settings}
      initialEntrega={defaultNum}
    />
  );
}
