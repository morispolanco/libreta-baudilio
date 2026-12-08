import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  getChapters,
  getSettings,
  hasDatabase,
  updateSettings,
  upsertChapter,
} from "@/lib/db";
import { Chapter, SiteSettings } from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const ok = await isAdminAuthenticated();
  if (!ok) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const [chapters, settings] = await Promise.all([
    getChapters(true),
    getSettings(false),
  ]);

  const payload = {
    app: "la-libreta-de-baudilio",
    exported_at: new Date().toISOString(),
    settings,
    chapters,
  };

  const dateTag = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="respaldo-baudilio-${dateTag}.json"`,
    },
  });
}

export async function POST(req: NextRequest) {
  const ok = await isAdminAuthenticated();
  if (!ok) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!hasDatabase()) {
    return NextResponse.json(
      { error: "Conecta DATABASE_URL (Neon PostgreSQL) para importar respaldos." },
      { status: 400 }
    );
  }
  try {
    const body = await req.json();
    let importedChapters = 0;

    if (Array.isArray(body.chapters)) {
      for (const ch of body.chapters as Chapter[]) {
        if (ch && ch.entrega_num && ch.title) {
          await upsertChapter(ch);
          importedChapters += 1;
        }
      }
    }

    if (body.settings && typeof body.settings === "object") {
      const safeSettings = { ...(body.settings as Partial<SiteSettings>) };
      delete safeSettings.admin_pin; // Nunca sobrescribe el PIN desde un respaldo externo
      await updateSettings(safeSettings);
    }

    return NextResponse.json({
      ok: true,
      importedChapters,
      message: `Respaldo restaurado: ${importedChapters} entregas actualizadas.`,
    });
  } catch (error) {
    console.error("Error POST /api/admin/backup:", error);
    return NextResponse.json(
      { error: "El archivo JSON no tiene un formato válido de respaldo." },
      { status: 400 }
    );
  }
}
