"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Heart,
  Home,
  Library,
  Lightbulb,
  Lock,
  Mail,
  Menu,
  MessageCircle,
  MessageSquare,
  Moon,
  Send,
  Share2,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import {
  Chapter,
  CommentRow,
  ReactionCounts,
  ReactionType,
  SiteSettings,
} from "@/types";
import { SERIES_ROADMAP } from "@/data/series-roadmap";
import GoogleAnalytics from "@/components/GoogleAnalytics";
import AudioNarrator from "@/components/AudioNarrator";

type ThemeMode = "papel" | "sepia" | "noche";

interface ReaderAppProps {
  chapters: Chapter[];
  settings: SiteSettings;
  initialEntrega: number;
}

function getOrCreateVisitorId(): string {
  try {
    const key = "baudilio_visitor_id";
    let id = localStorage.getItem(key);
    if (!id) {
      id = `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return `v_anon_${Math.random().toString(36).slice(2, 10)}`;
  }
}

function createSessionId(): string {
  return `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function formatCommentDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("es-GT", {
      day: "numeric",
      month: "short",
    });
  } catch {
    return "";
  }
}

export default function ReaderApp({
  chapters,
  settings,
  initialEntrega,
}: ReaderAppProps) {
  const router = useRouter();
  const [selectedNum, setSelectedNum] = useState<number>(initialEntrega);
  const [theme, setTheme] = useState<ThemeMode>("papel");
  const [fontSize, setFontSize] = useState<number>(19);
  const [scrollPct, setScrollPct] = useState<number>(0);
  const [indexOpen, setIndexOpen] = useState<boolean>(false);
  const [seriesOpen, setSeriesOpen] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  // Participación: comentarios y reacciones reales
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [reactions, setReactions] = useState<ReactionCounts>({
    me_llego: 0,
    buen_consejo: 0,
    esperando_martes: 0,
  });
  const [myReactions, setMyReactions] = useState<ReactionType[]>([]);
  const [commentAuthor, setCommentAuthor] = useState("");
  const [commentMessage, setCommentMessage] = useState("");
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [commentFeedback, setCommentFeedback] = useState("");
  const [engageDbReady, setEngageDbReady] = useState(true);

  // Suscripción de recordatorio semanal
  const [subType, setSubType] = useState<"email" | "whatsapp">("email");
  const [subName, setSubName] = useState("");
  const [subContact, setSubContact] = useState("");
  const [subSubmitting, setSubSubmitting] = useState(false);
  const [subFeedback, setSubFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Acceso discreto a /admin: 5 toques rápidos en el título
  const tapCountRef = useRef<number>(0);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Estado de analítica por sesión de lectura
  const sessionIdRef = useRef<string>("");
  const activeSecondsRef = useRef<number>(0);
  const maxScrollRef = useRef<number>(0);
  const clickedShareRef = useRef<boolean>(false);
  const clickedBuyRef = useRef<boolean>(false);
  const clickedReplyRef = useRef<boolean>(false);
  const utmRef = useRef({ source: "", medium: "", campaign: "", referrer: "" });

  useEffect(() => {
    setSelectedNum(initialEntrega);
  }, [initialEntrega]);

  // Cargar preferencias de lectura
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("baudilio_theme") as ThemeMode | null;
      if (savedTheme === "papel" || savedTheme === "sepia" || savedTheme === "noche") {
        setTheme(savedTheme);
      }
      const savedSize = Number(localStorage.getItem("baudilio_font_size"));
      if (savedSize >= 15 && savedSize <= 26) {
        setFontSize(savedSize);
      }
      const savedReaderName = localStorage.getItem("baudilio_reader_name");
      if (savedReaderName) setCommentAuthor(savedReaderName);
    } catch {
      // ignore
    }
  }, []);

  const changeTheme = (next: ThemeMode) => {
    setTheme(next);
    try {
      localStorage.setItem("baudilio_theme", next);
    } catch {
      // ignore
    }
  };

  const changeFontSize = (delta: number) => {
    setFontSize((prev) => {
      const next = Math.max(15, Math.min(26, prev + delta));
      try {
        localStorage.setItem("baudilio_font_size", String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Atajo administrativo Ctrl + Shift + A
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "a") {
        e.preventDefault();
        router.push("/admin");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router]);

  const handleLogoTap = () => {
    tapCountRef.current += 1;
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      router.push("/admin");
      return;
    }
    tapTimerRef.current = setTimeout(() => {
      tapCountRef.current = 0;
    }, 1800);
  };

  const currentChapter = useMemo(() => {
    return (
      chapters.find((c) => c.entrega_num === selectedNum) ||
      chapters.find((c) => c.status === "publicada") ||
      chapters[0]
    );
  }, [chapters, selectedNum]);

  const publishedChapters = useMemo(
    () => chapters.filter((c) => c.status === "publicada"),
    [chapters]
  );

  // Cargar comentarios y reacciones de la entrega actual
  useEffect(() => {
    if (!currentChapter || currentChapter.status !== "publicada") return;
    const vid = getOrCreateVisitorId();
    setCommentFeedback("");
    fetch(`/api/engage?entrega=${currentChapter.entrega_num}&visitor_id=${encodeURIComponent(vid)}`)
      .then((r) => r.json())
      .then((d) => {
        setComments(Array.isArray(d.comments) ? d.comments : []);
        if (d.reactions) setReactions(d.reactions);
        setMyReactions(Array.isArray(d.myReactions) ? d.myReactions : []);
        setEngageDbReady(Boolean(d.dbConnected));
      })
      .catch(() => {});
  }, [currentChapter]);

  // Capturar parámetros UTM y referrer al entrar
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const s = params.get("utm_source") || sessionStorage.getItem("b_utm_source") || "";
      const m = params.get("utm_medium") || sessionStorage.getItem("b_utm_medium") || "";
      const c = params.get("utm_campaign") || sessionStorage.getItem("b_utm_campaign") || "";
      const r = document.referrer || sessionStorage.getItem("b_referrer") || "";
      if (s) sessionStorage.setItem("b_utm_source", s);
      if (m) sessionStorage.setItem("b_utm_medium", m);
      if (c) sessionStorage.setItem("b_utm_campaign", c);
      if (r && !sessionStorage.getItem("b_referrer")) sessionStorage.setItem("b_referrer", r);
      utmRef.current = { source: s, medium: m, campaign: c, referrer: r };

      const entregaParam = params.get("entrega");
      if (entregaParam && !Number.isNaN(Number(entregaParam))) {
        const num = Number(entregaParam);
        if (chapters.some((ch) => ch.entrega_num === num)) {
          setSelectedNum(num);
        }
      }
    } catch {
      // ignore
    }
  }, [chapters]);

  const sendTrack = useCallback(
    (useBeacon = false) => {
      try {
        if (localStorage.getItem("baudilio_ignore_tracking") === "true") return;
        if (!sessionIdRef.current || !currentChapter) return;

        const payload = {
          session_id: sessionIdRef.current,
          visitor_id: getOrCreateVisitorId(),
          entrega_num: currentChapter.entrega_num,
          page_path: window.location.pathname + window.location.search,
          utm_source: utmRef.current.source,
          utm_medium: utmRef.current.medium,
          utm_campaign: utmRef.current.campaign,
          referrer: utmRef.current.referrer,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "",
          duration_sec: activeSecondsRef.current,
          max_scroll: maxScrollRef.current,
          clicked_share: clickedShareRef.current,
          clicked_buy: clickedBuyRef.current,
          clicked_reply: clickedReplyRef.current,
        };

        const body = JSON.stringify(payload);
        if (useBeacon && navigator.sendBeacon) {
          const blob = new Blob([body], { type: "application/json" });
          navigator.sendBeacon("/api/track", blob);
        } else {
          fetch("/api/track", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body,
            keepalive: true,
          }).catch(() => {});
        }
      } catch {
        // ignore
      }
    },
    [currentChapter]
  );

  // Seguimiento real de visita, tiempo activo y scroll por entrega
  useEffect(() => {
    if (!currentChapter) return;

    sessionIdRef.current = createSessionId();
    activeSecondsRef.current = 0;
    maxScrollRef.current = 0;
    clickedShareRef.current = false;
    clickedBuyRef.current = false;
    clickedReplyRef.current = false;
    setScrollPct(0);

    sendTrack(false);

    const secInterval = setInterval(() => {
      if (document.visibilityState === "visible") {
        activeSecondsRef.current += 1;
      }
    }, 1000);

    const pingInterval = setInterval(() => {
      if (document.visibilityState === "visible") {
        sendTrack(false);
      }
    }, 15000);

    const onScroll = () => {
      const docEl = document.documentElement;
      const scrollTop = window.scrollY || docEl.scrollTop;
      const scrollHeight = docEl.scrollHeight - docEl.clientHeight;
      const pct = scrollHeight > 0 ? Math.min(100, Math.round((scrollTop / scrollHeight) * 100)) : 100;
      setScrollPct(pct);
      if (pct > maxScrollRef.current) {
        maxScrollRef.current = pct;
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        sendTrack(true);
      }
    };

    const onPageHide = () => {
      sendTrack(true);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);

    return () => {
      sendTrack(true);
      clearInterval(secInterval);
      clearInterval(pingInterval);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [currentChapter, sendTrack]);

  const navigateToEntrega = (num: number) => {
    setSelectedNum(num);
    setIndexOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
    try {
      const url = new URL(window.location.href);
      url.pathname = `/entrega/${num}`;
      url.searchParams.delete("entrega");
      window.history.pushState({}, "", url.toString());
    } catch {
      // ignore
    }
  };

  const handleToggleReaction = async (reactionType: ReactionType) => {
    if (!currentChapter) return;
    const vid = getOrCreateVisitorId();
    const res = await fetch("/api/engage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "reaction",
        entrega_num: currentChapter.entrega_num,
        visitor_id: vid,
        reaction_type: reactionType,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.reactions) setReactions(data.reactions);
      if (Array.isArray(data.myReactions)) setMyReactions(data.myReactions);
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentChapter) return;
    setCommentSubmitting(true);
    setCommentFeedback("");
    try {
      const res = await fetch("/api/engage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "comment",
          entrega_num: currentChapter.entrega_num,
          author_name: commentAuthor,
          message: commentMessage,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCommentFeedback(data.error || "No se pudo publicar tu comentario.");
        return;
      }
      if (data.comment) {
        setComments((prev) => [data.comment, ...prev]);
      }
      try {
        localStorage.setItem("baudilio_reader_name", commentAuthor.trim());
      } catch {
        // ignore
      }
      setCommentMessage("");
      setCommentFeedback("¡Gracias por escribir en La libreta abierta!");
    } finally {
      setCommentSubmitting(false);
    }
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentChapter) return;
    setSubSubmitting(true);
    setSubFeedback(null);
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contact: subContact,
          contact_type: subType,
          name: subName,
          source_entrega: currentChapter.entrega_num,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubFeedback({ ok: false, text: data.error || "No se pudo completar el registro." });
        return;
      }
      setSubFeedback({ ok: true, text: data.message });
      setSubContact("");
      setSubName("");
    } finally {
      setSubSubmitting(false);
    }
  };

  const getShareUrl = () => {
    if (typeof window === "undefined" || !currentChapter) return "";
    return `${window.location.origin}/entrega/${currentChapter.entrega_num}?utm_source=whatsapp&utm_medium=lector_compartido&utm_campaign=entrega${currentChapter.entrega_num}`;
  };

  const handleShareWhatsApp = () => {
    if (!currentChapter) return;
    clickedShareRef.current = true;
    sendTrack(false);
    const shareUrl = getShareUrl();
    const quote = currentChapter.quote ? `«${currentChapter.quote}»\n\n` : "";
    const text = `${quote}Te comparto la Entrega ${currentChapter.entrega_num} de *${settings.site_title}*: *${currentChapter.title}* (por ${settings.author_name}).\n\nLéela aquí: ${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  const handleReplyWhatsApp = () => {
    if (!currentChapter) return;
    clickedReplyRef.current = true;
    sendTrack(false);
    const cleanPhone = (settings.whatsapp_number || "").replace(/[^0-9]/g, "");
    const text = `Hola Moris, acabo de leer la Entrega ${currentChapter.entrega_num} de Baudilio («${currentChapter.title}»). Sobre la pregunta de La libreta abierta, te cuento: `;
    const url = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleCopyLink = async () => {
    if (!currentChapter) return;
    clickedShareRef.current = true;
    sendTrack(false);
    try {
      await navigator.clipboard.writeText(getShareUrl());
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      // ignore
    }
  };

  const handleBuyClick = () => {
    clickedBuyRef.current = true;
    sendTrack(false);
  };

  const themeClasses = {
    papel: {
      page: "bg-[#FAF7F2] text-[#1F1D1A]",
      header: "bg-[#FAF7F2]/95 border-[#E6DDD0]",
      card: "bg-[#F3EDE3] border-[#E2D6C5]",
      input: "bg-white border-[#D9CCB8] text-[#1F1D1A]",
      muted: "text-[#6B5F52]",
      accent: "text-[#8C4A27]",
      accentBg: "bg-[#8C4A27] text-[#FAF7F2] hover:bg-[#733B1E]",
      banner: "bg-[#EFE6D8] text-[#5B4431] border-[#E2D6C5]",
      divider: "border-[#E6DDD0]",
      pill: "bg-[#E9DFCF] text-[#4C3E32]",
    },
    sepia: {
      page: "bg-[#F1E6D2] text-[#2B2118]",
      header: "bg-[#F1E6D2]/95 border-[#DFCFAF]",
      card: "bg-[#E8D9BE] border-[#D6C3A1]",
      input: "bg-[#FAF3E6] border-[#CDB68E] text-[#2B2118]",
      muted: "text-[#6D5A47]",
      accent: "text-[#84411F]",
      accentBg: "bg-[#84411F] text-[#FAF3E6] hover:bg-[#6A3317]",
      banner: "bg-[#E5D4B7] text-[#513B26] border-[#D6C3A1]",
      divider: "border-[#DFCFAF]",
      pill: "bg-[#DECAA9] text-[#3F2E1E]",
    },
    noche: {
      page: "bg-[#141311] text-[#E5DFD3]",
      header: "bg-[#141311]/95 border-[#2A2621]",
      card: "bg-[#1E1C19] border-[#302B25]",
      input: "bg-[#141311] border-[#3B352D] text-[#E5DFD3]",
      muted: "text-[#A79E90]",
      accent: "text-[#D98B5F]",
      accentBg: "bg-[#C27144] text-[#141311] hover:bg-[#D98B5F]",
      banner: "bg-[#1D1A16] text-[#D7C6B0] border-[#2E2923]",
      divider: "border-[#2A2621]",
      pill: "bg-[#28241F] text-[#CFC6B8]",
    },
  }[theme];

  const prevChapter = chapters.find((c) => c.entrega_num === (currentChapter?.entrega_num || 1) - 1);
  const nextChapter = chapters.find((c) => c.entrega_num === (currentChapter?.entrega_num || 1) + 1);

  const paragraphs = useMemo(() => {
    if (!currentChapter?.body) return [];
    return currentChapter.body
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);
  }, [currentChapter]);

  return (
    <div className={`min-h-screen transition-colors duration-200 ${themeClasses.page}`}>
      <GoogleAnalytics gaId={settings.ga4_id} />

      {/* Barra fija de progreso de lectura */}
      <div className="fixed top-0 left-0 right-0 h-1 z-50 bg-transparent">
        <div
          className="h-full bg-[#8C4A27] transition-all duration-150"
          style={{ width: `${scrollPct}%` }}
        />
      </div>

      {/* Barra superior */}
      <header className={`sticky top-0 z-40 border-b backdrop-blur ${themeClasses.header}`}>
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              href="/"
              aria-label="Volver a la portada ilustrada"
              title="Portada"
              className={`p-2 rounded-lg transition hover:opacity-80 ${themeClasses.pill}`}
            >
              <Home className="w-4 h-4" />
            </Link>
            <button
              onClick={() => setIndexOpen(true)}
              aria-label="Abrir índice de entregas"
              className={`p-2 rounded-lg transition hover:opacity-80 ${themeClasses.pill}`}
            >
              <Menu className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleLogoTap}
              className="font-serif font-semibold text-base sm:text-lg tracking-tight truncate text-left select-none"
              title="La libreta de Baudilio"
            >
              {settings.site_title}
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setSeriesOpen(true)}
              aria-label="Ver la serie de 9 libros"
              className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium transition hover:opacity-80 ${themeClasses.pill}`}
            >
              <Library className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">La Serie</span>
            </button>

            <div className={`inline-flex items-center rounded-lg p-0.5 ${themeClasses.pill}`}>
              <button
                onClick={() => changeFontSize(-1)}
                aria-label="Reducir tamaño de letra"
                className="px-2 py-1 text-xs font-medium rounded hover:opacity-75"
              >
                A-
              </button>
              <button
                onClick={() => changeFontSize(1)}
                aria-label="Aumentar tamaño de letra"
                className="px-2 py-1 text-xs font-medium rounded hover:opacity-75"
              >
                A+
              </button>
            </div>

            <div className={`inline-flex items-center rounded-lg p-0.5 ${themeClasses.pill}`}>
              <button
                onClick={() => changeTheme("papel")}
                aria-label="Tema Papel"
                title="Papel"
                className={`p-1.5 rounded ${theme === "papel" ? "bg-white text-[#8C4A27] shadow-sm" : "opacity-60"}`}
              >
                <Sun className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => changeTheme("sepia")}
                aria-label="Tema Sepia"
                title="Sepia"
                className={`px-1.5 py-1 text-[11px] font-serif font-bold rounded ${theme === "sepia" ? "bg-[#F1E6D2] text-[#84411F] shadow-sm" : "opacity-60"}`}
              >
                S
              </button>
              <button
                onClick={() => changeTheme("noche")}
                aria-label="Tema Noche"
                title="Noche"
                className={`p-1.5 rounded ${theme === "noche" ? "bg-[#141311] text-[#D98B5F] shadow-sm" : "opacity-60"}`}
              >
                <Moon className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Banner discreto de calendario */}
      <div className={`border-b text-center px-4 py-2 text-xs sm:text-sm ${themeClasses.banner}`}>
        <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Calendar className="w-3.5 h-3.5" />
            {settings.schedule_banner}
          </span>
          {settings.promo_enabled && settings.promo_text && (
            <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${themeClasses.accentBg}`}>
              {settings.promo_text}
            </span>
          )}
        </div>
      </div>

      {/* Contenido principal */}
      <main className="max-w-[68ch] mx-auto px-5 sm:px-6 pt-8 pb-20">
        {currentChapter && (
          <>
            {/* Encabezado de entrega */}
            <div className="mb-8">
              <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-wider font-medium mb-3">
                <span className={themeClasses.accent}>
                  Libro {currentChapter.book_num} · {currentChapter.book_title}
                </span>
                <span className={themeClasses.muted}>·</span>
                <span className={themeClasses.muted}>
                  Entrega {currentChapter.entrega_num} de {chapters.length}
                </span>
                {currentChapter.chapter_label && (
                  <>
                    <span className={themeClasses.muted}>·</span>
                    <span className={themeClasses.muted}>{currentChapter.chapter_label}</span>
                  </>
                )}
              </div>

              <h1 className="font-serif text-3xl sm:text-4xl font-bold leading-tight mb-3">
                {currentChapter.title}
              </h1>

              {currentChapter.subtitle && (
                <p className={`font-serif text-base sm:text-lg leading-relaxed mb-4 ${themeClasses.muted}`}>
                  {currentChapter.subtitle}
                </p>
              )}

              <div className={`flex flex-wrap items-center gap-4 text-xs pb-6 border-b ${themeClasses.divider} ${themeClasses.muted}`}>
                <span>Por {settings.author_name}</span>
                {currentChapter.publish_date && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {currentChapter.publish_date}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {currentChapter.reading_minutes} min de lectura
                </span>
              </div>
            </div>

            {currentChapter.status === "publicada" ? (
              <>
                <AudioNarrator
                  entregaNum={currentChapter.entrega_num}
                  title={currentChapter.title}
                  chapterLabel={currentChapter.chapter_label}
                  bodyText={currentChapter.body}
                  audioUrl={currentChapter.audio_url}
                  voiceProfile={settings.tts_voice_profile || "serena_latino"}
                  defaultRate={settings.tts_rate || 0.96}
                  accentClass={themeClasses.accent}
                  cardClass={themeClasses.card}
                  pillClass={themeClasses.pill}
                  mutedClass={themeClasses.muted}
                />

                {currentChapter.intro_note && (
                  <aside className={`rounded-xl border p-4 sm:p-5 mb-8 text-sm leading-relaxed ${themeClasses.card}`}>
                    <p className="italic">{currentChapter.intro_note}</p>
                  </aside>
                )}

                {currentChapter.epigraph && currentChapter.entrega_num > 1 && (
                  <blockquote className={`border-l-2 border-[#8C4A27] pl-4 py-1 mb-8 font-serif italic text-base ${themeClasses.muted}`}>
                    «{currentChapter.epigraph}»
                  </blockquote>
                )}

                {/* Cuerpo literario */}
                <article
                  className="font-serif space-y-5 leading-[1.8]"
                  style={{ fontSize: `${fontSize}px` }}
                >
                  {paragraphs.map((para, idx) => {
                    if (para === "---") {
                      return (
                        <div key={idx} className="py-4 flex justify-center">
                          <span className={`text-sm tracking-[0.4em] ${themeClasses.muted}`}>
                            * * *
                          </span>
                        </div>
                      );
                    }
                    if (para.startsWith("### ")) {
                      return (
                        <h2
                          key={idx}
                          className={`font-serif text-xl sm:text-2xl font-bold pt-4 pb-1 ${themeClasses.accent}`}
                        >
                          {para.replace("### ", "")}
                        </h2>
                      );
                    }
                    if (para === "Asunción Mita, 2027") {
                      return (
                        <p key={idx} className={`italic text-base ${themeClasses.muted}`}>
                          {para}
                        </p>
                      );
                    }
                    if (para.startsWith("Nota del autor:")) {
                      return (
                        <div
                          key={idx}
                          className={`mt-8 rounded-xl border p-5 font-sans text-sm leading-relaxed ${themeClasses.card}`}
                        >
                          {para}
                        </div>
                      );
                    }
                    return (
                      <p key={idx} className="text-pretty">
                        {para}
                      </p>
                    );
                  })}
                </article>

                <div className="my-10 flex justify-center">
                  <span className={`text-sm tracking-[0.5em] ${themeClasses.muted}`}>· · ·</span>
                </div>

                {/* 1. LA LIBRETA ABIERTA: Reacciones + Comentarios reales + WhatsApp */}
                <section className={`rounded-2xl border p-5 sm:p-6 mb-6 space-y-5 ${themeClasses.card}`}>
                  <div>
                    <div className="flex items-center gap-2 text-xs uppercase tracking-wider font-semibold mb-2">
                      <BookOpen className={`w-4 h-4 ${themeClasses.accent}`} />
                      <span className={themeClasses.accent}>La libreta abierta</span>
                    </div>
                    {currentChapter.question && (
                      <p className="font-serif text-lg font-medium leading-snug">
                        {currentChapter.question}
                      </p>
                    )}
                  </div>

                  {/* Botones de reacción con contadores reales */}
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { key: "me_llego", label: "Me llegó", icon: Heart },
                        { key: "buen_consejo", label: "Buen consejo", icon: Lightbulb },
                        { key: "esperando_martes", label: "Esperando el martes", icon: Sparkles },
                      ] as { key: ReactionType; label: string; icon: React.ComponentType<{ className?: string }> }[]
                    ).map((item) => {
                      const Icon = item.icon;
                      const active = myReactions.includes(item.key);
                      const count = reactions[item.key] || 0;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => handleToggleReaction(item.key)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                            active
                              ? "bg-[#8C4A27] text-white border-[#8C4A27]"
                              : `${themeClasses.input} hover:border-[#8C4A27]`
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{item.label}</span>
                          <span className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[11px] ${active ? "bg-white/20" : themeClasses.pill}`}>
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Caja de comentarios */}
                  {engageDbReady && (
                    <form onSubmit={handleSubmitComment} className="space-y-3 pt-2 border-t border-current/10">
                      <p className={`text-xs font-medium ${themeClasses.muted}`}>
                        Deja tu comentario en esta página o responde al autor por WhatsApp:
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          required
                          placeholder="Tu nombre"
                          value={commentAuthor}
                          onChange={(e) => setCommentAuthor(e.target.value)}
                          className={`px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-[#8C4A27] ${themeClasses.input}`}
                        />
                        <input
                          type="text"
                          required
                          placeholder="Escribe tu comentario o recuerdo..."
                          value={commentMessage}
                          onChange={(e) => setCommentMessage(e.target.value)}
                          className={`sm:col-span-2 px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-[#8C4A27] ${themeClasses.input}`}
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="submit"
                          disabled={commentSubmitting}
                          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${themeClasses.accentBg}`}
                        >
                          <Send className="w-3.5 h-3.5" />
                          {commentSubmitting ? "Publicando..." : "Publicar comentario"}
                        </button>
                        <button
                          type="button"
                          onClick={handleReplyWhatsApp}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium bg-[#1F7A4D] text-white hover:bg-[#19633E] transition"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Responder por WhatsApp
                        </button>
                      </div>
                      {commentFeedback && (
                        <p className={`text-xs font-medium ${themeClasses.accent}`}>
                          {commentFeedback}
                        </p>
                      )}
                    </form>
                  )}

                  {!engageDbReady && (
                    <button
                      type="button"
                      onClick={handleReplyWhatsApp}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-[#1F7A4D] text-white hover:bg-[#19633E] transition"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Responder al autor por WhatsApp
                    </button>
                  )}

                  {/* Lista de comentarios publicados */}
                  {comments.length > 0 && (
                    <div className="pt-3 border-t border-current/10 space-y-3">
                      <p className={`text-xs font-semibold flex items-center gap-1.5 ${themeClasses.muted}`}>
                        <MessageSquare className="w-3.5 h-3.5" />
                        Comentarios de lectores ({comments.length})
                      </p>
                      <div className="space-y-2.5">
                        {comments.map((c) => (
                          <div
                            key={c.id}
                            className={`rounded-xl border p-3.5 text-sm ${themeClasses.input}`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="font-semibold text-xs">{c.author_name}</span>
                              <span className={`text-[11px] ${themeClasses.muted}`}>
                                {formatCommentDate(c.created_at)}
                              </span>
                            </div>
                            <p className="text-sm leading-relaxed">{c.message}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </section>

                {/* 2. Tarjeta visual para compartir por WhatsApp */}
                <section className={`rounded-2xl border p-5 sm:p-6 mb-6 ${themeClasses.card}`}>
                  {currentChapter.quote && (
                    <blockquote className="font-serif italic text-lg sm:text-xl leading-relaxed mb-4">
                      «{currentChapter.quote}»
                    </blockquote>
                  )}
                  <p className={`text-xs mb-4 ${themeClasses.muted}`}>
                    Si esta entrega te gustó, compártela con alguien que disfrute las historias bien contadas.
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      onClick={handleShareWhatsApp}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#25D366] text-[#0E2A19] hover:bg-[#20BD5A] transition"
                    >
                      <Share2 className="w-4 h-4" />
                      Compartir por WhatsApp
                    </button>
                    <button
                      onClick={handleCopyLink}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition ${themeClasses.pill}`}
                    >
                      {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                      {copied ? "Enlace copiado" : "Copiar enlace"}
                    </button>
                  </div>
                </section>

                {/* 3. Adelanto de la siguiente entrega */}
                {currentChapter.next_teaser && (
                  <section className={`rounded-2xl border p-5 mb-6 ${themeClasses.card}`}>
                    <p className={`text-xs uppercase tracking-wider font-semibold mb-1.5 ${themeClasses.accent}`}>
                      En la próxima entrega
                    </p>
                    <p className="text-sm leading-relaxed">{currentChapter.next_teaser}</p>
                  </section>
                )}

                {/* 4. Tarjeta de suscripción / recordatorio de martes */}
                <section className={`rounded-2xl border p-5 sm:p-6 mb-6 ${themeClasses.card}`}>
                  <div className="flex items-center gap-2 text-xs uppercase tracking-wider font-semibold mb-1.5">
                    <Bell className={`w-4 h-4 ${themeClasses.accent}`} />
                    <span className={themeClasses.accent}>Recibe cada martes a las 8:00 a.m.</span>
                  </div>
                  <p className={`text-sm mb-4 leading-relaxed ${themeClasses.muted}`}>
                    Deja tu correo o tu WhatsApp para que te avisemos en cuanto salga el próximo capítulo de <em>Baudilio</em>.
                  </p>

                  <form onSubmit={handleSubscribe} className="space-y-3">
                    <div className="inline-flex rounded-xl p-1 border border-current/10 gap-1">
                      <button
                        type="button"
                        onClick={() => setSubType("email")}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                          subType === "email" ? themeClasses.accentBg : themeClasses.muted
                        }`}
                      >
                        <Mail className="w-3.5 h-3.5" />
                        Correo
                      </button>
                      <button
                        type="button"
                        onClick={() => setSubType("whatsapp")}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                          subType === "whatsapp" ? themeClasses.accentBg : themeClasses.muted
                        }`}
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WhatsApp
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        placeholder="Tu nombre (opcional)"
                        value={subName}
                        onChange={(e) => setSubName(e.target.value)}
                        className={`px-3.5 py-2.5 rounded-xl border text-sm ${themeClasses.input}`}
                      />
                      <input
                        type={subType === "email" ? "email" : "tel"}
                        required
                        placeholder={
                          subType === "email"
                            ? "tu-correo@ejemplo.com"
                            : "Ej. +502 5555-1234"
                        }
                        value={subContact}
                        onChange={(e) => setSubContact(e.target.value)}
                        className={`sm:col-span-2 px-3.5 py-2.5 rounded-xl border text-sm ${themeClasses.input}`}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="submit"
                        disabled={subSubmitting}
                        className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${themeClasses.accentBg}`}
                      >
                        {subSubmitting ? "Registrando..." : "Avisarme cada martes"}
                      </button>
                      {settings.whatsapp_group_url && (
                        <a
                          href={settings.whatsapp_group_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-[#25D366] text-[#0E2A19] hover:bg-[#20BD5A] transition"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Unirme al grupo de avisos
                        </a>
                      )}
                    </div>

                    {subFeedback && (
                      <p
                        className={`text-xs font-medium ${
                          subFeedback.ok ? "text-emerald-700" : "text-red-700"
                        }`}
                      >
                        {subFeedback.text}
                      </p>
                    )}
                  </form>
                </section>
              </>
            ) : (
              <section className={`rounded-2xl border p-8 text-center my-8 ${themeClasses.card}`}>
                <div className="w-12 h-12 rounded-full bg-[#8C4A27]/15 text-[#8C4A27] mx-auto flex items-center justify-center mb-4">
                  <Lock className="w-5 h-5" />
                </div>
                <h2 className="font-serif text-2xl font-bold mb-2">Próximamente</h2>
                <p className={`text-sm max-w-md mx-auto mb-4 leading-relaxed ${themeClasses.muted}`}>
                  Esta entrega se abrirá el <strong>{currentChapter.publish_date || "próximo martes a las 8:00 a.m."}</strong>.
                  Guarda este enlace o vuelve cada martes a la hora del café.
                </p>
                {publishedChapters.length > 0 && (
                  <button
                    onClick={() =>
                      navigateToEntrega(
                        publishedChapters[publishedChapters.length - 1].entrega_num
                      )
                    }
                    className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition ${themeClasses.accentBg}`}
                  >
                    Ir a la última entrega publicada
                  </button>
                )}
              </section>
            )}

            {/* Navegación entre entregas */}
            <nav className={`flex items-center justify-between gap-3 pt-6 pb-8 border-t ${themeClasses.divider}`}>
              {prevChapter ? (
                <button
                  onClick={() => navigateToEntrega(prevChapter.entrega_num)}
                  className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-left text-xs sm:text-sm transition ${themeClasses.pill}`}
                >
                  <ChevronLeft className="w-4 h-4 shrink-0" />
                  <span className="truncate max-w-[140px] sm:max-w-[210px]">
                    Entrega {prevChapter.entrega_num}
                  </span>
                </button>
              ) : (
                <div />
              )}

              <button
                onClick={() => setIndexOpen(true)}
                className={`text-xs font-medium underline underline-offset-4 ${themeClasses.muted}`}
              >
                Ver índice ({publishedChapters.length}/{chapters.length})
              </button>

              {nextChapter ? (
                <button
                  onClick={() => navigateToEntrega(nextChapter.entrega_num)}
                  className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-right text-xs sm:text-sm transition ${themeClasses.pill}`}
                >
                  <span className="truncate max-w-[140px] sm:max-w-[210px]">
                    Entrega {nextChapter.entrega_num}
                    {nextChapter.status !== "publicada" ? " (Pronto)" : ""}
                  </span>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </button>
              ) : (
                <div />
              )}
            </nav>

            {/* Tarjeta de Editorial Arjé / Edición completa */}
            {settings.store_enabled && settings.store_url && (
              <section className={`rounded-2xl border p-5 sm:p-6 mb-10 ${themeClasses.card}`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className={`text-xs uppercase tracking-wider font-semibold mb-1 ${themeClasses.accent}`}>
                      Editorial Arjé · {settings.store_price}
                    </p>
                    <h3 className="font-serif text-lg font-bold mb-1">{settings.store_title}</h3>
                    <p className={`text-sm leading-relaxed ${themeClasses.muted}`}>
                      {settings.store_description}
                    </p>
                  </div>
                  <a
                    href={settings.store_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleBuyClick}
                    className={`shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition ${themeClasses.accentBg}`}
                  >
                    Ver edición / catálogo
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </section>
            )}
          </>
        )}
      </main>

      {/* Pie de página */}
      <footer className={`border-t py-8 px-4 text-center text-xs ${themeClasses.divider} ${themeClasses.muted}`}>
        <div className="max-w-3xl mx-auto space-y-2">
          <p className="font-serif text-sm">
            {settings.site_title} · © {new Date().getFullYear()} {settings.author_name}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/" className="hover:underline">
              Portada
            </Link>
            <button onClick={() => setIndexOpen(true)} className="hover:underline">
              Índice de entregas
            </button>
            <button onClick={() => setSeriesOpen(true)} className="hover:underline">
              La Serie (9 libros)
            </button>
            <Link href="/admin" className="opacity-60 hover:opacity-100 hover:underline">
              Acceso editorial
            </Link>
          </div>
        </div>
      </footer>

      {/* Cajón lateral: Índice de Entregas */}
      {indexOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setIndexOpen(false)}
          />
          <div className={`relative z-10 w-full max-w-md h-full overflow-y-auto p-6 shadow-2xl ${themeClasses.page}`}>
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-current/10">
              <div>
                <h2 className="font-serif text-xl font-bold">Índice de entregas</h2>
                <p className={`text-xs ${themeClasses.muted}`}>
                  Libro 1: Baudilio · {publishedChapters.length} publicadas de {chapters.length}
                </p>
              </div>
              <button
                onClick={() => setIndexOpen(false)}
                className={`p-2 rounded-lg ${themeClasses.pill}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {chapters.map((ch) => {
                const isSelected = ch.entrega_num === currentChapter?.entrega_num;
                const isPublished = ch.status === "publicada";
                return (
                  <button
                    key={ch.entrega_num}
                    onClick={() => navigateToEntrega(ch.entrega_num)}
                    className={`w-full text-left p-3.5 rounded-xl border transition ${
                      isSelected
                        ? "border-[#8C4A27] ring-1 ring-[#8C4A27] " + themeClasses.card
                        : "border-transparent hover:border-current/15 " + themeClasses.card
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className={`text-xs font-semibold ${themeClasses.accent}`}>
                        Entrega {ch.entrega_num} · {ch.chapter_label}
                      </span>
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                          isPublished
                            ? "bg-emerald-700/15 text-emerald-700"
                            : themeClasses.pill
                        }`}
                      >
                        {isPublished ? "Disponible" : "Próximamente"}
                      </span>
                    </div>
                    <p className="font-serif font-semibold text-sm leading-snug">{ch.title}</p>
                    <p className={`text-xs mt-1 ${themeClasses.muted}`}>
                      {ch.publish_date} · {ch.reading_minutes} min
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modal: La Serie de 9 libros */}
      {seriesOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setSeriesOpen(false)}
          />
          <div className={`relative z-10 w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border p-6 shadow-2xl ${themeClasses.page} ${themeClasses.divider}`}>
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-current/10">
              <div>
                <h2 className="font-serif text-2xl font-bold">La Serie · 9 novelas</h2>
                <p className={`text-xs mt-0.5 ${themeClasses.muted}`}>
                  Las batallas de Baudilio Barrera entre los 45 y los 55 años en Asunción Mita
                </p>
              </div>
              <button
                onClick={() => setSeriesOpen(false)}
                className={`p-2 rounded-lg ${themeClasses.pill}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {SERIES_ROADMAP.map((book) => (
                <div
                  key={book.num}
                  className={`p-4 rounded-xl border ${themeClasses.card}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <h3 className="font-serif font-bold text-base">
                      Libro {book.num}. {book.title}
                    </h3>
                    <span
                      className={`text-[11px] px-2.5 py-0.5 rounded-full font-medium ${
                        book.num === 1
                          ? "bg-[#8C4A27] text-white"
                          : themeClasses.pill
                      }`}
                    >
                      {book.status}
                    </span>
                  </div>
                  <p className={`text-xs mb-1.5 ${themeClasses.accent}`}>
                    {book.period} · {book.setting}
                  </p>
                  <p className={`text-sm leading-relaxed ${themeClasses.muted}`}>
                    {book.summary}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
