export function parseUserAgent(ua: string): {
  device: string;
  os: string;
  browser: string;
} {
  const lower = (ua || "").toLowerCase();

  let device = "Escritorio";
  if (/ipad|tablet|playbook|silk/.test(lower)) {
    device = "Tablet";
  } else if (/mobile|iphone|ipod|android.*mobile|windows phone|blackberry/.test(lower)) {
    device = "Móvil";
  } else if (/android/.test(lower)) {
    device = "Móvil";
  }

  let os = "Otro";
  if (/android/.test(lower)) os = "Android";
  else if (/iphone|ipad|ipod/.test(lower)) os = "iOS";
  else if (/windows/.test(lower)) os = "Windows";
  else if (/mac os x|macintosh/.test(lower)) os = "macOS";
  else if (/linux/.test(lower)) os = "Linux";

  let browser = "Otro";
  if (/whatsapp/.test(lower)) browser = "WhatsApp In-App";
  else if (/fbav|fban|instagram/.test(lower)) browser = "Meta In-App";
  else if (/edg\//.test(lower)) browser = "Edge";
  else if (/opr\/|opera/.test(lower)) browser = "Opera";
  else if (/chrome\/|crios/.test(lower)) browser = "Chrome";
  else if (/firefox\/|fxios/.test(lower)) browser = "Firefox";
  else if (/safari\//.test(lower)) browser = "Safari";

  return { device, os, browser };
}

export function cleanReferrer(ref: string, currentHost: string): string {
  if (!ref) return "Directo / WhatsApp";
  try {
    const u = new URL(ref);
    if (currentHost && u.hostname.includes(currentHost)) {
      return "Navegación interna";
    }
    const host = u.hostname.replace(/^www\./, "");
    if (host.includes("whatsapp") || host === "wa.me") return "WhatsApp";
    if (host.includes("facebook") || host === "l.facebook.com" || host === "lm.facebook.com") return "Facebook";
    if (host.includes("instagram")) return "Instagram";
    if (host.includes("google.")) return "Google";
    if (host.includes("t.co") || host.includes("x.com") || host.includes("twitter")) return "X / Twitter";
    if (host.includes("linkedin")) return "LinkedIn";
    if (host.includes("sites.google.com")) return "Google Sites";
    return host;
  } catch {
    return "Directo / WhatsApp";
  }
}

export function decodeGeoHeader(val: string | null, fallback: string): string {
  if (!val) return fallback;
  try {
    return decodeURIComponent(val);
  } catch {
    return val;
  }
}
