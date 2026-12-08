import crypto from "crypto";
import { cookies } from "next/headers";
import { getSettings } from "@/lib/db";

const COOKIE_NAME = "baudilio_admin_token";

function getSecret(): string {
  return (
    process.env.ADMIN_SECRET ||
    process.env.DATABASE_URL ||
    "la-libreta-de-baudilio-asuncion-mita-1962-secret"
  );
}

function signToken(pin: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(`baudilio-admin:${pin}`)
    .digest("hex");
}

export async function verifyAdminPin(inputPin: string): Promise<boolean> {
  const settings = await getSettings(true);
  const expectedPin = (settings.admin_pin || process.env.ADMIN_PIN || "1962").trim();
  const a = Buffer.from(inputPin.trim());
  const b = Buffer.from(expectedPin);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function createAdminSessionCookie(): Promise<void> {
  const settings = await getSettings(true);
  const expectedPin = (settings.admin_pin || process.env.ADMIN_PIN || "1962").trim();
  const token = signToken(expectedPin);
  const cookieStore = cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14, // 14 días
  });
}

export function clearAdminSessionCookie(): void {
  const cookieStore = cookies();
  cookieStore.set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const cookieStore = cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return false;
  const settings = await getSettings(true);
  const expectedPin = (settings.admin_pin || process.env.ADMIN_PIN || "1962").trim();
  const expectedToken = signToken(expectedPin);
  const a = Buffer.from(token);
  const b = Buffer.from(expectedToken);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
