export type ChapterStatus = "publicada" | "proximamente";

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
}

export interface SiteSettings {
  site_title: string;
  author_name: string;
  schedule_banner: string;
  whatsapp_number: string;
  store_enabled: boolean;
  store_title: string;
  store_description: string;
  store_url: string;
  store_price: string;
  promo_enabled: boolean;
  promo_text: string;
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
  created_at: string;
  last_seen_at: string;
}
