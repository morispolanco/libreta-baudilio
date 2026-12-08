"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Bell,
  BookOpen,
  Check,
  Clock,
  Copy,
  Database,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FlaskConical,
  Globe,
  Lock,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  Save,
  Settings,
  Share2,
  Smartphone,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Chapter, CommentRow, SiteSettings, SubscriberRow, VisitRow } from "@/types";

type AdminTab = "analitica" | "entregas" | "whatsapp" | "ajustes";
type ContentSubTab = "capitulos" | "comentarios" | "suscriptores";
type RangeKey = "today" | "7d" | "30d" | "all";

interface CountItem {
  label: string;
  count: number;
  pct: number;
}

interface AnalyticsData {
  dbConnected: boolean;
  hasDemoData: boolean;
  kpis: {
    totalVisits: number;
    uniqueVisitors: number;
    avgDurationSec: number;
    avgScrollPct: number;
    completedCount: number;
    completionRate: number;
    shareClicks: number;
    replyClicks: number;
    buyClicks: number;
    totalComments: number;
    totalReactions: number;
    totalSubscribers: number;
  };
  dailyTrend: { date: string; dayLabel: string; count: number; isTuesday: boolean }[];
  bySource: CountItem[];
  byCountry: CountItem[];
  byCity: CountItem[];
  byDevice: CountItem[];
  byOS: CountItem[];
  byChapter: {
    entrega_num: number;
    title: string;
    views: number;
    uniqueVisitors: number;
    avgDurationSec: number;
    avgScrollPct: number;
    completionRate: number;
  }[];
  recentVisits: VisitRow[];
}

const PIE_COLORS = ["#8C4A27", "#4A6B5D", "#2B547E", "#C48A47", "#7A6A58"];

