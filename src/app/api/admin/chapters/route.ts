import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  deleteChapter,
  getChapters,
  hasDatabase,
  updateChapterStatus,
  upsertChapter,
} from "@/lib/db";
import { Chapter, ChapterStatus } from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const ok = await isAdminAuthenticated();
  if (!ok) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const chapters = await getChapters(true);
  return NextResponse.json({ chapters, dbConnected: hasDatabase() });
}

export async function POST(req: NextRequest) {
  const ok = await isAdminAuthenticated();
  if (!ok) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!hasDatabase()) {
    return NextResponse.json(
      { error: "Conecta DATABASE_URL (Neon PostgreSQL) en Vercel para guardar cambios." },
      { status: 400 }
    );
  }
  try {
    const body = (await req.json()) as Chapter;
    if (!body.entrega_num || !body.title?.trim()) {
      return NextResponse.json(
        { error: "El número de entrega y el título son obligatorios." },
        { status: 400 }
      );
    }
    const saved = await upsertChapter(body);
    return NextResponse.json({ chapter: saved });
  } catch (error) {
    console.error("Error POST /api/admin/chapters:", error);
    return NextResponse.json({ error: "No se pudo guardar la entrega." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const ok = await isAdminAuthenticated();
  if (!ok) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!hasDatabase()) {
    return NextResponse.json(
      { error: "Conecta DATABASE_URL (Neon PostgreSQL) en Vercel para publicar entregas." },
      { status: 400 }
    );
  }
  try {
    const body = await req.json();
    const entregaNum = Number(body.entrega_num);
    const status: ChapterStatus =
      body.status === "publicada" ? "publicada" : "proximamente";
    const updated = await updateChapterStatus(entregaNum, status);
    return NextResponse.json({ chapter: updated });
  } catch (error) {
    console.error("Error PATCH /api/admin/chapters:", error);
    return NextResponse.json({ error: "No se pudo actualizar el estado." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const ok = await isAdminAuthenticated();
  if (!ok) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!hasDatabase()) {
    return NextResponse.json(
      { error: "Conecta DATABASE_URL (Neon PostgreSQL) en Vercel para eliminar entregas." },
      { status: 400 }
    );
  }
  try {
    const { searchParams } = new URL(req.url);
    const num = Number(searchParams.get("entrega_num"));
    if (!num) return NextResponse.json({ error: "Número inválido." }, { status: 400 });
    await deleteChapter(num);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error DELETE /api/admin/chapters:", error);
    return NextResponse.json({ error: "No se pudo eliminar la entrega." }, { status: 500 });
  }
}
