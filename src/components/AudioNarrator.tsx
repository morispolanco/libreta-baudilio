"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Headphones,
  Pause,
  Play,
  RotateCcw,
  Square,
  Volume2,
} from "lucide-react";

export type VoiceProfile = "serena_latino" | "relato_pausado" | "cronista_firme";

interface AudioNarratorProps {
  entregaNum: number;
  title: string;
  chapterLabel?: string;
  bodyText: string;
  audioUrl?: string;
  voiceProfile?: VoiceProfile;
  defaultRate?: number;
  accentClass?: string;
  cardClass?: string;
  pillClass?: string;
  mutedClass?: string;
}

const PREFERRED_LATAM_LOCALES = [
  "es-419",
  "es-gt",
  "es-mx",
  "es-co",
  "es-ar",
  "es-us",
  "es-pe",
  "es-cl",
  "es-cr",
  "es-ec",
  "es-uy",
  "es-ve",
  "es-do",
  "es-pa",
];

const MALE_NAME_KEYWORDS = [
  "jorge",
  "carlos",
  "diego",
  "mateo",
  "sebastian",
  "sebastián",
  "andres",
  "andrés",
  "alvaro",
  "álvaro",
  "pablo",
  "fernando",
  "ricardo",
  "alejandro",
  "miguel",
  "enrique",
  "raul",
  "raúl",
  "javier",
  "martin",
  "martín",
  "rodrigo",
  "tomas",
  "tomás",
  "gustavo",
  "luis",
  "pedro",
  "juan",
  "hugo",
  "leonardo",
  "alberto",
  "oscar",
  "óscar",
  "eduardo",
  "guillermo",
  "hector",
  "héctor",
  "mauricio",
  "moris",
  "male",
  "man",
  "hombre",
  "masculino",
  "alonso",
  "gonzalo",
];

const FEMALE_NAME_KEYWORDS = [
  "maria",
  "maría",
  "sofia",
  "sofía",
  "camila",
  "valentina",
  "lucia",
  "lucía",
  "elena",
  "paula",
  "laura",
  "carolina",
  "andrea",
  "gabriela",
  "natalia",
  "carmen",
  "rosa",
  "ana",
  "isabel",
  "claudia",
  "monica",
  "mónica",
  "luisa",
  "dalia",
  "paloma",
  "penelope",
  "penélope",
  "female",
  "woman",
  "mujer",
  "femenino",
];

function scoreLatinMaleVoice(voice: SpeechSynthesisVoice): number {
  const lang = (voice.lang || "").toLowerCase().replace("_", "-");
  const name = (voice.name || "").toLowerCase();

  if (!lang.startsWith("es")) return -999;

  let score = 0;

  const latamIdx = PREFERRED_LATAM_LOCALES.findIndex((loc) => lang.startsWith(loc));
  if (latamIdx === 0) score += 65;
  else if (latamIdx > 0) score += 55 - latamIdx * 2;
  else if (lang === "es") score += 25;
  else if (lang.includes("es")) score += 10;

  if (
    name.includes("natural") ||
    name.includes("neural") ||
    name.includes("online") ||
    name.includes("enhanced")
  ) {
    score += 20;
  }

  const hasMaleHint = MALE_NAME_KEYWORDS.some((kw) => name.includes(kw));
  const hasFemaleHint = FEMALE_NAME_KEYWORDS.some((kw) => name.includes(kw));

  if (hasMaleHint) score += 50;
  if (hasFemaleHint && !hasMaleHint) score -= 80;

  if (lang.endsWith("-es") && !hasMaleHint) score -= 15;

  return score;
}

