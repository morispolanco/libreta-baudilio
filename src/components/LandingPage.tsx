"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bell,
  BookOpen,
  Calendar,
  Check,
  Clock,
  ExternalLink,
  Library,
  Lock,
  Mail,
  MessageCircle,
  Moon,
  Share2,
  Sparkles,
  Sun,
} from "lucide-react";
import { Chapter, SiteSettings } from "@/types";
import { SERIES_ROADMAP } from "@/data/series-roadmap";
import GoogleAnalytics from "@/components/GoogleAnalytics";

type ThemeMode = "papel" | "sepia" | "noche";

interface LandingPageProps {
  chapters: Chapter[];
  settings: SiteSettings;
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

export default function LandingPage({ chapters, settings }: LandingPageProps) {
  const router = useRouter();
  const [theme, setTheme] = useState<ThemeMode>("papel");

  // Suscripción semanal
  const [subType, setSubType] = useState<"email" | "whatsapp">("whatsapp");
  const [subName, setSubName] = useState("");
  const [subContact, setSubContact] = useState("");
  const [subSubmitting, setSubSubmitting] = useState(false);
  const [subFeedback, setSubFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Acceso discreto a /admin: 5 toques rápidos en el título
  const tapCountRef = useRef<number>(0);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Analítica de la Landing Page (entrega_num: 0)
  const sessionIdRef = useRef<string>("");
  const activeSecondsRef = useRef<number>(0);
  const maxScrollRef = useRef<number>(0);
  const clickedShareRef = useRef<boolean>(false);
  const clickedBuyRef = useRef<boolean>(false);
  const utmRef = useRef({ source: "", medium: "", campaign: "", referrer: "" });

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("baudilio_theme") as ThemeMode | null;
      if (savedTheme === "papel" || savedTheme === "sepia" || savedTheme === "noche") {
        setTheme(savedTheme);
      }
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
    } catch {
      // ignore
    }
  }, []);

  const sendTrack = useCallback((useBeacon = false) => {
    try {
      if (localStorage.getItem("baudilio_ignore_tracking") === "true") return;
      if (!sessionIdRef.current) return;

      const payload = {
        session_id: sessionIdRef.current,
        visitor_id: getOrCreateVisitorId(),
        entrega_num: 0,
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
        clicked_reply: false,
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
  }, []);

  // Registrar visita, tiempo activo y scroll en portada
  useEffect(() => {
    sessionIdRef.current = createSessionId();
    activeSecondsRef.current = 0;
    maxScrollRef.current = 0;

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
      if (pct > maxScrollRef.current) {
        maxScrollRef.current = pct;
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") sendTrack(true);
    };
    const onPageHide = () => sendTrack(true);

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
  }, [sendTrack]);

  const publishedChapters = useMemo(
    () => chapters.filter((c) => c.status === "publicada"),
    [chapters]
  );
  const firstPublished = publishedChapters[0] || chapters[0];
  const latestPublished = publishedChapters[publishedChapters.length - 1] || chapters[0];

  const handleShareWhatsApp = () => {
    clickedShareRef.current = true;
    sendTrack(false);
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const shareUrl = `${origin}?utm_source=whatsapp&utm_medium=lector_compartido&utm_campaign=portada`;
    const text = `Te comparto *${settings.site_title}*, la novela por entregas semanales de ${settings.author_name}.\n\n«Hay preguntas que llegan a la hora exacta en que a uno ya se le acabaron las ganas de mentir.»\n\nDescubre la historia y empieza a leer gratis aquí:\n${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  const handleBuyClick = () => {
    clickedBuyRef.current = true;
    sendTrack(false);
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subContact.trim()) return;
    setSubSubmitting(true);
    setSubFeedback(null);
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contact: subContact.trim(),
          contact_type: subType,
          name: subName.trim(),
          source_entrega: 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubFeedback({ ok: false, text: data.error || "No se pudo completar tu registro." });
      } else {
        setSubFeedback({
          ok: true,
          text: data.message || "¡Listo! Te avisaremos cada martes a las 8:00 a.m.",
        });
        setSubContact("");
        setSubName("");
      }
    } catch {
      setSubFeedback({ ok: false, text: "Error de conexión. Intenta de nuevo." });
    } finally {
      setSubSubmitting(false);
    }
  };

  const themeClasses = {
    papel: {
      page: "bg-[#FAF7F2] text-[#1F1D1A]",
      header: "bg-[#FAF7F2]/95 border-[#E6DDD0]",
      card: "bg-[#F3EDE3] border-[#E2D6C5]",
      surface: "bg-white/85 border-[#E6DDD0]",
      input: "bg-white border-[#D9CCB8] text-[#1F1D1A]",
      muted: "text-[#6B5F52]",
      accent: "text-[#8C4A27]",
      accentBg: "bg-[#8C4A27] text-[#FAF7F2] hover:bg-[#733B1E]",
      banner: "bg-[#EFE6D8] text-[#5B4431] border-[#E2D6C5]",
      divider: "border-[#E6DDD0]",
      pill: "bg-[#E9DFCF] text-[#4C3E32]",
      frame: "bg-[#F4EBDD] border-[#DCCBB5]",
    },
    sepia: {
      page: "bg-[#F1E6D2] text-[#2B2118]",
      header: "bg-[#F1E6D2]/95 border-[#DFCFAF]",
      card: "bg-[#E8D9BE] border-[#D6C3A1]",
      surface: "bg-[#F7EEDB] border-[#D6C3A1]",
      input: "bg-[#FAF3E6] border-[#CDB68E] text-[#2B2118]",
      muted: "text-[#6D5A47]",
      accent: "text-[#84411F]",
      accentBg: "bg-[#84411F] text-[#FAF3E6] hover:bg-[#6A3317]",
      banner: "bg-[#E5D4B7] text-[#513B26] border-[#D6C3A1]",
      divider: "border-[#DFCFAF]",
      pill: "bg-[#DECAA9] text-[#3F2E1E]",
      frame: "bg-[#E5D4B7] border-[#CCB48C]",
    },
    noche: {
      page: "bg-[#141311] text-[#E5DFD3]",
      header: "bg-[#141311]/95 border-[#2A2621]",
      card: "bg-[#1E1C19] border-[#302B25]",
      surface: "bg-[#191714] border-[#2E2923]",
      input: "bg-[#141311] border-[#3B352D] text-[#E5DFD3]",
      muted: "text-[#A79E90]",
      accent: "text-[#D98B5F]",
      accentBg: "bg-[#C27144] text-[#141311] hover:bg-[#D98B5F]",
      banner: "bg-[#1D1A16] text-[#D7C6B0] border-[#2E2923]",
      divider: "border-[#2A2621]",
      pill: "bg-[#28241F] text-[#CFC6B8]",
      frame: "bg-[#221F1B] border-[#38322A]",
    },
  }[theme];

  const scenes = [
    {
      era: "1975 · Asunción Mita",
      title: "La salida al amanecer",
      image: "/images/escena-salida.jpg",
      alt: "Doña Vicenta despidiendo el bus en la carretera de Asunción Mita al amanecer de 1975",
      caption:
        "Un niño de trece años, un morral remendado con hilo doble, una estampa de la Virgen cosida en la pretina y una madre quieta en la parada con la mano en visera.",
      quote: "«Pórtese bien. Y regrese cuando pueda.»",
    },
    {
      era: "1996 · Ciudad de Guatemala",
      title: "La esquina de la carreta",
      image: "/images/escena-carreta.jpg",
      alt: "La carreta de shucos en una esquina capitalina al anochecer con un taxi estacionado",
      caption:
        "Después del trueno de la ferretería y tres años en la oscuridad, volver a empezar desde una carreta de shucos bajo un foco tibio —donde llega la mujer que no compra discursos.",
      quote: "«El chocolate se da después de la cuenta.»",
    },
    {
      era: "2007–2027 · Papel y promesa",
      title: "La libreta que no miente",
      image: "/images/escena-libreta.jpg",
      alt: "La libreta de cuentas abierta junto a la estampa doblada de la Virgen de la Asunción, una llave de hotel y un lápiz",
      caption:
        "El regreso al pedregal de oriente, los hoteles levantados sobre piedras del volcán Suchitán y la cuenta honesta de toda una vida cuando un nieto de doce años pregunta de frente.",
      quote: "«El papel rinde. La palabra rinde más.»",
    },
  ];

  return (
    <div className={`min-h-screen transition-colors duration-200 ${themeClasses.page}`}>
      <GoogleAnalytics gaId={settings.ga4_id} />

      {/* Barra superior editorial */}
      <header className={`sticky top-0 z-40 border-b backdrop-blur ${themeClasses.header}`}>
        <div className="max-w-5xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleLogoTap}
            className="font-serif font-semibold text-base sm:text-lg tracking-tight text-left select-none truncate"
            title={settings.site_title}
          >
            {settings.site_title}
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            <a href="#historia" className={`hover:opacity-75 transition ${themeClasses.muted}`}>
              La historia
            </a>
            <a href="#entregas" className={`hover:opacity-75 transition ${themeClasses.muted}`}>
              Entregas
            </a>
            <a href="#serie" className={`hover:opacity-75 transition ${themeClasses.muted}`}>
              La Serie (9 libros)
            </a>
            <a href="#suscripcion" className={`hover:opacity-75 transition ${themeClasses.muted}`}>
              Avisos de martes
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div className={`inline-flex items-center rounded-lg p-0.5 ${themeClasses.pill}`}>
              <button
                onClick={() => changeTheme("papel")}
                aria-label="Tema Papel"
                title="Papel"
                className={`p-1.5 rounded text-xs transition ${
                  theme === "papel" ? "bg-white text-[#8C4A27] shadow-sm" : "opacity-65"
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => changeTheme("sepia")}
                aria-label="Tema Sepia"
                title="Sepia"
                className={`px-2 py-1 rounded text-[11px] font-serif font-bold transition ${
                  theme === "sepia" ? "bg-[#F1E6D2] text-[#84411F] shadow-sm" : "opacity-65"
                }`}
              >
                S
              </button>
              <button
                onClick={() => changeTheme("noche")}
                aria-label="Tema Noche"
                title="Noche"
                className={`p-1.5 rounded text-xs transition ${
                  theme === "noche" ? "bg-[#141311] text-[#D98B5F] shadow-sm" : "opacity-65"
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
              </button>
            </div>

            <Link
              href={`/entrega/${firstPublished?.entrega_num || 1}`}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${themeClasses.accentBg}`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Leer Entrega {firstPublished?.entrega_num || 1}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Banner de horario semanal */}
      <div className={`border-b text-xs sm:text-sm py-2 px-4 text-center ${themeClasses.banner}`}>
        <span className="inline-flex items-center justify-center gap-1.5 flex-wrap font-medium">
          <Calendar className="w-3.5 h-3.5 shrink-0" />
          <span>{settings.schedule_banner}</span>
        </span>
      </div>

      {/* Banner promocional opcional */}
      {settings.promo_enabled && settings.promo_text && (
        <div className="bg-[#8C4A27] text-[#FAF7F2] text-xs sm:text-sm py-2 px-4 text-center">
          <span className="inline-flex items-center justify-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>{settings.promo_text}</span>
          </span>
        </div>
      )}

      {/* HERO ILUSTRADO */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-12">
        <div className="max-w-3xl mx-auto text-center">
          <p className={`text-xs uppercase tracking-[0.22em] font-semibold mb-4 ${themeClasses.accent}`}>
            Novela por entregas semanales · {settings.author_name}
          </p>

          <h1 className="font-serif text-3xl sm:text-5xl font-bold leading-[1.15] tracking-tight">
            «Hay preguntas que llegan a la hora exacta en que a uno ya se le acabaron las ganas de mentir.»
          </h1>

          <p className={`mt-5 text-base sm:text-lg leading-relaxed ${themeClasses.muted}`}>
            <strong><em>Baudilio</em></strong> es la primera novela de <em>{settings.site_title}</em>: la historia de un muchacho que salió de Asunción Mita a los trece años con un morral remendado y volvió dueño de medio pueblo —contada sin adornos, capítulo a capítulo, cada martes a las ocho de la mañana.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={`/entrega/${firstPublished?.entrega_num || 1}`}
              className={`inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm sm:text-base font-semibold shadow-sm transition ${themeClasses.accentBg}`}
            >
              <BookOpen className="w-4 h-4" />
              <span>
                Comenzar a leer (Entrega {firstPublished?.entrega_num || 1} · {firstPublished?.reading_minutes || 4} min)
              </span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            {latestPublished && latestPublished.entrega_num > (firstPublished?.entrega_num || 1) && (
              <Link
                href={`/entrega/${latestPublished.entrega_num}`}
                className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold border transition hover:opacity-85 ${themeClasses.card}`}
              >
                <span>Ir a la última (Entrega {latestPublished.entrega_num})</span>
              </Link>
            )}

            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#25D366] hover:bg-[#1FB858] text-[#0B2915] font-semibold text-sm transition"
            >
              <Share2 className="w-4 h-4" />
              <span>Compartir por WhatsApp</span>
            </button>
          </div>
        </div>

        {/* Ilustración Principal (Acuarela Hero) */}
        <figure className={`mt-10 rounded-2xl border p-2.5 sm:p-3.5 shadow-md ${themeClasses.frame}`}>
          <div className="overflow-hidden rounded-xl bg-[#F8F1E5]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/hero-corredor.jpg"
              alt="El corredor de Asunción Mita al atardecer con hamaca, libreta, café y el volcán Suchitán al fondo"
              className="w-full h-auto block object-cover aspect-[16/9]"
            />
          </div>
          <figcaption className={`mt-2.5 px-2 flex flex-wrap items-center justify-between gap-2 text-xs ${themeClasses.muted}`}>
            <span className="font-serif italic">
              El corredor de Asunción Mita al caer la tarde · Volcán Suchitán al fondo.
            </span>
            <span>Lectura gratuita · 14 entregas · Libro 1 de 9</span>
          </figcaption>
        </figure>
      </section>

      {/* TRÍPTICO DE ESCENAS ILUSTRADAS */}
      <section id="historia" className={`border-t py-14 sm:py-16 ${themeClasses.divider}`}>
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-10">
            <p className={`text-xs uppercase tracking-[0.2em] font-semibold mb-2 ${themeClasses.accent}`}>
              El viaje de Baudilio Barrera
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold leading-tight">
              Una vida contada en tres estaciones: el camino, la caída y el regreso
            </h2>
            <p className={`mt-3 text-sm sm:text-base leading-relaxed ${themeClasses.muted}`}>
              Más que una fábula sobre el éxito, <em>Baudilio</em> desmonta el mito del hombre que se hizo solo: aquí la verdadera riqueza se mide en mesas que se estiran, palabras que pesan más que un sello y cuentas que se dan a tiempo.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {scenes.map((scene) => (
              <article
                key={scene.title}
                className={`rounded-2xl border overflow-hidden flex flex-col transition hover:shadow-md ${themeClasses.card}`}
              >
                <div className="p-2 pb-0">
                  <div className="overflow-hidden rounded-xl bg-[#F8F1E5] border border-black/5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={scene.image}
                      alt={scene.alt}
                      loading="lazy"
                      className="w-full h-auto block object-cover aspect-[4/3]"
                    />
                  </div>
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <p className={`text-[11px] uppercase tracking-[0.18em] font-semibold ${themeClasses.accent}`}>
                    {scene.era}
                  </p>
                  <h3 className="font-serif text-xl font-bold mt-1">{scene.title}</h3>
                  <p className={`mt-2.5 text-sm leading-relaxed flex-1 ${themeClasses.muted}`}>
                    {scene.caption}
                  </p>
                  <p className="mt-4 pt-3 border-t border-black/10 font-serif italic text-xs sm:text-sm">
                    {scene.quote}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* FRAGMENTO DEL PRÓLOGO */}
      <section className={`border-t py-14 ${themeClasses.divider}`}>
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <div className={`rounded-2xl border p-6 sm:p-10 shadow-sm ${themeClasses.surface}`}>
            <p className={`text-xs uppercase tracking-[0.2em] font-semibold ${themeClasses.accent}`}>
              Prólogo · Asunción Mita, 2027
            </p>
            <div className="mt-4 font-serif text-lg sm:text-xl leading-relaxed space-y-4">
              <p>
                La tarde caía despacio sobre el pueblo, con ese calor de oriente que no se va ni de noche, y yo estaba en el corredor, en la hamaca vieja, fingiendo que descansaba.
              </p>
              <p>
                Diego llegó de la escuela con el morral arrastrando y se sentó en el pretil, frente a mí. Tiene doce años y la costumbre de preguntar de frente:
              </p>
              <p className="pl-4 border-l-2 border-[#8C4A27] italic">
                —Abuelo, ¿cómo hiciste todo esto? … ¿Y tu mamá, abuelo? ¿Ella qué te dijo cuando te fuiste?
              </p>
              <p>
                Ahí se me acabaron los refranes. Cuando el pueblo se apagó del todo, me vine a sentar aquí, al corredor, e hice lo que no hago nunca: contar en orden, como se cuentan los billetes, uno por uno, mojándose el dedo.
              </p>
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/entrega/1"
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition ${themeClasses.accentBg}`}
              >
                <span>Seguir leyendo la Entrega 1</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <span className={`text-xs inline-flex items-center gap-1 ${themeClasses.muted}`}>
                <Clock className="w-3.5 h-3.5" /> Lectura de 4 minutos · Gratis y sin registro
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ÍNDICE VIVO DE LAS 14 ENTREGAS */}
      <section id="entregas" className={`border-t py-14 sm:py-16 ${themeClasses.divider}`}>
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className={`text-xs uppercase tracking-[0.2em] font-semibold mb-1.5 ${themeClasses.accent}`}>
                Calendario de publicación · Libro 1
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold">
                Entregas de <em>Baudilio</em>
              </h2>
            </div>
            <span className={`text-xs px-3 py-1.5 rounded-full font-medium ${themeClasses.pill}`}>
              {publishedChapters.length} de {chapters.length} publicadas · Cada martes a las 8:00 a.m.
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {chapters.map((ch) => {
              const isPublished = ch.status === "publicada";
              return (
                <Link
                  key={ch.entrega_num}
                  href={`/entrega/${ch.entrega_num}`}
                  className={`group rounded-xl border p-4 sm:p-5 transition flex flex-col justify-between ${
                    isPublished
                      ? `${themeClasses.surface} hover:border-[#8C4A27] shadow-sm`
                      : `${themeClasses.card} opacity-80 hover:opacity-100`
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className={`font-semibold uppercase tracking-wider ${themeClasses.accent}`}>
                        Entrega {ch.entrega_num} · {ch.chapter_label}
                      </span>
                      {isPublished ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#25D366]/15 text-[#1A7F37] font-semibold text-[11px]">
                          Disponible
                        </span>
                      ) : (
                        <span className={`inline-flex items-center gap-1 text-[11px] ${themeClasses.muted}`}>
                          <Lock className="w-3 h-3" /> {ch.publish_date}
                        </span>
                      )}
                    </div>

                    <h3 className="font-serif text-lg font-bold mt-1.5 group-hover:text-[#8C4A27] transition">
                      {ch.title}
                    </h3>
                    <p className={`mt-1.5 text-xs sm:text-sm leading-relaxed line-clamp-2 ${themeClasses.muted}`}>
                      {ch.subtitle}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-black/5 flex items-center justify-between text-xs">
                    <span className={`inline-flex items-center gap-1 ${themeClasses.muted}`}>
                      <Clock className="w-3.5 h-3.5" /> {ch.reading_minutes} min · {ch.publish_date}
                    </span>
                    <span className={`inline-flex items-center gap-1 font-semibold ${themeClasses.accent}`}>
                      {isPublished ? "Leer ahora" : "Ver fecha"}
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* MAPA DE LA SERIE (9 LIBROS) */}
      <section id="serie" className={`border-t py-14 sm:py-16 ${themeClasses.divider}`}>
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-8">
            <p className={`text-xs uppercase tracking-[0.2em] font-semibold mb-1.5 flex items-center gap-1.5 ${themeClasses.accent}`}>
              <Library className="w-3.5 h-3.5" /> Proyecto editorial completo
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold">
              La Serie: 9 novelas de <em>La libreta de Baudilio</em>
            </h2>
            <p className={`mt-2.5 text-sm sm:text-base leading-relaxed ${themeClasses.muted}`}>
              Tras la novela fundacional, los libros 2 al 9 acompañan a Baudilio constructor entre los 45 y los 55 años (2007–2017): pleitos de linderos, hoteles, trámites imposibles y batallas cotidianas donde siempre gana el que cambia la conversación.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {SERIES_ROADMAP.map((book) => (
              <div
                key={book.num}
                className={`rounded-xl border p-4 sm:p-5 flex flex-col justify-between ${
                  book.num === 1 ? themeClasses.surface : themeClasses.card
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className={`font-semibold uppercase tracking-wider ${themeClasses.accent}`}>
                      Libro {book.num} · {book.period}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        book.status === "En publicación"
                          ? "bg-[#8C4A27] text-[#FAF7F2]"
                          : themeClasses.pill
                      }`}
                    >
                      {book.status}
                    </span>
                  </div>
                  <h3 className="font-serif font-bold text-base sm:text-lg mt-1.5">
                    {book.title}
                  </h3>
                  <p className={`text-xs mt-0.5 ${themeClasses.muted}`}>{book.setting}</p>
                  <p className={`text-xs sm:text-sm mt-2.5 leading-relaxed ${themeClasses.muted}`}>
                    {book.summary}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SUSCRIPCIÓN + EDITORIAL ARJÉ */}
      <section id="suscripcion" className={`border-t py-14 sm:py-16 ${themeClasses.divider}`}>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className={`rounded-2xl border p-6 sm:p-7 ${themeClasses.card}`}>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest mb-1">
              <Bell className={`w-4 h-4 ${themeClasses.accent}`} />
              <span className={themeClasses.accent}>Recordatorio semanal gratuito</span>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold">
              Recibe cada entrega los martes a las 8:00 a.m.
            </h2>
            <p className={`mt-2 text-sm leading-relaxed ${themeClasses.muted}`}>
              Deja tu número de WhatsApp o tu correo para recibir el enlace directo de cada capítulo nuevo a la hora del café. Sin spam ni algoritmos.
            </p>

            <form onSubmit={handleSubscribe} className="mt-5 space-y-3">
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setSubType("whatsapp")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium border transition ${
                    subType === "whatsapp" ? themeClasses.accentBg : themeClasses.input
                  }`}
                >
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => setSubType("email")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium border transition ${
                    subType === "email" ? themeClasses.accentBg : themeClasses.input
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" /> Correo
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  placeholder="Tu nombre (opcional)"
                  className={`px-3 py-2.5 rounded-lg border text-sm ${themeClasses.input}`}
                />
                <input
                  type={subType === "email" ? "email" : "tel"}
                  required
                  value={subContact}
                  onChange={(e) => setSubContact(e.target.value)}
                  placeholder={subType === "email" ? "tu@correo.com" : "+502 5555 5555"}
                  className={`px-3 py-2.5 rounded-lg border text-sm ${themeClasses.input}`}
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={subSubmitting}
                  className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-semibold transition disabled:opacity-50 ${themeClasses.accentBg}`}
                >
                  <Check className="w-4 h-4" />
                  <span>{subSubmitting ? "Registrando..." : "Avisarme cada martes"}</span>
                </button>

                {settings.whatsapp_group_url && (
                  <a
                    href={settings.whatsapp_group_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#25D366] hover:bg-[#1FB858] text-[#0B2915] font-semibold text-xs sm:text-sm transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Unirme al grupo de avisos</span>
                  </a>
                )}
              </div>

              {subFeedback && (
                <p
                  className={`text-xs font-medium ${
                    subFeedback.ok ? "text-emerald-700" : "text-red-600"
                  }`}
                >
                  {subFeedback.text}
                </p>
              )}
            </form>
          </div>

          <div className={`rounded-2xl border p-6 sm:p-7 flex flex-col justify-between ${themeClasses.surface}`}>
            <div>
              <p className={`text-xs uppercase tracking-[0.2em] font-semibold ${themeClasses.accent}`}>
                {settings.author_name} · Editorial Arjé
              </p>
              <h2 className="font-serif text-xl sm:text-2xl font-bold mt-1">
                {settings.store_enabled ? settings.store_title : "Nota del autor"}
              </h2>
              <p className={`mt-2.5 text-sm leading-relaxed ${themeClasses.muted}`}>
                {settings.store_enabled
                  ? settings.store_description
                  : "En tiempos de prisa y lecturas rotas, esta es una invitación a recuperar una costumbre antigua: sentarse una vez por semana en el corredor a escuchar una historia bien contada, capítulo a capítulo."}
              </p>
              <p className={`mt-3 text-xs italic ${themeClasses.muted}`}>
                Esta novela nació de la vida de un hombre real de oriente, pero es una obra de ficción literaria: busca la verdad del personaje, no la fidelidad del expediente.
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {settings.store_enabled && settings.store_url && (
                <a
                  href={settings.store_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleBuyClick}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition ${themeClasses.accentBg}`}
                >
                  <span>
                    Ver catálogo{settings.store_price ? ` · ${settings.store_price}` : ""}
                  </span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
              <Link
                href={`/entrega/${firstPublished?.entrega_num || 1}`}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold border transition hover:opacity-80 ${themeClasses.card}`}
              >
                <span>Ir al lector</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Pie de página editorial */}
      <footer className={`border-t py-8 px-4 text-center text-xs ${themeClasses.divider} ${themeClasses.muted}`}>
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>
            © {new Date().getFullYear()} {settings.author_name} · {settings.site_title} · Editorial Arjé
          </p>
          <div className="flex items-center gap-4">
            <Link href="/entrega/1" className="hover:underline">
              Entrega 1
            </Link>
            <Link
              href="/admin"
              className="opacity-55 hover:opacity-100 underline underline-offset-4 transition"
            >
              Acceso editorial
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
