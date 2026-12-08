export type ChapterStatus = "publicada" | "proximamente";
export type ReactionType = "me_llego" | "buen_consejo" | "esperando_martes";
export type CommentStatus = "aprobado" | "oculto";

export interface Chapter {
  id?: number;
  entrega_num: number;
  book_num: number;
  book_title: string;
  title: string;
  chapter_label: string;
  subtitle: string;
  publish_date: string;
  status: ChapterStatus;
  epigraph: string;
  intro_note: string;
  body: string;
  quote: string;
  question: string;
  next_teaser: string;
  reading_minutes: number;
  audio_url?: string;
}

export interface SiteSettings {
  site_title: string;
  author_name: string;
  schedule_banner: string;
  whatsapp_number: string;
  whatsapp_group_url: string;
  ga4_id: string;
  store_enabled: boolean;
  store_title: string;
  store_description: string;
  store_url: string;
  store_price: string;
  promo_enabled: boolean;
  promo_text: string;
  tts_voice_profile?: "serena_latino" | "relato_pausado" | "cronista_firme";
  tts_rate?: number;
  admin_pin?: string;
}

export interface SeriesBook {
  num: number;
  title: string;
  period: string;
  setting: string;
  summary: string;
  status: "En publicación" | "Próximamente";
}

export interface VisitRow {
  id: number;
  session_id: string;
  visitor_id: string;
  entrega_num: number | null;
  page_path: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  referrer: string;
  country: string;
  city: string;
  timezone: string;
  device: string;
  os: string;
  browser: string;
  duration_sec: number;
  max_scroll: number;
  completed: boolean;
  clicked_share: boolean;
  clicked_buy: boolean;
  clicked_reply: boolean;
  is_demo: boolean;
  created_at: string;
  last_seen_at: string;
}

export interface CommentRow {
  id: number;
  entrega_num: number;
  author_name: string;
  message: string;
  status: CommentStatus;
  created_at: string;
}

export interface ReactionCounts {
  me_llego: number;
  buen_consejo: number;
  esperando_martes: number;
}

export interface SubscriberRow {
  id: number;
  contact: string;
  contact_type: "email" | "whatsapp";
  name: string;
  source_entrega: number | null;
  created_at: string;
}
