import { NextRequest, NextResponse } from "next/server";
import {
  addComment,
  getPublicEngagement,
  hasDatabase,
  toggleReaction,
} from "@/lib/db";
import { ReactionType } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const entregaNum = Number(searchParams.get("entrega") || "1") || 1;
    const visitorId = searchParams.get("visitor_id") || undefined;
    const data = await getPublicEngagement(entregaNum, visitorId);
    return NextResponse.json({ ...data, dbConnected: hasDatabase() });
  } catch (error) {
    console.error("Error GET /api/engage:", error);
    return NextResponse.json({
      comments: [],
      reactions: { me_llego: 0, buen_consejo: 0, esperando_martes: 0 },
      myReactions: [],
      dbConnected: hasDatabase(),
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!hasDatabase()) {
      return NextResponse.json(
        { error: "La base de datos aún no está conectada en Vercel." },
        { status: 503 }
      );
    }

    const body = await req.json();
    const entregaNum = Number(body.entrega_num || 1);

    if (body.type === "reaction") {
      const visitorId = String(body.visitor_id || "").slice(0, 80);
      const reactionType = String(body.reaction_type || "") as ReactionType;
      if (
        !visitorId ||
        !["me_llego", "buen_consejo", "esperando_martes"].includes(reactionType)
      ) {
        return NextResponse.json({ error: "Reacción inválida." }, { status: 400 });
      }
      const result = await toggleReaction(entregaNum, visitorId, reactionType);
      return NextResponse.json(result);
    }

    if (body.type === "comment") {
      const authorName = String(body.author_name || "").trim();
      const message = String(body.message || "").trim();
      if (authorName.length < 2 || message.length < 3) {
        return NextResponse.json(
          { error: "Escribe tu nombre y un mensaje breve para participar." },
          { status: 400 }
        );
      }
      const comment = await addComment(entregaNum, authorName, message);
      return NextResponse.json({ comment }, { status: 201 });
    }

    return NextResponse.json({ error: "Acción no reconocida." }, { status: 400 });
  } catch (error) {
    console.error("Error POST /api/engage:", error);
    return NextResponse.json(
      { error: "No se pudo guardar tu participación. Intenta de nuevo." },
      { status: 500 }
    );
  }
}
