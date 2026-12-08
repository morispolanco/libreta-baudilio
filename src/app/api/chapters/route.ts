import { NextResponse } from "next/server";
import { getChapters, getSettings } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [chapters, settings] = await Promise.all([
      getChapters(false),
      getSettings(false),
    ]);
    return NextResponse.json({ chapters, settings });
  } catch (error) {
    console.error("Error GET /api/chapters:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar las entregas." },
      { status: 500 }
    );
  }
}