function splitIntoSpeechChunks(rawText: string): string[] {
  const clean = rawText
    .replace(/^###\s+/gm, "")
    .replace(/^---\s*$/gm, " . ")
    .replace(/[«»“”"]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!clean) return [];

  const sentences = clean.split(/(?<=[.!?…:;—])\s+/);
  const chunks: string[] = [];
  let current = "";

  for (const s of sentences) {
    if (!s.trim()) continue;
    if ((current + " " + s).trim().length <= 320) {
      current = current ? `${current} ${s}` : s;
    } else {
      if (current) chunks.push(current.trim());
      if (s.length > 320) {
        const parts = s.split(/,\s+/);
        let sub = "";
        for (const p of parts) {
          if ((sub + ", " + p).trim().length <= 320) {
            sub = sub ? `${sub}, ${p}` : p;
          } else {
            if (sub) chunks.push(sub.trim());
            sub = p;
          }
        }
        if (sub) current = sub.trim();
        else current = "";
      } else {
        current = s.trim();
      }
    }
  }
  if (current) chunks.push(current.trim());
  return chunks;
}

export default function AudioNarrator({
  entregaNum,
  title,
  chapterLabel,
  bodyText,
  audioUrl,
  voiceProfile = "serena_latino",
  defaultRate = 0.96,
  accentClass = "text-[#8C4A27]",
  cardClass = "bg-[#F3EDE3] border-[#E2D6C5]",
  pillClass = "bg-[#E9DFCF] text-[#4C3E32]",
  mutedClass = "text-[#6B5F52]",
}: AudioNarratorProps) {
  const hasStudioAudio = Boolean(audioUrl && audioUrl.trim().length > 0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [studioPlaying, setStudioPlaying] = useState(false);
  const [studioProgress, setStudioProgress] = useState(0);
  const [studioTime, setStudioTime] = useState("0:00");
  const [studioDuration, setStudioDuration] = useState("0:00");

  const [ttsSupported, setTtsSupported] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState<string>("");
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [chunkIndex, setChunkIndex] = useState(0);
  const [rate, setRate] = useState<number>(defaultRate || 0.96);

  const speakingRef = useRef(false);
  const pausedRef = useRef(false);
  const chunkIndexRef = useRef(0);
  const rateRef = useRef(rate);
  const chunksRef = useRef<string[]>([]);

  useEffect(() => {
    setRate(defaultRate || 0.96);
  }, [defaultRate]);

  useEffect(() => {
    rateRef.current = rate;
  }, [rate]);

  const chunks = useMemo(() => splitIntoSpeechChunks(bodyText), [bodyText]);
  chunksRef.current = chunks;

  const profileConfig = useMemo(() => {
    if (voiceProfile === "relato_pausado") {
      return { pitch: 0.92, rateAdjust: -0.04, label: "Voz masculina serena · Ritmo pausado" };
    }
    if (voiceProfile === "cronista_firme") {
      return { pitch: 0.96, rateAdjust: 0.02, label: "Voz masculina de cronista · Ritmo firme" };
    }
    return { pitch: 0.94, rateAdjust: 0, label: "Voz masculina latinoamericana · Natural" };
  }, [voiceProfile]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    setTtsSupported(true);

    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices() || [];
      const spanishVoices = list
        .filter((v) => (v.lang || "").toLowerCase().startsWith("es"))
        .sort((a, b) => scoreLatinMaleVoice(b) - scoreLatinMaleVoice(a));

      const pool = spanishVoices.length > 0 ? spanishVoices : list;
      setVoices(pool);

      if (spanishVoices.length > 0) {
        let savedUri = "";
        try {
          savedUri = localStorage.getItem("baudilio_male_voice_uri") || "";
        } catch {
          // ignore
        }
        const savedMatch = spanishVoices.find((v) => v.voiceURI === savedUri);
        if (savedMatch) {
          setSelectedVoiceUri(savedMatch.voiceURI);
        } else {
          setSelectedVoiceUri(spanishVoices[0].voiceURI);
        }
      }
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    return () => {
      if (window.speechSynthesis) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  const stopSpeech = useCallback(() => {
    speakingRef.current = false;
    pausedRef.current = false;
    chunkIndexRef.current = 0;
    setSpeaking(false);
    setPaused(false);
    setChunkIndex(0);
    try {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    stopSpeech();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setStudioPlaying(false);
      setStudioProgress(0);
    }
  }, [entregaNum, stopSpeech]);

  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, [stopSpeech]);

  const speakChunkAt = useCallback(
    (idx: number) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      const list = chunksRef.current;
      if (!speakingRef.current || idx >= list.length) {
        stopSpeech();
        return;
      }

      chunkIndexRef.current = idx;
      setChunkIndex(idx);

      const textToRead =
        idx === 0
          ? `${chapterLabel ? chapterLabel + ". " : ""}${title}. ${list[idx]}`
          : list[idx];

      const utter = new SpeechSynthesisUtterance(textToRead);
      const chosenVoice =
        voices.find((v) => v.voiceURI === selectedVoiceUri) || voices[0];
      if (chosenVoice) {
        utter.voice = chosenVoice;
        utter.lang = chosenVoice.lang || "es-419";
      } else {
        utter.lang = "es-419";
      }

      utter.pitch = profileConfig.pitch;
      utter.rate = Math.max(0.75, Math.min(1.25, rateRef.current + profileConfig.rateAdjust));

      utter.onend = () => {
        if (!speakingRef.current) return;
        const nextIdx = chunkIndexRef.current + 1;
        if (nextIdx < chunksRef.current.length) {
          speakChunkAt(nextIdx);
        } else {
          stopSpeech();
        }
      };

      utter.onerror = (ev) => {
        if (ev.error === "interrupted" || ev.error === "canceled") return;
        const nextIdx = chunkIndexRef.current + 1;
        if (speakingRef.current && nextIdx < chunksRef.current.length) {
          speakChunkAt(nextIdx);
        } else {
          stopSpeech();
        }
      };

      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
    },
    [chapterLabel, title, voices, selectedVoiceUri, profileConfig, stopSpeech]
  );

  const handlePlayOrPauseSpeech = () => {
    if (!ttsSupported || chunks.length === 0) return;

    if (!speaking) {
      speakingRef.current = true;
      pausedRef.current = false;
      setSpeaking(true);
      setPaused(false);
      speakChunkAt(chunkIndexRef.current || 0);
      return;
    }

    if (speaking && !paused) {
      pausedRef.current = true;
      setPaused(true);
      try {
        window.speechSynthesis.pause();
      } catch {
        // ignore
      }
      return;
    }

    if (speaking && paused) {
      pausedRef.current = false;
      setPaused(false);
      try {
        window.speechSynthesis.resume();
        setTimeout(() => {
          if (speakingRef.current && !pausedRef.current && !window.speechSynthesis.speaking) {
            speakChunkAt(chunkIndexRef.current);
          }
        }, 120);
      } catch {
        speakChunkAt(chunkIndexRef.current);
      }
    }
  };

  const handleVoiceChange = (uri: string) => {
    setSelectedVoiceUri(uri);
    try {
      localStorage.setItem("baudilio_male_voice_uri", uri);
    } catch {
      // ignore
    }
    if (speaking) {
      const idx = chunkIndexRef.current;
      window.speechSynthesis.cancel();
      setTimeout(() => {
        if (speakingRef.current) speakChunkAt(idx);
      }, 80);
    }
  };

  const fmtClock = (sec: number) => {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const toggleStudioAudio = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      el.playbackRate = rate;
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  };

  if (!hasStudioAudio && !ttsSupported) {
    return null;
  }

  const speechPct =
    chunks.length > 0
      ? Math.min(100, Math.round(((chunkIndex + (speaking ? 1 : 0)) / chunks.length) * 100))
      : 0;

  return (
    <section
      aria-label="Narración de voz de la entrega"
      className={`rounded-2xl border p-4 sm:p-5 mb-7 ${cardClass}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span className={`w-8 h-8 rounded-full flex items-center justify-center bg-[#8C4A27]/15 ${accentClass}`}>
            <Headphones className="w-4 h-4" />
          </span>
          <div>
            <p className={`text-xs uppercase tracking-wider font-semibold ${accentClass}`}>
              {hasStudioAudio ? "Audiolibro de la entrega" : "Escuchar en voz alta"}
            </p>
            <p className={`text-xs ${mutedClass}`}>
              {hasStudioAudio
                ? "Narración masculina latinoamericana"
                : profileConfig.label}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 text-xs">
          <span className={`mr-1 hidden sm:inline ${mutedClass}`}>Velocidad:</span>
          {[
            { label: "0.9x", val: 0.9 },
            { label: "1.0x", val: 0.96 },
            { label: "1.1x", val: 1.06 },
          ].map((opt) => {
            const active = Math.abs(rate - opt.val) < 0.03;
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => {
                  setRate(opt.val);
                  if (audioRef.current) audioRef.current.playbackRate = opt.val;
                }}
                className={`px-2 py-1 rounded-lg font-medium transition ${
                  active ? "bg-[#8C4A27] text-white" : pillClass
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {hasStudioAudio ? (
        <div className="space-y-2.5">
          <audio
            ref={audioRef}
            src={audioUrl}
            preload="metadata"
            onPlay={() => setStudioPlaying(true)}
            onPause={() => setStudioPlaying(false)}
            onEnded={() => {
              setStudioPlaying(false);
              setStudioProgress(0);
            }}
            onLoadedMetadata={(e) => setStudioDuration(fmtClock(e.currentTarget.duration))}
            onTimeUpdate={(e) => {
              const el = e.currentTarget;
              setStudioTime(fmtClock(el.currentTime));
              if (el.duration > 0) {
                setStudioProgress(Math.min(100, Math.round((el.currentTime / el.duration) * 100)));
              }
            }}
          />
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleStudioAudio}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-[#8C4A27] text-white hover:bg-[#733B1E] transition"
            >
              {studioPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{studioPlaying ? "Pausar narración" : "Escuchar entrega"}</span>
            </button>

            <div className="flex-1 h-2 rounded-full bg-black/10 overflow-hidden">
              <div
                className="h-full bg-[#8C4A27] transition-all duration-200"
                style={{ width: `${studioProgress}%` }}
              />
            </div>

            <span className={`text-xs tabular-nums shrink-0 ${mutedClass}`}>
              {studioTime} / {studioDuration}
            </span>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePlayOrPauseSpeech}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-[#8C4A27] text-white hover:bg-[#733B1E] transition"
            >
              {speaking && !paused ? (
                <>
                  <Pause className="w-4 h-4" />
                  <span>Pausar voz</span>
                </>
              ) : speaking && paused ? (
                <>
                  <Play className="w-4 h-4" />
                  <span>Continuar</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4" />
                  <span>Escuchar entrega</span>
                </>
              )}
            </button>

            {speaking && (
              <>
                <button
                  type="button"
                  onClick={stopSpeech}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition ${pillClass}`}
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>Detener</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopSpeech();
                    setTimeout(() => {
                      speakingRef.current = true;
                      setSpeaking(true);
                      speakChunkAt(0);
                    }, 80);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition ${pillClass}`}
                  title="Reiniciar desde el principio"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            {voices.length > 1 && (
              <select
                aria-label="Seleccionar voz masculina latinoamericana"
                value={selectedVoiceUri}
                onChange={(e) => handleVoiceChange(e.target.value)}
                className={`ml-auto max-w-full sm:max-w-[230px] px-2.5 py-1.5 rounded-xl text-xs border border-current/15 bg-transparent focus:outline-none ${mutedClass}`}
              >
                {voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI} className="text-[#1F1D1A] bg-[#FAF7F2]">
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            )}
          </div>

          {speaking && (
            <div className="space-y-1">
              <div className="h-1.5 rounded-full bg-black/10 overflow-hidden">
                <div
                  className="h-full bg-[#8C4A27] transition-all duration-300"
                  style={{ width: `${speechPct}%` }}
                />
              </div>
              <p className={`text-[11px] ${mutedClass}`}>
                Narrando tramo {chunkIndex + 1} de {chunks.length} ({speechPct}%)
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