function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds || 0));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, "0")}`;
}

function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString("es-GT", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function AdminDashboard() {
  const [authLoading, setAuthLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [dbConnected, setDbConnected] = useState(true);
  const [pin, setPin] = useState("");
  const [authError, setAuthError] = useState("");

  const [tab, setTab] = useState<AdminTab>("analitica");
  const [contentSubTab, setContentSubTab] = useState<ContentSubTab>("capitulos");
  const [range, setRange] = useState<RangeKey>("30d");
  const [entregaFilter, setEntregaFilter] = useState<string>("all");

  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [subscribers, setSubscribers] = useState<SubscriberRow[]>([]);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [newPin, setNewPin] = useState("");
  const [loadingData, setLoadingData] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [toast, setToast] = useState<string>("");

  const [ignoreMyDevice, setIgnoreMyDevice] = useState<boolean>(false);

  const [editingChapter, setEditingChapter] = useState<Chapter | null>(null);
  const [savingChapter, setSavingChapter] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  // Generador WhatsApp UTM
  const [waEntrega, setWaEntrega] = useState<number>(1);
  const [waGroup, setWaGroup] = useState<string>("primos");
  const [waCustomGroup, setWaCustomGroup] = useState<string>("");
  const [waStyle, setWaStyle] = useState<"primos" | "general">("primos");
  const [copiedField, setCopiedField] = useState<string>("");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3400);
  };

  useEffect(() => {
    try {
      setIgnoreMyDevice(localStorage.getItem("baudilio_ignore_tracking") === "true");
    } catch {
      // ignore
    }
  }, []);

  const toggleIgnoreDevice = () => {
    const next = !ignoreMyDevice;
    setIgnoreMyDevice(next);
    try {
      if (next) localStorage.setItem("baudilio_ignore_tracking", "true");
      else localStorage.removeItem("baudilio_ignore_tracking");
      showToast(
        next
          ? "Este navegador ya no sumará visitas en la analítica."
          : "Este navegador volverá a registrar visitas normalmente."
      );
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetch("/api/admin/auth")
      .then((r) => r.json())
      .then((d) => {
        setAuthenticated(Boolean(d.authenticated));
        setDbConnected(Boolean(d.dbConnected));
      })
      .catch(() => {})
      .finally(() => setAuthLoading(false));
  }, []);

  const loadAnalytics = useCallback(async () => {
    setLoadingData(true);
    try {
      const qs = new URLSearchParams({ range, entrega: entregaFilter });
      const res = await fetch(`/api/admin/analytics?${qs.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as AnalyticsData;
        setAnalytics(data);
        setDbConnected(data.dbConnected);
      }
    } finally {
      setLoadingData(false);
    }
  }, [range, entregaFilter]);

  const loadContentAndSettings = useCallback(async () => {
    const [chRes, setRes, commRes] = await Promise.all([
      fetch("/api/admin/chapters"),
      fetch("/api/admin/settings"),
      fetch("/api/admin/comments"),
    ]);
    if (chRes.ok) {
      const d = await chRes.json();
      setChapters(d.chapters || []);
      setDbConnected(Boolean(d.dbConnected));
    }
    if (setRes.ok) {
      const d = await setRes.json();
      setSettings(d.settings || null);
    }
    if (commRes.ok) {
      const d = await commRes.json();
      setComments(d.comments || []);
      setSubscribers(d.subscribers || []);
    }
  }, []);

  useEffect(() => {
    if (authenticated) {
      loadAnalytics();
      loadContentAndSettings();
    }
  }, [authenticated, loadAnalytics, loadContentAndSettings]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    const res = await fetch("/api/admin/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAuthError(data.error || "PIN incorrecto.");
      return;
    }
    setAuthenticated(true);
    setDbConnected(Boolean(data.dbConnected));
    setPin("");
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthenticated(false);
  };

  const handleLoadDemoData = async () => {
    setDemoLoading(true);
    try {
      const res = await fetch("/api/admin/analytics", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "No se pudieron cargar los datos de prueba.");
        return;
      }
      await loadAnalytics();
      showToast(`Se cargaron ${data.count} visitas de prueba para verificar las gráficas.`);
    } finally {
      setDemoLoading(false);
    }
  };

  const handleClearVisits = async (scope: "demo" | "all") => {
    const msg =
      scope === "demo"
        ? "¿Eliminar únicamente los datos de prueba (conservando tus visitas reales)?"
        : "¿Seguro que deseas borrar TODAS las visitas registradas?";
    if (!window.confirm(msg)) return;
    const res = await fetch(`/api/admin/analytics?scope=${scope}`, { method: "DELETE" });
    if (res.ok) {
      await loadAnalytics();
      showToast(
        scope === "demo"
          ? "Datos de prueba eliminados. Solo quedan tus visitas reales."
          : "Analítica reiniciada a cero."
      );
    }
  };

  const handleToggleStatus = async (ch: Chapter) => {
    const nextStatus = ch.status === "publicada" ? "proximamente" : "publicada";
    const res = await fetch("/api/admin/chapters", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entrega_num: ch.entrega_num, status: nextStatus }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "No se pudo cambiar el estado.");
      return;
    }
    setChapters((prev) =>
      prev.map((item) =>
        item.entrega_num === ch.entrega_num ? { ...item, status: nextStatus } : item
      )
    );
    showToast(
      nextStatus === "publicada"
        ? `Entrega ${ch.entrega_num} publicada para los lectores.`
        : `Entrega ${ch.entrega_num} pasada a Próximamente.`
    );
  };

  const handleSaveChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingChapter) return;
    setSavingChapter(true);
    try {
      const res = await fetch("/api/admin/chapters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingChapter),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Error al guardar la entrega.");
        return;
      }
      await loadContentAndSettings();
      setEditingChapter(null);
      showToast(`Entrega ${editingChapter.entrega_num} guardada correctamente.`);
    } finally {
      setSavingChapter(false);
    }
  };

  const handleCreateNewChapter = () => {
    const maxNum = chapters.reduce((m, c) => Math.max(m, c.entrega_num), 0);
    setEditingChapter({
      entrega_num: maxNum + 1,
      book_num: maxNum >= 14 ? 2 : 1,
      book_title: maxNum >= 14 ? "El potrero de las piedras" : "Baudilio",
      chapter_label: `Capítulo ${maxNum >= 14 ? maxNum - 13 : maxNum}`,
      title: "",
      subtitle: "",
      publish_date: "Próximo martes · 8:00 a.m.",
      status: "proximamente",
      epigraph: "",
      intro_note: "",
      body: "",
      quote: "",
      question: "",
      next_teaser: "",
      reading_minutes: 8,
      audio_url: "",
    });
  };

  const handleDeleteChapter = async (num: number) => {
    if (!window.confirm(`¿Eliminar permanentemente la Entrega ${num}?`)) return;
    const res = await fetch(`/api/admin/chapters?entrega_num=${num}`, { method: "DELETE" });
    if (res.ok) {
      await loadContentAndSettings();
      showToast(`Entrega ${num} eliminada.`);
    }
  };

  const handleToggleCommentStatus = async (c: CommentRow) => {
    const nextStatus = c.status === "aprobado" ? "oculto" : "aprobado";
    const res = await fetch("/api/admin/comments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: c.id, status: nextStatus }),
    });
    if (res.ok) {
      setComments((prev) =>
        prev.map((item) => (item.id === c.id ? { ...item, status: nextStatus } : item))
      );
      showToast(nextStatus === "aprobado" ? "Comentario visible en la web." : "Comentario ocultado.");
    }
  };

  const handleDeleteComment = async (id: number) => {
    if (!window.confirm("¿Eliminar este comentario permanentemente?")) return;
    const res = await fetch(`/api/admin/comments?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setComments((prev) => prev.filter((c) => c.id !== id));
      showToast("Comentario eliminado.");
    }
  };

  const handleDeleteSubscriber = async (id: number) => {
    if (!window.confirm("¿Eliminar este suscriptor de la lista?")) return;
    const res = await fetch(`/api/admin/comments?subscriber_id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setSubscribers((prev) => prev.filter((s) => s.id !== id));
      showToast("Suscriptor eliminado.");
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSavingSettings(true);
    try {
      const payload = {
        ...settings,
        ...(newPin.trim().length >= 4 ? { admin_pin: newPin.trim() } : {}),
      };
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Error al guardar ajustes.");
        return;
      }
      setSettings(data.settings);
      setNewPin("");
      showToast("Ajustes guardados correctamente.");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await fetch("/api/admin/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "No se pudo importar el respaldo.");
        return;
      }
      await loadContentAndSettings();
      showToast(data.message || "Respaldo importado con éxito.");
    } catch {
      showToast("El archivo seleccionado no es un JSON válido.");
    } finally {
      if (backupInputRef.current) backupInputRef.current.value = "";
    }
  };

  // Generador WhatsApp UTM
  const selectedWaChapter = useMemo(
    () => chapters.find((c) => c.entrega_num === waEntrega) || chapters[0],
    [chapters, waEntrega]
  );

  const effectiveMedium = useMemo(() => {
    const raw = (waGroup === "otro" ? waCustomGroup : waGroup).trim().toLowerCase();
    return raw.replace(/[^a-z0-9_-]+/g, "-") || "general";
  }, [waGroup, waCustomGroup]);

  const trackedUrl = useMemo(() => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://la-libreta-de-baudilio.vercel.app";
    const pathPart = waEntrega === 0 ? "" : `/entrega/${waEntrega}`;
    const campaign = waEntrega === 0 ? "portada" : `entrega${waEntrega}`;
    return `${origin}${pathPart}?utm_source=whatsapp&utm_medium=${encodeURIComponent(
      effectiveMedium
    )}&utm_campaign=${campaign}`;
  }, [waEntrega, effectiveMedium]);

  const waMessage = useMemo(() => {
    if (waEntrega === 0) {
      if (waStyle === "primos") {
        return `Primos, ¿cómo están?\n\nHoy quiero compartir con ustedes *La libreta de Baudilio*: una novela por entregas que nace de nuestra tierra de oriente, de Asunción Mita, de la gente que sale de su pueblo con casi nada y de esas casas de familia donde la mesa siempre se estira para que quepa uno más.\n\n*Todos los martes a las 8:00 a.m.* saldrá una entrega nueva (la Entrega 1 ya está abierta y se lee en 4 minutos).\n\nEntren a ver la portada ilustrada y comiencen a leer aquí:\n${trackedUrl}\n\n¡Un abrazo grande a todos!`;
      }
      return `*La libreta de Baudilio · Novela por entregas de Moris Polanco*\n\n«Hay preguntas que llegan a la hora exacta en que a uno ya se le acabaron las ganas de mentir.»\n\nNueva entrega todos los martes a las 8:00 a.m. Descubre la portada ilustrada, la serie de 9 libros y lee gratis la Entrega 1 aquí:\n${trackedUrl}`;
    }
    if (!selectedWaChapter) return trackedUrl;
    if (waStyle === "primos") {
      return `¡Buenos días, primos! Martes a las 8:00 a.m., hora del café y de nueva lectura.\n\nYa está disponible la *Entrega ${selectedWaChapter.entrega_num} de Baudilio*: *«${selectedWaChapter.title}»*.\n\n${selectedWaChapter.subtitle}\n\nLéanla aquí:\n${trackedUrl}\n\n¡Un abrazo grande a todos!`;
    }
    const quoteLine = selectedWaChapter.quote ? `«${selectedWaChapter.quote}»\n\n` : "";
    return `*Martes de Baudilio · Entrega ${selectedWaChapter.entrega_num} ya disponible*\n\n${quoteLine}*${selectedWaChapter.title}* (${selectedWaChapter.chapter_label})\n${selectedWaChapter.subtitle}\n\nLéela gratis aquí (${selectedWaChapter.reading_minutes} min):\n${trackedUrl}`;
  }, [waEntrega, selectedWaChapter, trackedUrl, waStyle]);

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(label);
      setTimeout(() => setCopiedField(""), 2000);
    } catch {
      // ignore
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center text-[#6B5F52] text-sm">
        Verificando acceso editorial...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] text-[#1F1D1A] flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-white border border-[#E6DDD0] rounded-2xl p-6 sm:p-8 shadow-sm">
          <div className="w-11 h-11 rounded-xl bg-[#8C4A27]/15 text-[#8C4A27] flex items-center justify-center mb-4">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="font-serif text-2xl font-bold mb-1">Panel Editorial</h1>
          <p className="text-xs text-[#6B5F52] mb-6">
            La libreta de Baudilio · Analítica de lectores y gestión de entregas
          </p>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#4C3E32] mb-1.5">
                PIN administrativo
              </label>
              <input
                type="password"
                inputMode="numeric"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Ingresa tu PIN (inicial: 1962)"
                autoFocus
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CCB8] bg-[#FAF7F2] text-sm focus:outline-none focus:ring-2 focus:ring-[#8C4A27]"
              />
            </div>

            {authError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
                {authError}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#8C4A27] text-white text-sm font-semibold hover:bg-[#733B1E] transition"
            >
              Entrar al panel
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-[#EFE7DB] text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs text-[#6B5F52] hover:text-[#8C4A27]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Volver a la novela
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F4EE] text-[#1F1D1A]">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#1F1D1A] text-white text-xs sm:text-sm px-4 py-3 rounded-xl shadow-xl max-w-sm">
          {toast}
        </div>
      )}

      {/* Barra superior administrativa */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E6DDD0]">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="p-2 rounded-lg bg-[#F3EDE3] text-[#4C3E32] hover:opacity-80"
              title="Ver sitio público"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="font-serif font-bold text-lg leading-tight">
                Panel Editorial · La libreta de Baudilio
              </h1>
              <div className="flex items-center gap-2 text-xs text-[#6B5F52]">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                    dbConnected
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-amber-50 text-amber-800 border border-amber-200"
                  }`}
                >
                  <Database className="w-3 h-3" />
                  {dbConnected ? "PostgreSQL conectado" : "Modo vista previa (sin DATABASE_URL)"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#F3EDE3] text-[#4C3E32] hover:opacity-80"
            >
              <Eye className="w-3.5 h-3.5" />
              Ver sitio
            </Link>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#E2D6C5] text-[#6B5F52] hover:text-red-700"
            >
              <LogOut className="w-3.5 h-3.5" />
              Salir
            </button>
          </div>
        </div>

        {/* 4 Pestañas principales */}
        <div className="max-w-6xl mx-auto px-4 flex gap-1 overflow-x-auto">
          {[
            { id: "analitica", label: "1. Analítica en vivo", icon: BarChart3 },
            {
              id: "entregas",
              label: `2. Entregas y Comunidad (${chapters.length})`,
              icon: BookOpen,
            },
            { id: "whatsapp", label: "3. Enlaces WhatsApp", icon: Share2 },
            { id: "ajustes", label: "4. Negocio, GA4 y Respaldo", icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id as AdminTab)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium border-b-2 whitespace-nowrap transition ${
                  active
                    ? "border-[#8C4A27] text-[#8C4A27]"
                    : "border-transparent text-[#6B5F52] hover:text-[#1F1D1A]"
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {!dbConnected && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3 text-sm text-amber-950">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold mb-1">Falta conectar tu base de datos PostgreSQL (Neon)</p>
              <p className="text-xs leading-relaxed">
                Tu sitio ya permite leer la Entrega 1, pero para registrar visitas, comentarios,
                reacciones, suscriptores y publicar capítulos desde este panel, entra a tu proyecto en
                Vercel → <strong>Storage → Create Database → Neon Postgres</strong> (gratis).
                Vercel agregará <code>DATABASE_URL</code> automáticamente y al redesplegar todas las
                tablas se crearán solas.
              </p>
            </div>
          </div>
        )}

        {/* ==================== PESTAÑA 1: ANALÍTICA ==================== */}
        {tab === "analitica" && (
          <div className="space-y-6">
            {/* Barra de filtros y acciones */}
            <div className="bg-white rounded-2xl border border-[#E6DDD0] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    ["today", "Hoy (24h)"],
                    ["7d", "7 días"],
                    ["30d", "30 días"],
                    ["all", "Todo"],
                  ] as [RangeKey, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setRange(key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                      range === key
                        ? "bg-[#8C4A27] text-white"
                        : "bg-[#F3EDE3] text-[#4C3E32] hover:opacity-80"
                    }`}
                  >
                    {label}
                  </button>
                ))}

                <select
                  value={entregaFilter}
                  onChange={(e) => setEntregaFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#FAF7F2] border border-[#DFD4C3] text-[#3E332A]"
                >
                  <option value="all">Todas las páginas y entregas</option>
                  <option value="0">Portada ilustrada (Landing)</option>
                  {chapters.map((c) => (
                    <option key={c.entrega_num} value={String(c.entrega_num)}>
                      Entrega {c.entrega_num}: {c.title.slice(0, 32)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={toggleIgnoreDevice}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                    ignoreMyDevice
                      ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                      : "bg-white border-[#DFD4C3] text-[#6B5F52]"
                  }`}
                >
                  {ignoreMyDevice ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {ignoreMyDevice ? "Mis visitas excluidas" : "Excluir mis visitas"}
                </button>

                {dbConnected && !analytics?.hasDemoData && (
                  <button
                    onClick={handleLoadDemoData}
                    disabled={demoLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#D8C5AF] bg-[#FAF4EC] text-[#733B1E] hover:bg-[#F1E6D6]"
                  >
                    <FlaskConical className="w-3.5 h-3.5" />
                    {demoLoading ? "Cargando..." : "Cargar datos de prueba"}
                  </button>
                )}

                {dbConnected && analytics?.hasDemoData && (
                  <button
                    onClick={() => handleClearVisits("demo")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Limpiar datos de prueba
                  </button>
                )}

                <button
                  onClick={loadAnalytics}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#F3EDE3] text-[#4C3E32]"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? "animate-spin" : ""}`} />
                  Actualizar
                </button>

                <a
                  href={`/api/admin/analytics?range=${range}&entrega=${entregaFilter}&format=csv`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1F1D1A] text-white"
                >
                  <Download className="w-3.5 h-3.5" />
                  Exportar CSV
                </a>
              </div>
            </div>

            {analytics?.hasDemoData && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Estás viendo <strong>datos de prueba</strong> cargados para verificar las gráficas antes del lanzamiento.
                </span>
                <button
                  onClick={() => handleClearVisits("demo")}
                  className="underline font-semibold"
                >
                  Limpiar solo los datos de prueba ahora
                </button>
              </div>
            )}

            {/* 8 Tarjetas KPI */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-white rounded-2xl border border-[#E6DDD0] p-4">
                <p className="text-xs text-[#6B5F52] flex items-center gap-1.5 mb-1">
                  <Eye className="w-3.5 h-3.5 text-[#8C4A27]" /> Visitas totales
                </p>
                <p className="text-2xl font-bold">{analytics?.kpis.totalVisits ?? 0}</p>
                <p className="text-[11px] text-[#6B5F52]">
                  {analytics?.kpis.uniqueVisitors ?? 0} lectores únicos
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E6DDD0] p-4">
                <p className="text-xs text-[#6B5F52] flex items-center gap-1.5 mb-1">
                  <Clock className="w-3.5 h-3.5 text-[#8C4A27]" /> Tiempo promedio
                </p>
                <p className="text-2xl font-bold">
                  {formatDuration(analytics?.kpis.avgDurationSec ?? 0)}
                </p>
                <p className="text-[11px] text-[#6B5F52]">
                  Lectura activa en pantalla
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E6DDD0] p-4">
                <p className="text-xs text-[#6B5F52] flex items-center gap-1.5 mb-1">
                  <BookOpen className="w-3.5 h-3.5 text-[#8C4A27]" /> Lecturas completadas
                </p>
                <p className="text-2xl font-bold">{analytics?.kpis.completionRate ?? 0}%</p>
                <p className="text-[11px] text-[#6B5F52]">
                  Scroll medio: {analytics?.kpis.avgScrollPct ?? 0}% ({analytics?.kpis.completedCount ?? 0} ≥85%)
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E6DDD0] p-4">
                <p className="text-xs text-[#6B5F52] flex items-center gap-1.5 mb-1">
                  <Share2 className="w-3.5 h-3.5 text-emerald-700" /> WhatsApp y Tienda
                </p>
                <p className="text-2xl font-bold">
                  {(analytics?.kpis.shareClicks ?? 0) + (analytics?.kpis.replyClicks ?? 0)}
                </p>
                <p className="text-[11px] text-[#6B5F52]">
                  {analytics?.kpis.shareClicks ?? 0} comp · {analytics?.kpis.replyClicks ?? 0} resp · {analytics?.kpis.buyClicks ?? 0} tienda
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E6DDD0] p-4">
                <p className="text-xs text-[#6B5F52] flex items-center gap-1.5 mb-1">
                  <MessageSquare className="w-3.5 h-3.5 text-[#8C4A27]" /> Comentarios
                </p>
                <p className="text-2xl font-bold">{analytics?.kpis.totalComments ?? 0}</p>
                <p className="text-[11px] text-[#6B5F52]">En La libreta abierta</p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E6DDD0] p-4">
                <p className="text-xs text-[#6B5F52] flex items-center gap-1.5 mb-1">
                  <Users className="w-3.5 h-3.5 text-[#8C4A27]" /> Reacciones
                </p>
                <p className="text-2xl font-bold">{analytics?.kpis.totalReactions ?? 0}</p>
                <p className="text-[11px] text-[#6B5F52]">Me llegó / Consejo / Martes</p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E6DDD0] p-4">
                <p className="text-xs text-[#6B5F52] flex items-center gap-1.5 mb-1">
                  <Bell className="w-3.5 h-3.5 text-[#8C4A27]" /> Suscriptores
                </p>
                <p className="text-2xl font-bold">{analytics?.kpis.totalSubscribers ?? 0}</p>
                <p className="text-[11px] text-[#6B5F52]">Avisos de los martes</p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E6DDD0] p-4">
                <p className="text-xs text-[#6B5F52] flex items-center gap-1.5 mb-1">
                  <Globe className="w-3.5 h-3.5 text-[#8C4A27]" /> Países activos
                </p>
                <p className="text-2xl font-bold">{analytics?.byCountry.length ?? 0}</p>
                <p className="text-[11px] text-[#6B5F52]">
                  {analytics?.byCountry[0]?.label || "Sin datos aún"}
                </p>
              </div>
            </div>

            {/* Gráfica Recharts 1: Evolución diaria */}
            <section className="bg-white rounded-2xl border border-[#E6DDD0] p-5">
              <div className="mb-4">
                <h2 className="font-serif font-bold text-base">
                  Evolución diaria de visitas (últimos 14 días)
                </h2>
                <p className="text-xs text-[#6B5F52]">
                  Las barras en terracota destacan los martes de publicación
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics?.dailyTrend || []}
                    margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFE7DB" vertical={false} />
                    <XAxis dataKey="dayLabel" tick={{ fontSize: 11, fill: "#6B5F52" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#6B5F52" }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#FAF7F2",
                        borderColor: "#E2D6C5",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                      formatter={(val: number) => [`${val} visitas`, "Lecturas"]}
                      labelFormatter={(label) => `Fecha: ${label}`}
                    />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {(analytics?.dailyTrend || []).map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={entry.isTuesday ? "#8C4A27" : "#CBBBA4"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Gráficas Recharts 2 y 3: Procedencia (UTM) + Dispositivos */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <section className="bg-white rounded-2xl border border-[#E6DDD0] p-5">
                <h2 className="font-serif font-bold text-base mb-1">
                  Procedencia y Grupos de WhatsApp
                </h2>
                <p className="text-xs text-[#6B5F52] mb-4">
                  Clasificado automáticamente por etiquetas UTM (primos, amigos, estado) y referrer
                </p>
                {analytics?.bySource.length ? (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.bySource.slice(0, 7)}
                        layout="vertical"
                        margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#EFE7DB" horizontal={false} />
                        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#6B5F52" }} />
                        <YAxis
                          type="category"
                          dataKey="label"
                          width={145}
                          tick={{ fontSize: 11, fill: "#3E332A" }}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#FAF7F2",
                            borderColor: "#E2D6C5",
                            borderRadius: "12px",
                            fontSize: "12px",
                          }}
                          formatter={(val: number) => [`${val} visitas`, "Origen"]}
                        />
                        <Bar dataKey="count" fill="#8C4A27" radius={[0, 6, 6, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-xs text-[#6B5F52] italic py-10 text-center">
                    Sin visitas registradas aún. Usa «Cargar datos de prueba» para ver las gráficas.
                  </p>
                )}
              </section>

              <section className="bg-white rounded-2xl border border-[#E6DDD0] p-5">
                <h2 className="font-serif font-bold text-base mb-1 flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-[#8C4A27]" /> Dispositivos y Sistemas
                </h2>
                <p className="text-xs text-[#6B5F52] mb-4">
                  Proporción de lectores en móvil, tablet y escritorio
                </p>
                {analytics?.byDevice.length ? (
                  <>
                    <div className="h-52 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={analytics.byDevice}
                            dataKey="count"
                            nameKey="label"
                            cx="50%"
                            cy="50%"
                            innerRadius={48}
                            outerRadius={78}
                            paddingAngle={3}
                          >
                            {analytics.byDevice.map((_, idx) => (
                              <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#FAF7F2",
                              borderColor: "#E2D6C5",
                              borderRadius: "12px",
                              fontSize: "12px",
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: "12px" }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="pt-2 border-t border-[#F1EAE0] flex flex-wrap gap-1.5 justify-center">
                      {analytics.byOS.map((os) => (
                        <span
                          key={os.label}
                          className="text-[11px] px-2.5 py-1 rounded-full bg-[#F3EDE3] text-[#4C3E32]"
                        >
                          {os.label}: {os.count} ({os.pct}%)
                        </span>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[#6B5F52] italic py-10 text-center">
                    Sin datos de dispositivos aún.
                  </p>
                )}
              </section>
            </div>

            {/* Ubicación + Rendimiento por entrega */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <section className="bg-white rounded-2xl border border-[#E6DDD0] p-5">
                <h2 className="font-serif font-bold text-base mb-1 flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-[#8C4A27]" /> Ciudades y Países
                </h2>
                <p className="text-xs text-[#6B5F52] mb-4">
                  Detectados automáticamente por Vercel
                </p>
                {analytics?.byCity.length ? (
                  <div className="space-y-2.5">
                    {analytics.byCity.map((item) => (
                      <div key={item.label}>
                        <div className="flex justify-between text-xs mb-1 gap-2">
                          <span className="font-medium truncate">{item.label}</span>
                          <span className="text-[#6B5F52] shrink-0">
                            {item.count} ({item.pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#F1EAE0] overflow-hidden">
                          <div
                            className="h-full bg-[#4A6B5D] rounded-full"
                            style={{ width: `${item.pct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#6B5F52] italic">Sin ubicaciones registradas aún.</p>
                )}
              </section>

              <section className="lg:col-span-2 bg-white rounded-2xl border border-[#E6DDD0] p-5 overflow-x-auto">
                <h2 className="font-serif font-bold text-base mb-3">Rendimiento por entrega</h2>
                {analytics?.byChapter.length ? (
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#EFE7DB] text-[#6B5F52]">
                        <th className="py-2 pr-3">Entrega</th>
                        <th className="py-2 px-2">Vistas</th>
                        <th className="py-2 px-2">Únicos</th>
                        <th className="py-2 px-2">Tiempo</th>
                        <th className="py-2 px-2">Scroll</th>
                        <th className="py-2 pl-2">Completaron</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.byChapter.map((row) => (
                        <tr key={row.entrega_num} className="border-b border-[#F6F1E9]">
                          <td className="py-2.5 pr-3 font-medium">
                            {row.entrega_num === 0 ? "Portada (Landing)" : `#${row.entrega_num} · ${row.title}`}
                          </td>
                          <td className="py-2.5 px-2">{row.views}</td>
                          <td className="py-2.5 px-2">{row.uniqueVisitors}</td>
                          <td className="py-2.5 px-2">{formatDuration(row.avgDurationSec)}</td>
                          <td className="py-2.5 px-2">{row.avgScrollPct}%</td>
                          <td className="py-2.5 pl-2 font-semibold text-emerald-700">
                            {row.completionRate}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="text-xs text-[#6B5F52] italic">
                    Aún no hay lecturas registradas en el periodo seleccionado.
                  </p>
                )}
              </section>
            </div>

            {/* Últimas 50 visitas */}
            <section className="bg-white rounded-2xl border border-[#E6DDD0] p-5 overflow-x-auto">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="font-serif font-bold text-base">Registro reciente en tiempo real</h2>
                  <p className="text-xs text-[#6B5F52]">Últimas 50 sesiones registradas</p>
                </div>
                {dbConnected && (analytics?.recentVisits.length ?? 0) > 0 && (
                  <button
                    onClick={() => handleClearVisits("all")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-red-700 bg-red-50 hover:bg-red-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Reiniciar todo el histórico
                  </button>
                )}
              </div>

              {analytics?.recentVisits.length ? (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#EFE7DB] text-[#6B5F52]">
                      <th className="py-2 pr-3">Fecha / Hora</th>
                      <th className="py-2 px-2">Entrega</th>
                      <th className="py-2 px-2">Procedencia / Grupo</th>
                      <th className="py-2 px-2">Ubicación</th>
                      <th className="py-2 px-2">Dispositivo</th>
                      <th className="py-2 px-2">Tiempo</th>
                      <th className="py-2 pl-2">Leído</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.recentVisits.map((v) => {
                      const sourceLabel = v.utm_medium
                        ? `${v.utm_source || "utm"} / ${v.utm_medium}`
                        : v.referrer || "Directo";
                      const locationLabel =
                        v.city && v.city !== "Desconocida"
                          ? `${v.city}, ${v.country}`
                          : v.country;
                      return (
                        <tr key={v.id} className="border-b border-[#F6F1E9]">
                          <td className="py-2 pr-3 whitespace-nowrap text-[#6B5F52]">
                            {formatShortDate(v.created_at)}
                            {v.is_demo && (
                              <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                                demo
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-2 font-medium whitespace-nowrap">
                            {v.entrega_num === 0 ? "Portada" : `Entrega ${v.entrega_num ?? 1}`}
                          </td>
                          <td className="py-2 px-2">{sourceLabel}</td>
                          <td className="py-2 px-2">{locationLabel}</td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            {v.device} · {v.os}
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            {formatDuration(v.duration_sec)}
                          </td>
                          <td className="py-2 pl-2 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full font-medium ${
                                v.completed
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-[#F3EDE3] text-[#4C3E32]"
                              }`}
                            >
                              {v.max_scroll}%
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <p className="text-xs text-[#6B5F52] italic">
                  Comparte tu enlace de la Entrega 1 y verás aparecer aquí cada visita en tiempo real.
                </p>
              )}
            </section>
          </div>
        )}

        {/* ==================== PESTAÑA 2: ENTREGAS, COMENTARIOS Y SUSCRIPTORES ==================== */}
        {tab === "entregas" && (
          <div className="space-y-5">
            {/* Sub-pestañas */}
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setContentSubTab("capitulos")}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                  contentSubTab === "capitulos"
                    ? "bg-[#8C4A27] text-white"
                    : "bg-white border border-[#E6DDD0] text-[#4C3E32]"
                }`}
              >
                Entregas ({chapters.length})
              </button>
              <button
                onClick={() => setContentSubTab("comentarios")}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                  contentSubTab === "comentarios"
                    ? "bg-[#8C4A27] text-white"
                    : "bg-white border border-[#E6DDD0] text-[#4C3E32]"
                }`}
              >
                Moderar comentarios ({comments.length})
              </button>
              <button
                onClick={() => setContentSubTab("suscriptores")}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                  contentSubTab === "suscriptores"
                    ? "bg-[#8C4A27] text-white"
                    : "bg-white border border-[#E6DDD0] text-[#4C3E32]"
                }`}
              >
                Suscriptores de martes ({subscribers.length})
              </button>
            </div>

            {contentSubTab === "capitulos" &&
              (editingChapter ? (
                <form
                  onSubmit={handleSaveChapter}
                  className="bg-white rounded-2xl border border-[#E6DDD0] p-5 sm:p-6 space-y-4"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-[#EFE7DB]">
                    <h2 className="font-serif text-xl font-bold">
                      Editando Entrega {editingChapter.entrega_num}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setEditingChapter(null)}
                      className="text-xs text-[#6B5F52] hover:underline"
                    >
                      Cancelar
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">N.º Entrega</label>
                      <input
                        type="number"
                        min={1}
                        value={editingChapter.entrega_num}
                        onChange={(e) =>
                          setEditingChapter({ ...editingChapter, entrega_num: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">N.º Libro</label>
                      <input
                        type="number"
                        min={1}
                        max={9}
                        value={editingChapter.book_num}
                        onChange={(e) =>
                          setEditingChapter({ ...editingChapter, book_num: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Título del libro</label>
                      <input
                        type="text"
                        value={editingChapter.book_title}
                        onChange={(e) =>
                          setEditingChapter({ ...editingChapter, book_title: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Estado</label>
                      <select
                        value={editingChapter.status}
                        onChange={(e) =>
                          setEditingChapter({
                            ...editingChapter,
                            status: e.target.value === "publicada" ? "publicada" : "proximamente",
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm bg-white"
                      >
                        <option value="publicada">Publicada (visible)</option>
                        <option value="proximamente">Próximamente (oculta)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Título de la entrega</label>
                      <input
                        type="text"
                        required
                        value={editingChapter.title}
                        onChange={(e) =>
                          setEditingChapter({ ...editingChapter, title: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Etiqueta de capítulo y fecha
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Ej. Capítulo 1 · La salida"
                          value={editingChapter.chapter_label}
                          onChange={(e) =>
                            setEditingChapter({ ...editingChapter, chapter_label: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm"
                        />
                        <input
                          type="text"
                          placeholder="Ej. Martes 15 de diciembre"
                          value={editingChapter.publish_date}
                          onChange={(e) =>
                            setEditingChapter({ ...editingChapter, publish_date: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">Subtítulo / Extracto</label>
                    <input
                      type="text"
                      value={editingChapter.subtitle}
                      onChange={(e) =>
                        setEditingChapter({ ...editingChapter, subtitle: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Epígrafe de la libreta</label>
                      <input
                        type="text"
                        value={editingChapter.epigraph}
                        onChange={(e) =>
                          setEditingChapter({ ...editingChapter, epigraph: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Cita destacada (WhatsApp)</label>
                      <input
                        type="text"
                        value={editingChapter.quote}
                        onChange={(e) =>
                          setEditingChapter({ ...editingChapter, quote: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Nota introductoria (En la entrega anterior...)
                    </label>
                    <textarea
                      rows={2}
                      value={editingChapter.intro_note}
                      onChange={(e) =>
                        setEditingChapter({ ...editingChapter, intro_note: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Texto completo del capítulo (separa párrafos con línea en blanco; usa ### para subtítulos)
                    </label>
                    <textarea
                      rows={16}
                      value={editingChapter.body}
                      onChange={(e) =>
                        setEditingChapter({ ...editingChapter, body: e.target.value })
                      }
                      className="w-full px-3.5 py-3 rounded-xl border border-[#DFD4C3] font-serif text-sm leading-relaxed"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Pregunta de «La libreta abierta»
                      </label>
                      <textarea
                        rows={2}
                        value={editingChapter.question}
                        onChange={(e) =>
                          setEditingChapter({ ...editingChapter, question: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Adelanto de la próxima semana
                      </label>
                      <textarea
                        rows={2}
                        value={editingChapter.next_teaser}
                        onChange={(e) =>
                          setEditingChapter({ ...editingChapter, next_teaser: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      URL de audio narrado opcional (.mp3 / .ogg — si se deja vacío usa voz natural del navegador)
                    </label>
                    <input
                      type="url"
                      placeholder="https://.../entrega-1-voz-latina.mp3"
                      value={editingChapter.audio_url || ""}
                      onChange={(e) =>
                        setEditingChapter({ ...editingChapter, audio_url: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm font-mono"
                    />
                  </div>


                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingChapter(null)}
                      className="px-4 py-2 rounded-xl text-sm border border-[#DFD4C3]"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={savingChapter}
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold bg-[#8C4A27] text-white hover:bg-[#733B1E]"
                    >
                      <Save className="w-4 h-4" />
                      {savingChapter ? "Guardando..." : "Guardar entrega"}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="bg-white rounded-2xl border border-[#E6DDD0] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div>
                      <h2 className="font-serif font-bold text-lg">Gestor de entregas</h2>
                      <p className="text-xs text-[#6B5F52]">
                        Las 14 entregas de Baudilio ya están precargadas. Cada martes pulsa «Publicar ahora».
                      </p>
                    </div>
                    <button
                      onClick={handleCreateNewChapter}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#8C4A27] text-white hover:bg-[#733B1E]"
                    >
                      <Plus className="w-4 h-4" />
                      Nueva entrega (Libro 2+)
                    </button>
                  </div>

                  <div className="divide-y divide-[#F2EAE0]">
                    {chapters.map((ch) => {
                      const isPub = ch.status === "publicada";
                      return (
                        <div
                          key={ch.entrega_num}
                          className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-0.5">
                              <span className="text-xs font-bold text-[#8C4A27]">
                                Entrega {ch.entrega_num}
                              </span>
                              <span className="text-xs text-[#6B5F52]">
                                Libro {ch.book_num} · {ch.chapter_label}
                              </span>
                              <span
                                className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                                  isPub
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                    : "bg-[#F3EDE3] text-[#6B5F52]"
                                }`}
                              >
                                {isPub ? "Publicada" : "Próximamente"}
                              </span>
                            </div>
                            <p className="font-serif font-semibold text-sm truncate">{ch.title}</p>
                            <p className="text-xs text-[#6B5F52]">
                              {ch.publish_date} · {ch.reading_minutes} min
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              onClick={() => handleToggleStatus(ch)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                                isPub
                                  ? "bg-[#F3EDE3] text-[#4C3E32] hover:bg-[#E7DDD0]"
                                  : "bg-emerald-700 text-white hover:bg-emerald-800"
                              }`}
                            >
                              {isPub ? "Ocultar" : "Publicar ahora"}
                            </button>
                            <button
                              onClick={() => setEditingChapter(ch)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#DFD4C3] hover:bg-[#FAF7F2]"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Editar
                            </button>
                            {ch.entrega_num > 14 && (
                              <button
                                onClick={() => handleDeleteChapter(ch.entrega_num)}
                                className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                                title="Eliminar"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

            {contentSubTab === "comentarios" && (
              <div className="bg-white rounded-2xl border border-[#E6DDD0] p-5">
                <h2 className="font-serif font-bold text-lg mb-1">
                  Moderación de comentarios («La libreta abierta»)
                </h2>
                <p className="text-xs text-[#6B5F52] mb-4">
                  Los comentarios se publican automáticamente para dar agilidad a tus lectores; aquí puedes ocultar o eliminar cualquiera.
                </p>

                {comments.length === 0 ? (
                  <p className="text-xs text-[#6B5F52] italic">
                    Aún no hay comentarios de lectores registrados.
                  </p>
                ) : (
                  <div className="divide-y divide-[#F2EAE0]">
                    {comments.map((c) => (
                      <div key={c.id} className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-bold text-[#1F1D1A]">{c.author_name}</span>
                            <span className="text-[#8C4A27] font-semibold">Entrega {c.entrega_num}</span>
                            <span className="text-[#6B5F52]">{formatShortDate(c.created_at)}</span>
                            <span
                              className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                                c.status === "aprobado"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-amber-50 text-amber-800"
                              }`}
                            >
                              {c.status === "aprobado" ? "Visible" : "Oculto"}
                            </span>
                          </div>
                          <p className="text-sm text-[#3E332A]">{c.message}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => handleToggleCommentStatus(c)}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#F3EDE3] text-[#4C3E32]"
                          >
                            {c.status === "aprobado" ? "Ocultar" : "Aprobar"}
                          </button>
                          <button
                            onClick={() => handleDeleteComment(c.id)}
                            className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                            title="Eliminar comentario"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {contentSubTab === "suscriptores" && (
              <div className="bg-white rounded-2xl border border-[#E6DDD0] p-5 overflow-x-auto">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="font-serif font-bold text-lg">Suscriptores para los martes</h2>
                    <p className="text-xs text-[#6B5F52]">
                      Lectores que dejaron su correo o WhatsApp para recibir cada entrega nueva
                    </p>
                  </div>
                  <a
                    href="/api/admin/comments?format=subscribers_csv"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1F1D1A] text-white"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Exportar CSV
                  </a>
                </div>

                {subscribers.length === 0 ? (
                  <p className="text-xs text-[#6B5F52] italic">
                    Aún no hay suscriptores registrados.
                  </p>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#EFE7DB] text-[#6B5F52]">
                        <th className="py-2 pr-3">Fecha</th>
                        <th className="py-2 px-2">Nombre</th>
                        <th className="py-2 px-2">Canal</th>
                        <th className="py-2 px-2">Contacto</th>
                        <th className="py-2 px-2">Desde</th>
                        <th className="py-2 pl-2 text-right">Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {subscribers.map((s) => (
                        <tr key={s.id} className="border-b border-[#F6F1E9]">
                          <td className="py-2 pr-3 text-[#6B5F52] whitespace-nowrap">
                            {formatShortDate(s.created_at)}
                          </td>
                          <td className="py-2 px-2 font-medium">{s.name || "—"}</td>
                          <td className="py-2 px-2 uppercase text-[11px] font-semibold text-[#8C4A27]">
                            {s.contact_type}
                          </td>
                          <td className="py-2 px-2 font-mono">{s.contact}</td>
                          <td className="py-2 px-2">
                            {s.source_entrega === 0 ? "Portada" : s.source_entrega ? `Entrega ${s.source_entrega}` : "—"}
                          </td>
                          <td className="py-2 pl-2 text-right">
                            <button
                              onClick={() => handleDeleteSubscriber(s.id)}
                              className="p-1 text-red-600 hover:bg-red-50 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        )}

        {/* ==================== PESTAÑA 3: DIFUSIÓN WHATSAPP ==================== */}
        {tab === "whatsapp" && (
          <div className="bg-white rounded-2xl border border-[#E6DDD0] p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="font-serif font-bold text-lg">Generador de enlaces y mensajes UTM</h2>
              <p className="text-xs text-[#6B5F52]">
                Usa un enlace distinto por grupo para saber en la Analítica exactamente cuántos lectores llegaron desde tus primos, otros grupos o estados.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5">1. Elige la entrega</label>
                <select
                  value={waEntrega}
                  onChange={(e) => setWaEntrega(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm bg-white"
                >
                  <option value={0}>Portada ilustrada (Landing Page)</option>
                  {chapters.map((c) => (
                    <option key={c.entrega_num} value={c.entrega_num}>
                      Entrega {c.entrega_num}: {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">2. Grupo o canal destino</label>
                <select
                  value={waGroup}
                  onChange={(e) => setWaGroup(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm bg-white"
                >
                  <option value="primos">Grupo de primos (primos)</option>
                  <option value="familia">Familia cercana (familia)</option>
                  <option value="amigos">Amigos y colegas (amigos)</option>
                  <option value="exalumnos">Exalumnos / UFM (exalumnos)</option>
                  <option value="estado">Estado de WhatsApp (estado)</option>
                  <option value="lista-difusion">Lista de difusión (lista-difusion)</option>
                  <option value="otro">Otro grupo personalizado...</option>
                </select>
                {waGroup === "otro" && (
                  <input
                    type="text"
                    value={waCustomGroup}
                    onChange={(e) => setWaCustomGroup(e.target.value)}
                    placeholder="Ej. academia-lengua"
                    className="mt-2 w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">3. Tono del mensaje</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setWaStyle("primos")}
                    className={`py-2 rounded-xl text-xs font-semibold border ${
                      waStyle === "primos"
                        ? "bg-[#8C4A27] text-white border-[#8C4A27]"
                        : "bg-[#FAF7F2] border-[#DFD4C3]"
                    }`}
                  >
                    Cercano / Primos
                  </button>
                  <button
                    type="button"
                    onClick={() => setWaStyle("general")}
                    className={`py-2 rounded-xl text-xs font-semibold border ${
                      waStyle === "general"
                        ? "bg-[#8C4A27] text-white border-[#8C4A27]"
                        : "bg-[#FAF7F2] border-[#DFD4C3]"
                    }`}
                  >
                    Grupos generales
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#8C4A27]">Enlace con rastreo UTM</span>
                <button
                  onClick={() => copyText(trackedUrl, "url")}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#4C3E32] hover:underline"
                >
                  {copiedField === "url" ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedField === "url" ? "Copiado" : "Copiar enlace"}
                </button>
              </div>
              <p className="text-xs font-mono break-all text-[#3E332A]">{trackedUrl}</p>
            </div>

            <div className="rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] p-4 space-y-3">
              <span className="text-xs font-semibold text-[#8C4A27]">Mensaje listo para WhatsApp</span>
              <pre className="whitespace-pre-wrap font-sans text-sm text-[#1F1D1A] leading-relaxed">
                {waMessage}
              </pre>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  onClick={() => copyText(waMessage, "msg")}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#1F1D1A] text-white"
                >
                  {copiedField === "msg" ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  {copiedField === "msg" ? "Mensaje copiado" : "Copiar mensaje completo"}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(waMessage)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#25D366] text-[#0E2A19]"
                >
                  <Share2 className="w-4 h-4" />
                  Abrir en WhatsApp
                </a>
              </div>
            </div>
          </div>
        )}

        {/* ==================== PESTAÑA 4: NEGOCIO, GA4 Y RESPALDO ==================== */}
        {tab === "ajustes" && settings && (
          <div className="space-y-5">
            <form
              onSubmit={handleSaveSettings}
              className="bg-white rounded-2xl border border-[#E6DDD0] p-5 sm:p-6 space-y-5"
            >
              <div>
                <h2 className="font-serif font-bold text-lg">
                  Negocio, Pasarela, WhatsApp y Google Analytics 4
                </h2>
                <p className="text-xs text-[#6B5F52]">
                  Configura tu tienda externa, tu contacto de WhatsApp, el ID opcional de GA4 y el PIN de acceso.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Título del sitio</label>
                  <input
                    type="text"
                    value={settings.site_title}
                    onChange={(e) => setSettings({ ...settings, site_title: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Nombre del autor</label>
                  <input
                    type="text"
                    value={settings.author_name}
                    onChange={(e) => setSettings({ ...settings, author_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Texto del banner de horario</label>
                  <input
                    type="text"
                    value={settings.schedule_banner}
                    onChange={(e) => setSettings({ ...settings, schedule_banner: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    WhatsApp del autor para respuestas (ej. 502XXXXXXXX)
                  </label>
                  <input
                    type="text"
                    placeholder="50212345678"
                    value={settings.whatsapp_number}
                    onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Enlace opcional a Grupo o Canal de avisos en WhatsApp
                  </label>
                  <input
                    type="url"
                    placeholder="https://whatsapp.com/channel/..."
                    value={settings.whatsapp_group_url}
                    onChange={(e) =>
                      setSettings({ ...settings, whatsapp_group_url: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    ID de Google Analytics 4 opcional (doble medición)
                  </label>
                  <input
                    type="text"
                    placeholder="G-XXXXXXXXXX"
                    value={settings.ga4_id}
                    onChange={(e) => setSettings({ ...settings, ga4_id: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm font-mono"
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] space-y-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.store_enabled}
                    onChange={(e) => setSettings({ ...settings, store_enabled: e.target.checked })}
                  />
                  Mostrar tarjeta de Edición completa / Editorial Arjé al pie de cada entrega
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    placeholder="Título de la oferta"
                    value={settings.store_title}
                    onChange={(e) => setSettings({ ...settings, store_title: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm bg-white"
                  />
                  <input
                    type="text"
                    placeholder="URL de Payhip / Amazon KDP"
                    value={settings.store_url}
                    onChange={(e) => setSettings({ ...settings, store_url: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Precio visible (ej. US$4.99)"
                    value={settings.store_price}
                    onChange={(e) => setSettings({ ...settings, store_price: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm bg-white"
                  />
                </div>

                <textarea
                  rows={2}
                  placeholder="Descripción de la tarjeta de tienda"
                  value={settings.store_description}
                  onChange={(e) => setSettings({ ...settings, store_description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm bg-white"
                />
              </div>

              <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] space-y-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.promo_enabled}
                    onChange={(e) => setSettings({ ...settings, promo_enabled: e.target.checked })}
                  />
                  Activar aviso temporal de promoción o descuento en el encabezado
                </label>
                <input
                  type="text"
                  value={settings.promo_text}
                  onChange={(e) => setSettings({ ...settings, promo_text: e.target.value })}
                  placeholder="Ej. Descuento de lanzamiento esta semana en Payhip"
                  className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm bg-white"
                />
              </div>

              <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] space-y-3">
                <p className="text-xs font-semibold">
                  Narración con voz masculina latinoamericana
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#6B5F52] mb-1">Estilo de voz</label>
                    <select
                      value={settings.tts_voice_profile || "serena_latino"}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          tts_voice_profile: e.target.value as
                            | "serena_latino"
                            | "relato_pausado"
                            | "cronista_firme",
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm bg-white"
                    >
                      <option value="serena_latino">Voz masculina latinoamericana (Natural)</option>
                      <option value="relato_pausado">Voz masculina serena (Ritmo pausado)</option>
                      <option value="cronista_firme">Voz masculina de cronista (Ritmo firme)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#6B5F52] mb-1">Velocidad base</label>
                    <select
                      value={String(settings.tts_rate ?? 0.96)}
                      onChange={(e) =>
                        setSettings({ ...settings, tts_rate: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm bg-white"
                    >
                      <option value="0.9">0.90x · Pausada y clara</option>
                      <option value="0.96">0.96x · Natural (recomendada)</option>
                      <option value="1.06">1.06x · Ágil</option>
                    </select>
                  </div>
                </div>
              </div>


              <div className="max-w-xs">
                <label className="block text-xs font-semibold mb-1">
                  Cambiar PIN administrativo (dejar vacío para conservar el actual)
                </label>
                <input
                  type="password"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  placeholder="Nuevo PIN (mínimo 4 caracteres)"
                  className="w-full px-3 py-2 rounded-xl border border-[#DFD4C3] text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#8C4A27] text-white hover:bg-[#733B1E]"
              >
                <Save className="w-4 h-4" />
                {savingSettings ? "Guardando..." : "Guardar ajustes"}
              </button>
            </form>

            {/* Copia de seguridad JSON */}
            <section className="bg-white rounded-2xl border border-[#E6DDD0] p-5 sm:p-6">
              <h2 className="font-serif font-bold text-lg mb-1">
                Copia de seguridad (Exportar / Importar JSON)
              </h2>
              <p className="text-xs text-[#6B5F52] mb-4">
                Descarga en un solo archivo JSON todas tus entregas (Libro 1 y futuros libros) junto con tu configuración editorial, o restaura un respaldo previo.
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  href="/api/admin/backup"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-[#1F1D1A] text-white"
                >
                  <Download className="w-4 h-4" />
                  Exportar respaldo JSON
                </a>
                <button
                  type="button"
                  onClick={() => backupInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-[#F3EDE3] text-[#4C3E32] hover:bg-[#E8DEC9]"
                >
                  <Upload className="w-4 h-4" />
                  Importar respaldo JSON
                </button>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportBackup}
                  className="hidden"
                />
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
