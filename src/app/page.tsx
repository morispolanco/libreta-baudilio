import { redirect } from "next/navigation";
import LandingPage from "@/components/LandingPage";
import { getChapters, getSettings } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const rawEntrega = Array.isArray(searchParams?.entrega)
    ? searchParams.entrega[0]
    : searchParams?.entrega;

  if (rawEntrega && !Number.isNaN(Number(rawEntrega))) {
    const num = Number(rawEntrega);
    if (num > 0) {
      const forwarded = new URLSearchParams();
      for (const [k, v] of Object.entries(searchParams || {})) {
        if (k === "entrega" || v === undefined) continue;
        forwarded.set(k, Array.isArray(v) ? v[0] : v);
      }
      const qs = forwarded.toString();
      redirect(`/entrega/${num}${qs ? `?${qs}` : ""}`);
    }
  }

  const [chapters, settings] = await Promise.all([
    getChapters(false),
    getSettings(false),
  ]);

  return <LandingPage chapters={chapters} settings={settings} />;
}
