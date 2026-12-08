"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertCircle, Headphones, Pause, Play, Volume2 } from "lucide-react";
import { normalizeExternalAudioUrl } from "@/lib/audio-url";

interface ExternalAudioPlayerProps {
  entregaNum: number;
  title: string;
  audioUrl?: string;
  accentClass?: string;
  cardClass?: string;
  pillClass?: string;
  mutedClass?: string;
}

export default function ExternalAudioPlayer({
  entregaNum,
  title,
  audioUrl,
  accentClass = "text-[#8C4A27]",
  cardClass = "bg-[#F3EDE3] border-[#E2D6C5]",
  pillClass = "bg-[#E9DFCF] text-[#4C3E32]",
  mutedClass = "text-[#6B5F52]",
}: ExternalAudioPlayerProps) {
  const normalizedUrl = normalizeExternalAudioUrl(audioUrl);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTimeStr, setCurrentTimeStr] = useState("0:00");
  const [durationStr, setDurationStr] = useState("0:00");
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [loadError, setLoadError] = useState<string>("");

  useEffect(() => {
    setPlaying(false);
    setProgress(0);
    setCurrentTimeStr("0:00");
    setDurationStr("0:00");
    setLoadError("");
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [entregaNum, normalizedUrl]);

  if (!normalizedUrl) {
    return null;
  }

  const formatTime = (sec: number) => {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const handleToggle = () => {
    const el = audioRef.current;
    if (!el) return;
    setLoadError("");
    if (el.paused) {
      el.playbackRate = playbackRate;
      el.play().catch(() => {
        setLoadError(
          "No se pudo reproducir el archivo de audio desde esa URL. Verifica que el enlace sea público y apunte directo al archivo de audio."
        );
      });
    } else {
      el.pause();
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const pct = Number(e.target.value);
    setProgress(pct);
    const el = audioRef.current;
    if (el && Number.isFinite(el.duration) && el.duration > 0) {
      el.currentTime = (pct / 100) * el.duration;
    }
  };

  return (
    <section
      aria-label={`Audio de la Entrega ${entregaNum}`}
      className={`rounded-2xl border p-4 sm:p-5 mb-7 ${cardClass}`}
    >
      <audio
        ref={audioRef}
        src={normalizedUrl}
        preload="metadata"
        onPlay={() => {
          setPlaying(true);
          setLoadError("");
        }}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setProgress(0);
        }}
        onError={() => {
          setPlaying(false);
          setLoadError(
            "El servidor externo no permitió cargar o reproducir este archivo de audio (revisa que el enlace sea directo y público)."
          );
        }}
        onLoadedMetadata={(e) => {
          setDurationStr(formatTime(e.currentTarget.duration));
        }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          setCurrentTimeStr(formatTime(el.currentTime));
          if (Number.isFinite(el.duration) && el.duration > 0) {
            setProgress(Math.min(100, Math.round((el.currentTime / el.duration) * 100)));
          }
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`w-8 h-8 rounded-full flex items-center justify-center bg-[#8C4A27]/15 ${accentClass}`}
          >
            <Headphones className="w-4 h-4" />
          </span>
          <div>
            <p className={`text-xs uppercase tracking-wider font-semibold ${accentClass}`}>
              Audio de la entrega
            </p>
            <p className={`text-xs truncate max-w-[240px] sm:max-w-[380px] ${mutedClass}`}>
              Entrega {entregaNum} · {title}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 text-xs">
          <Volume2 className={`w-3.5 h-3.5 mr-0.5 ${mutedClass}`} />
          {[0.9, 1, 1.15].map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => {
                setPlaybackRate(spd);
                if (audioRef.current) audioRef.current.playbackRate = spd;
              }}
              className={`px-2 py-1 rounded-lg font-medium transition ${
                Math.abs(playbackRate - spd) < 0.02
                  ? "bg-[#8C4A27] text-white"
                  : pillClass
              }`}
            >
              {spd}x
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleToggle}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-[#8C4A27] text-white hover:bg-[#733B1E] transition shrink-0"
        >
          {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          <span>{playing ? "Pausar" : "Escuchar audio"}</span>
        </button>

        <input
          type="range"
          min={0}
          max={100}
          value={progress}
          onChange={handleSeek}
          aria-label="Progreso del audio"
          className="flex-1 accent-[#8C4A27] cursor-pointer"
        />

        <span className={`text-xs tabular-nums shrink-0 ${mutedClass}`}>
          {currentTimeStr} / {durationStr}
        </span>
      </div>

      {loadError && (
        <p className="mt-2.5 text-xs text-red-700 flex items-start gap-1.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{loadError}</span>
        </p>
      )}
    </section>
  );
}
