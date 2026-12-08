import { NextRequest, NextResponse } from "next/server";
import { addSubscriber, hasDatabase } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    if (!hasDatabase()) {
      return NextResponse.json(
        { error: "La suscripción estará activa en cuanto se conecte la base de datos." },
        { status: 503 }
      );
    }
    const body = await req.json();
    const contact = String(body.contact || "").trim();
    const name = String(body.name || "").trim();
    const contactType = body.contact_type === "whatsapp" ? "whatsapp" : "email";
    const sourceEntrega = body.source_entrega !== null && body.source_entrega !== undefined && !Number.isNaN(Number(body.source_entrega)) ? Number(body.source_entrega) : null;

    if (contactType === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) {
      return NextResponse.json(
        { error: "Por favor ingresa un correo electrónico válido." },
        { status: 400 }
      );
    }
    if (contactType === "whatsapp" && contact.replace(/[^0-9]/g, "").length < 8) {
      return NextResponse.json(
        { error: "Por favor ingresa un número de WhatsApp válido (con código de país)." },
        { status: 400 }
      );
    }

    const res = await addSubscriber(contact, contactType, name, sourceEntrega);
    return NextResponse.json({
      ok: true,
      alreadyExists: res.alreadyExists,
      message: res.alreadyExists
        ? "Ya estabas registrado para recibir las entregas de los martes."
        : "¡Listo! Te avisaremos cada martes a las 8:00 a.m. cuando salga una nueva entrega.",
    });
  } catch (error) {
    console.error("Error POST /api/subscribe:", error);
    return NextResponse.json(
      { error: "No se pudo completar tu registro." },
      { status: 500 }
    );
  }
}
