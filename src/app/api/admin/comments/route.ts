import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  deleteComment,
  deleteSubscriber,
  getAllCommentsAdmin,
  getAllSubscribersAdmin,
  hasDatabase,
  updateCommentStatus,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const ok = await isAdminAuthenticated();
  if (!ok) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const format = searchParams.get("format");

  const [comments, subscribers] = await Promise.all([
    getAllCommentsAdmin(),
    getAllSubscribersAdmin(),
  ]);

  if (format === "subscribers_csv") {
    const headers = ["fecha", "nombre", "tipo", "contacto", "entrega_origen"];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [
      headers.join(","),
      ...subscribers.map((s) =>
        [s.created_at, s.name, s.contact_type, s.contact, s.source_entrega ?? ""]
          .map(esc)
          .join(",")
      ),
    ];
    return new NextResponse(lines.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="suscriptores-baudilio.csv"',
      },
    });
  }

  return NextResponse.json({ comments, subscribers, dbConnected: hasDatabase() });
}

export async function PATCH(req: NextRequest) {
  const ok = await isAdminAuthenticated();
  if (!ok) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const body = await req.json();
  const id = Number(body.id);
  const status = body.status === "oculto" ? "oculto" : "aprobado";
  if (!id) return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  await updateCommentStatus(id, status);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const ok = await isAdminAuthenticated();
  if (!ok) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const commentId = searchParams.get("id");
  const subscriberId = searchParams.get("subscriber_id");
  if (commentId) {
    await deleteComment(Number(commentId));
    return NextResponse.json({ ok: true });
  }
  if (subscriberId) {
    await deleteSubscriber(Number(subscriberId));
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Falta identificador" }, { status: 400 });
}
