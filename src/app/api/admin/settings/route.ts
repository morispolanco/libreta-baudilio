import { NextRequest, NextResponse } from "next/server";
import { createAdminSessionCookie, isAdminAuthenticated } from "@/lib/auth";
import { getSettings, hasDatabase, updateSettings } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const ok = await isAdminAuthenticated();
  if (!ok) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const settings = await getSettings(false);
  return NextResponse.json({ settings, dbConnected: hasDatabase() });
}

export async function PUT(req: NextRequest) {
  const ok = await isAdminAuthenticated();
  if (!ok) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!hasDatabase()) {
    return NextResponse.json(
      { error: "Conecta DATABASE_URL (Neon PostgreSQL) en Vercel para guardar ajustes." },
      { status: 400 }
    );
  }
  try {
    const body = await req.json();
    const updated = await updateSettings(body);
    if (body.admin_pin && String(body.admin_pin).trim().length >= 4) {
      await createAdminSessionCookie();
    }
    return NextResponse.json({ settings: updated });
  } catch (error) {
    console.error("Error PUT /api/admin/settings:", error);
    return NextResponse.json({ error: "No se pudieron guardar los ajustes." }, { status: 500 });
  }
}
