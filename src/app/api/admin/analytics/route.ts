import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  clearVisits,
  getChapters,
  getEngagementSummaryCounts,
  getVisitsForRange,
  hasDatabase,
  seedDemoVisits,
} from "@/lib/db";

export const dynamic = "force-dynamic";

function groupCount(items: string[]): { label: string; count: number; pct: number }[] {
  const total = items.length || 1;
  const map = new Map<string, number>();
  for (const item of items) {
    const key = item || "Sin dato";
    map.set(key, (map.get(key) || 0) + 1);
  }
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => ({
      label,
      count,
      pct: Math.round((count / total) * 100),
    }));
}

export async function GET(req: NextRequest) {
  const ok = await isAdminAuthenticated();
  if (!ok) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const rawRange = searchParams.get("range") || "30d";
    const range: "today" | "7d" | "30d" | "all" =
      rawRange === "today" || rawRange === "7d" || rawRange === "30d" || rawRange === "all"
        ? rawRange
        : "30d";
    const entregaParam = searchParams.get("entrega");
    const entregaNum = entregaParam && entregaParam !== "all" ? Number(entregaParam) : null;
    const format = searchParams.get("format");

    const [visits, chapters, engagement] = await Promise.all([
      getVisitsForRange(range, entregaNum),
      getChapters(true),
      getEngagementSummaryCounts(),
    ]);

    if (format === "csv") {
      const headers = [
        "fecha_hora",
        "entrega_num",
        "origen_utm_source",
        "grupo_utm_medium",
        "campana_utm_campaign",
        "referrer",
        "pais",
        "ciudad",
        "zona_horaria",
        "dispositivo",
        "sistema_operativo",
        "navegador",
        "duracion_seg",
        "scroll_pct",
        "completada",
        "clic_compartir",
        "clic_responder",
        "clic_tienda",
        "es_demo",
      ];
      const escapeCsv = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const lines = [
        headers.join(","),
        ...visits.map((v) =>
          [
            v.created_at,
            v.entrega_num ?? "",
            v.utm_source,
            v.utm_medium,
            v.utm_campaign,
            v.referrer,
            v.country,
            v.city,
            v.timezone,
            v.device,
            v.os,
            v.browser,
            v.duration_sec,
            v.max_scroll,
            v.completed ? "Si" : "No",
            v.clicked_share ? "Si" : "No",
            v.clicked_reply ? "Si" : "No",
            v.clicked_buy ? "Si" : "No",
            v.is_demo ? "Si" : "No",
          ]
            .map(escapeCsv)
            .join(",")
        ),
      ];
      return new NextResponse(lines.join("\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="analitica-baudilio-${range}.csv"`,
        },
      });
    }

    const totalVisits = visits.length;
    const uniqueVisitors = new Set(visits.map((v) => v.visitor_id)).size;
    const avgDurationSec = totalVisits
      ? Math.round(visits.reduce((acc, v) => acc + v.duration_sec, 0) / totalVisits)
      : 0;
    const avgScrollPct = totalVisits
      ? Math.round(visits.reduce((acc, v) => acc + v.max_scroll, 0) / totalVisits)
      : 0;
    const completedCount = visits.filter((v) => v.completed).length;
    const completionRate = totalVisits ? Math.round((completedCount / totalVisits) * 100) : 0;
    const shareClicks = visits.filter((v) => v.clicked_share).length;
    const replyClicks = visits.filter((v) => v.clicked_reply).length;
    const buyClicks = visits.filter((v) => v.clicked_buy).length;
    const hasDemoData = visits.some((v) => v.is_demo);

    const sourceLabels = visits.map((v) => {
      if (v.utm_source || v.utm_medium) {
        const parts = [v.utm_source || "directo", v.utm_medium || "general"];
        if (v.utm_campaign) parts.push(v.utm_campaign);
        return parts.join(" / ");
      }
      return v.referrer || "Directo / WhatsApp";
    });
    const bySource = groupCount(sourceLabels).slice(0, 10);

    const byCountry = groupCount(visits.map((v) => v.country || "Desconocido")).slice(0, 10);
    const byCity = groupCount(
      visits.map((v) =>
        v.city && v.city !== "Desconocida"
          ? `${v.city}${v.country && v.country !== "Local / Desconocido" ? ` (${v.country})` : ""}`
          : v.timezone || "Desconocida"
      )
    ).slice(0, 10);

    const byDevice = groupCount(visits.map((v) => v.device || "Móvil"));
    const byOS = groupCount(visits.map((v) => v.os || "Otro"));

    const dayCounts = new Map<string, number>();
    const today = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      dayCounts.set(key, 0);
    }
    for (const v of visits) {
      const key = v.created_at.slice(0, 10);
      if (dayCounts.has(key)) {
        dayCounts.set(key, (dayCounts.get(key) || 0) + 1);
      }
    }
    const dailyTrend = Array.from(dayCounts.entries()).map(([date, count]) => {
      const d = new Date(`${date}T12:00:00Z`);
      const isTuesday = d.getUTCDay() === 2;
      const dayLabel = date.slice(5, 10).replace("-", "/");
      return { date, dayLabel, count, isTuesday };
    });

    const chapterTitleMap = new Map<number, string>();
    for (const ch of chapters) {
      chapterTitleMap.set(ch.entrega_num, ch.title);
    }

    const entregaBuckets = new Map<number, typeof visits>();
    for (const v of visits) {
      const num = v.entrega_num === null || v.entrega_num === undefined ? 0 : v.entrega_num;
      if (!entregaBuckets.has(num)) entregaBuckets.set(num, []);
      entregaBuckets.get(num)!.push(v);
    }

    const byChapter = Array.from(entregaBuckets.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([num, list]) => {
        const uniq = new Set(list.map((x) => x.visitor_id)).size;
        const avgDur = Math.round(list.reduce((a, b) => a + b.duration_sec, 0) / list.length);
        const avgScr = Math.round(list.reduce((a, b) => a + b.max_scroll, 0) / list.length);
        const compPct = Math.round((list.filter((x) => x.completed).length / list.length) * 100);
        return {
          entrega_num: num,
          title: num === 0 ? "Portada ilustrada (Landing)" : chapterTitleMap.get(num) || `Entrega ${num}`,
          views: list.length,
          uniqueVisitors: uniq,
          avgDurationSec: avgDur,
          avgScrollPct: avgScr,
          completionRate: compPct,
        };
      });

    return NextResponse.json({
      dbConnected: hasDatabase(),
      hasDemoData,
      kpis: {
        totalVisits,
        uniqueVisitors,
        avgDurationSec,
        avgScrollPct,
        completedCount,
        completionRate,
        shareClicks,
        replyClicks,
        buyClicks,
        totalComments: engagement.totalComments,
        totalReactions: engagement.totalReactions,
        totalSubscribers: engagement.totalSubscribers,
      },
      dailyTrend,
      bySource,
      byCountry,
      byCity,
      byDevice,
      byOS,
      byChapter,
      recentVisits: visits.slice(0, 50),
    });
  } catch (error) {
    console.error("Error GET /api/admin/analytics:", error);
    return NextResponse.json({ error: "Error cargando analítica." }, { status: 500 });
  }
}

export async function POST() {
  const ok = await isAdminAuthenticated();
  if (!ok) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!hasDatabase()) {
    return NextResponse.json(
      { error: "Conecta DATABASE_URL (Neon PostgreSQL) para probar la analítica." },
      { status: 400 }
    );
  }
  try {
    const count = await seedDemoVisits();
    return NextResponse.json({ ok: true, count });
  } catch (error) {
    console.error("Error POST /api/admin/analytics:", error);
    return NextResponse.json({ error: "No se pudieron cargar los datos de prueba." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const ok = await isAdminAuthenticated();
  if (!ok) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    const { searchParams } = new URL(req.url);
    const scope = searchParams.get("scope") === "all" ? "all" : "demo";
    await clearVisits(scope);
    return NextResponse.json({ ok: true, scope });
  } catch (error) {
    console.error("Error DELETE /api/admin/analytics:", error);
    return NextResponse.json({ error: "No se pudieron limpiar las visitas." }, { status: 500 });
  }
}
