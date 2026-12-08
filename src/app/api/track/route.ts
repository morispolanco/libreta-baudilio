import { NextRequest, NextResponse } from "next/server";
import { recordVisit, hasDatabase } from "@/lib/db";
import { cleanReferrer, decodeGeoHeader, parseUserAgent } from "@/lib/ua-parser";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    if (!hasDatabase()) {
      return NextResponse.json({ ok: true, mode: "no-db" });
    }

    const body = await req.json();
    const sessionId = String(body.session_id || "").slice(0, 80);
    const visitorId = String(body.visitor_id || "").slice(0, 80);
    if (!sessionId || !visitorId) {
      return NextResponse.json({ error: "Faltan identificadores de sesión." }, { status: 400 });
    }

    const ua = req.headers.get("user-agent") || "";
    // Ignorar bots comunes para mantener analítica limpia
    if (/bot|crawler|spider|preview|headless|lighthouse/i.test(ua)) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const { device, os, browser } = parseUserAgent(ua);
    const host = req.headers.get("host") || "";
    const country = decodeGeoHeader(req.headers.get("x-vercel-ip-country"), "Local / Desconocido");
    const city = decodeGeoHeader(req.headers.get("x-vercel-ip-city"), "Desconocida");

    const utmSource = String(body.utm_source || "").trim().slice(0, 60);
    const utmMedium = String(body.utm_medium || "").trim().slice(0, 60);
    const utmCampaign = String(body.utm_campaign || "").trim().slice(0, 60);
    const rawRef = String(body.referrer || "").trim().slice(0, 250);
    const referrer = cleanReferrer(rawRef, host);

    const entregaNum =
      body.entrega_num !== null && body.entrega_num !== undefined && !Number.isNaN(Number(body.entrega_num))
        ? Number(body.entrega_num)
        : null;

    await recordVisit({
      session_id: sessionId,
      visitor_id: visitorId,
      entrega_num: entregaNum,
      page_path: String(body.page_path || "/").slice(0, 120),
      utm_source: utmSource,
      utm_medium: utmMedium,
      utm_campaign: utmCampaign,
      referrer,
      country,
      city,
      timezone: String(body.timezone || "").slice(0, 80),
      device,
      os,
      browser,
      duration_sec: Number(body.duration_sec || 0),
      max_scroll: Number(body.max_scroll || 0),
      clicked_share: Boolean(body.clicked_share),
      clicked_buy: Boolean(body.clicked_buy),
      clicked_reply: Boolean(body.clicked_reply),
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error POST /api/track:", error);
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
