import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { getChapterByNum, getSettings } from "@/lib/db";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const CACHE_DIR = "/tmp/baudilio-narrations";

const VOICE_MAP: Record<string, string> = {
  serena_latino: "es-MX-JorgeNeural",
  relato_pausado: "es-CO-GonzaloNeural",
  cronista_firme: "es-AR-TomasNeural",
  eeuu_latino: "es-US-AlonsoNeural",
};

function cleanNarrationText(raw: string): string {
  return raw
    .replace(/^###\s+/gm, "")
    .replace(/^---\s*$/gm, " . ")
    .replace(/[«»“”"]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function splitParagraphsForSpeech(raw: string): string[] {
  const blocks = raw
    .split(/\n\s*\n/)
    .map((b) => cleanNarrationText(b))
    .filter((b) => b.length > 0 && b !== ".");

  const segments: string[] = [];
  for (const blk of blocks) {
    if (blk.length <= 900) {
      segments.push(blk);
    } else {
      const sentences = blk.split(/(?<=[.!?…:;—])\s+/);
      let buf = "";
      for (const s of sentences) {
        if ((buf + " " + s).trim().length <= 900) {
          buf = buf ? `${buf} ${s}` : s;
        } else {
          if (buf) segments.push(buf.trim());
          buf = s.trim();
        }
      }
      if (buf) segments.push(buf.trim());
    }
  }
  return segments;
}

// Edge TTS neural synthesis (returns MP3 bytes)
async function synthesizeWithEdgeTts(
  text: string,
  voiceName: string,
  ratePercent: number
): Promise<Buffer | null> {
  try {
    const rateStr = `${ratePercent >= 0 ? "+" : ""}${ratePercent}%`;
    const reqId = crypto.randomUUID().replace(/-/g, "");
    const secMsGecVersion = "1-130.0.2849.68";
    const edgeUrl = `wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=6A5AA1D4EAFF4E9FB37E23D68491D6F4&ConnectionId=${reqId}`;

    // Use global WebSocket if available (Node 22+)
    const WS = (globalThis as unknown as { WebSocket?: typeof WebSocket }).WebSocket;
    if (!WS) return null;

    return await new Promise<Buffer | null>((resolve) => {
      const timeout = setTimeout(() => {
        try {
          ws.close();
        } catch {}
        resolve(null);
      }, 25000);

      const audioChunks: Buffer[] = [];
      const ws = new WS(edgeUrl);

      ws.binaryType = "arraybuffer";

      ws.onopen = () => {
        const configMsg =
          `X-Timestamp:${new Date().toISOString()}\r\n` +
          `Content-Type:application/json; charset=utf-8\r\n` +
          `Path:speech.config\r\n\r\n` +
          JSON.stringify({
            context: {
              synthesis: {
                audio: {
                  metadataOptions: {
                    sentenceBoundaryEnabled: "false",
                    wordBoundaryEnabled: "false",
                  },
                  outputFormat: "audio-24khz-48kbitrate-mono-mp3",
                },
              },
            },
          });

        const escapedText = text
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;");

        const ssmlMsg =
          `X-RequestId:${reqId}\r\n` +
          `Content-Type:application/ssml+xml\r\n` +
          `X-Timestamp:${new Date().toISOString()}Z\r\n` +
          `Path:ssml\r\n\r\n` +
          `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='es-419'>` +
          `<voice name='Microsoft Server Speech Text to Speech Voice (${voiceName})'>` +
          `<prosody rate='${rateStr}' pitch='-2Hz'>${escapedText}</prosody>` +
          `</voice></speak>`;

        ws.send(configMsg);
        ws.send(ssmlMsg);
      };

      ws.onmessage = (event) => {
        if (typeof event.data === "string") {
          if (event.data.includes("Path:turn.end")) {
            clearTimeout(timeout);
            try {
              ws.close();
            } catch {}
            const full = Buffer.concat(audioChunks);
            resolve(full.length > 200 ? full : null);
          }
        } else if (event.data instanceof ArrayBuffer) {
          const buf = Buffer.from(event.data);
          const marker = Buffer.from("Path:audio\r\n");
          const idx = buf.indexOf(marker);
          if (idx !== -1) {
            const payload = buf.subarray(idx + marker.length);
            if (payload.length > 0) audioChunks.push(Buffer.from(payload));
          }
        }
      };

      ws.onerror = () => {
        clearTimeout(timeout);
        resolve(null);
      };

      ws.onclose = () => {
        clearTimeout(timeout);
        if (audioChunks.length > 0) {
          const full = Buffer.concat(audioChunks);
          resolve(full.length > 200 ? full : null);
        } else {
          resolve(null);
        }
      };
    });
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const entregaNum = Math.max(1, Number(searchParams.get("entrega") || "1") || 1);
    const segIdx = Math.max(0, Number(searchParams.get("seg") || "0") || 0);
    const profileParam = searchParams.get("profile") || "";
    const rateNum = Math.max(0.75, Math.min(1.25, Number(searchParams.get("rate") || "0.96") || 0.96));

    const [chapter, settings] = await Promise.all([
      getChapterByNum(entregaNum, false),
      getSettings(false),
    ]);

    if (!chapter || chapter.status !== "publicada" || !chapter.body) {
      return NextResponse.json({ error: "Entrega no disponible." }, { status: 404 });
    }

    const activeProfile = profileParam || settings.tts_voice_profile || "serena_latino";
    const voiceName = VOICE_MAP[activeProfile] || VOICE_MAP.serena_latino;
    const ratePercent = Math.round((rateNum - 1) * 100);

    const segments = splitParagraphsForSpeech(chapter.body);
    const totalSegments = Math.max(1, segments.length);
    const safeSeg = Math.min(segIdx, totalSegments - 1);
    const segmentText =
      safeSeg === 0
        ? `${chapter.chapter_label ? chapter.chapter_label + ". " : ""}${chapter.title}. ${segments[0] || ""}`
        : segments[safeSeg] || "";

    fs.mkdirSync(CACHE_DIR, { recursive: true });
    const hash = crypto
      .createHash("sha256")
      .update(`${entregaNum}|${safeSeg}|${voiceName}|${ratePercent}|${segmentText}`)
      .digest("hex")
      .slice(0, 24);
    const cachedPath = path.join(CACHE_DIR, `${hash}.mp3`);

    let audioBuffer: Buffer | null = null;
    if (fs.existsSync(cachedPath)) {
      audioBuffer = fs.readFileSync(cachedPath);
    } else {
      audioBuffer = await synthesizeWithEdgeTts(segmentText, voiceName, ratePercent);
      if (audioBuffer && audioBuffer.length > 200) {
        try {
          fs.writeFileSync(cachedPath, audioBuffer);
        } catch {}
      }
    }

    if (!audioBuffer || audioBuffer.length < 200) {
      return NextResponse.json(
        { error: "Servicio de voz neuronal no disponible en este entorno.", fallback: true },
        { status: 503 }
      );
    }

    return new NextResponse(new Uint8Array(audioBuffer), {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "public, max-age=86400",
        "X-Total-Segments": String(totalSegments),
        "X-Current-Segment": String(safeSeg),
        "X-Voice-Model": voiceName,
      },
    });
  } catch (error) {
    console.error("Error GET /api/narrate:", error);
    return NextResponse.json({ error: "Error generando narración.", fallback: true }, { status: 500 });
  }
}
