import { NextRequest, NextResponse } from "next/server";
import {
  clearAdminSessionCookie,
  createAdminSessionCookie,
  isAdminAuthenticated,
  verifyAdminPin,
} from "@/lib/auth";
import { hasDatabase } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const authenticated = await isAdminAuthenticated();
    return NextResponse.json({ authenticated, dbConnected: hasDatabase() });
  } catch (error) {
    console.error("Error GET /api/admin/auth:", error);
    return NextResponse.json({ authenticated: false, dbConnected: hasDatabase() });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const pin = String(body.pin || "");
    const valid = await verifyAdminPin(pin);
    if (!valid) {
      return NextResponse.json(
        { error: "PIN incorrecto. Verifica tu clave editorial." },
        { status: 401 }
      );
    }
    await createAdminSessionCookie();
    return NextResponse.json({ authenticated: true, dbConnected: hasDatabase() });
  } catch (error) {
    console.error("Error POST /api/admin/auth:", error);
    return NextResponse.json({ error: "Error al iniciar sesión." }, { status: 500 });
  }
}

export async function DELETE() {
  clearAdminSessionCookie();
  return NextResponse.json({ authenticated: false });
}
