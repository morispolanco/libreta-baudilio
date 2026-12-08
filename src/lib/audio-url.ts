export function normalizeExternalAudioUrl(rawUrl?: string | null): string {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return "";

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return "";
    }

    // Convertir enlaces de compartir de Google Drive a enlace directo de descarga/reproducción
    // Ej.: https://drive.google.com/file/d/<ID>/view?usp=sharing -> https://drive.google.com/uc?export=download&id=<ID>
    if (parsed.hostname === "drive.google.com") {
      const fileMatch = parsed.pathname.match(/\/file\/d\/([^/]+)/);
      if (fileMatch && fileMatch[1]) {
        return `https://drive.google.com/uc?export=download&id=${fileMatch[1]}`;
      }
      const idParam = parsed.searchParams.get("id");
      if (idParam) {
        return `https://drive.google.com/uc?export=download&id=${idParam}`;
      }
    }

    // Convertir enlaces de Dropbox (?dl=0 -> ?raw=1)
    if (parsed.hostname.endsWith("dropbox.com")) {
      parsed.searchParams.delete("dl");
      parsed.searchParams.set("raw", "1");
      return parsed.toString();
    }

    return parsed.toString();
  } catch {
    // Permitir rutas locales relativas si empiezan con /
    if (trimmed.startsWith("/")) return trimmed;
    return "";
  }
}
