import { neon } from "@neondatabase/serverless";
import { SEED_CHAPTERS } from "@/data/seed-chapters";
import { DEFAULT_SETTINGS } from "@/data/series-roadmap";
import { Chapter, ChapterStatus, SiteSettings, VisitRow } from "@/types";

function getConnectionString(): string {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.NEON_DATABASE_URL ||
    ""
  ).trim();
}

export function hasDatabase(): boolean {
  return getConnectionString().length > 0;
}

function getSql() {
  const url = getConnectionString();
  if (!url) {
    throw new Error("DATABASE_URL no está configurada.");
  }
  return neon(url);
}

let initPromise: Promise<void> | null = null;

export async function ensureDatabaseReady(): Promise<void> {
  if (!hasDatabase()) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const sql = getSql();

    await sql`
      CREATE TABLE IF NOT EXISTS chapters (
        id SERIAL PRIMARY KEY,
        entrega_num INTEGER UNIQUE NOT NULL,
        book_num INTEGER NOT NULL DEFAULT 1,
        book_title TEXT NOT NULL DEFAULT 'Baudilio',
        title TEXT NOT NULL,
        chapter_label TEXT NOT NULL,
        subtitle TEXT NOT NULL DEFAULT '',
        publish_date TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'proximamente',
        epigraph TEXT NOT NULL DEFAULT '',
        intro_note TEXT NOT NULL DEFAULT '',
        body TEXT NOT NULL DEFAULT '',
        quote TEXT NOT NULL DEFAULT '',
        question TEXT NOT NULL DEFAULT '',
        next_teaser TEXT NOT NULL DEFAULT '',
        reading_minutes INTEGER NOT NULL DEFAULT 6,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS visits (
        id SERIAL PRIMARY KEY,
        session_id TEXT UNIQUE NOT NULL,
        visitor_id TEXT NOT NULL,
        entrega_num INTEGER,
        page_path TEXT NOT NULL DEFAULT '/',
        utm_source TEXT NOT NULL DEFAULT '',
        utm_medium TEXT NOT NULL DEFAULT '',
        utm_campaign TEXT NOT NULL DEFAULT '',
        referrer TEXT NOT NULL DEFAULT 'Directo / WhatsApp',
        country TEXT NOT NULL DEFAULT 'Desconocido',
        city TEXT NOT NULL DEFAULT 'Desconocida',
        timezone TEXT NOT NULL DEFAULT '',
        device TEXT NOT NULL DEFAULT 'Móvil',
        os TEXT NOT NULL DEFAULT 'Otro',
        browser TEXT NOT NULL DEFAULT 'Otro',
        duration_sec INTEGER NOT NULL DEFAULT 0,
        max_scroll INTEGER NOT NULL DEFAULT 0,
        completed BOOLEAN NOT NULL DEFAULT FALSE,
        clicked_share BOOLEAN NOT NULL DEFAULT FALSE,
        clicked_buy BOOLEAN NOT NULL DEFAULT FALSE,
        clicked_reply BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`CREATE INDEX IF NOT EXISTS idx_visits_created_at ON visits(created_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_visits_entrega_num ON visits(entrega_num)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_visits_visitor_id ON visits(visitor_id)`;

    await sql`
      CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY DEFAULT 1,
        site_title TEXT NOT NULL DEFAULT 'La libreta de Baudilio',
        author_name TEXT NOT NULL DEFAULT 'Moris Polanco',
        schedule_banner TEXT NOT NULL DEFAULT 'Nueva entrega todos los martes a las 8:00 a.m. · Desde el 8 de diciembre',
        whatsapp_number TEXT NOT NULL DEFAULT '',
        store_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        store_title TEXT NOT NULL DEFAULT 'Catálogo de Editorial Arjé',
        store_description TEXT NOT NULL DEFAULT 'Explora las obras de Moris Polanco y reserva la edición completa de Baudilio cuando concluya la temporada en el blog.',
        store_url TEXT NOT NULL DEFAULT 'https://payhip.com/EditorialArje',
        store_price TEXT NOT NULL DEFAULT 'US$4.99',
        promo_enabled BOOLEAN NOT NULL DEFAULT FALSE,
        promo_text TEXT NOT NULL DEFAULT 'Estreno de temporada: una entrega nueva cada martes a las 8:00 a.m.',
        admin_pin TEXT NOT NULL DEFAULT '1962',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    const defaultPin = (process.env.ADMIN_PIN || DEFAULT_SETTINGS.admin_pin || "1962").trim();
    await sql`
      INSERT INTO settings (
        id, site_title, author_name, schedule_banner, whatsapp_number,
        store_enabled, store_title, store_description, store_url, store_price,
        promo_enabled, promo_text, admin_pin
      )
      VALUES (
        1,
        ${DEFAULT_SETTINGS.site_title},
        ${DEFAULT_SETTINGS.author_name},
        ${DEFAULT_SETTINGS.schedule_banner},
        ${DEFAULT_SETTINGS.whatsapp_number},
        ${DEFAULT_SETTINGS.store_enabled},
        ${DEFAULT_SETTINGS.store_title},
        ${DEFAULT_SETTINGS.store_description},
        ${DEFAULT_SETTINGS.store_url},
        ${DEFAULT_SETTINGS.store_price},
        ${DEFAULT_SETTINGS.promo_enabled},
        ${DEFAULT_SETTINGS.promo_text},
        ${defaultPin}
      )
      ON CONFLICT (id) DO NOTHING
    `;

    const countRows = await sql`SELECT COUNT(*)::int AS count FROM chapters`;
    const existingCount = Number(countRows[0]?.count ?? 0);

    if (existingCount === 0) {
      for (const ch of SEED_CHAPTERS) {
        await sql`
          INSERT INTO chapters (
            entrega_num, book_num, book_title, title, chapter_label, subtitle,
            publish_date, status, epigraph, intro_note, body, quote, question,
            next_teaser, reading_minutes
          )
          VALUES (
            ${ch.entrega_num}, ${ch.book_num}, ${ch.book_title}, ${ch.title},
            ${ch.chapter_label}, ${ch.subtitle}, ${ch.publish_date}, ${ch.status},
            ${ch.epigraph}, ${ch.intro_note}, ${ch.body}, ${ch.quote},
            ${ch.question}, ${ch.next_teaser}, ${ch.reading_minutes}
          )
          ON CONFLICT (entrega_num) DO NOTHING
        `;
      }
    }
  })().catch((err) => {
    initPromise = null;
    throw err;
  });

  return initPromise;
}

function mapChapterRow(row: Record<string, unknown>, includeDraftBody: boolean): Chapter {
  const status: ChapterStatus =
    row.status === "publicada" ? "publicada" : "proximamente";
  return {
    id: typeof row.id === "number" ? row.id : undefined,
    entrega_num: Number(row.entrega_num),
    book_num: Number(row.book_num ?? 1),
    book_title: String(row.book_title ?? "Baudilio"),
    title: String(row.title ?? ""),
    chapter_label: String(row.chapter_label ?? ""),
    subtitle: String(row.subtitle ?? ""),
    publish_date: String(row.publish_date ?? ""),
    status,
    epigraph: String(row.epigraph ?? ""),
    intro_note: String(row.intro_note ?? ""),
    body: includeDraftBody || status === "publicada" ? String(row.body ?? "") : "",
    quote: String(row.quote ?? ""),
    question: String(row.question ?? ""),
    next_teaser: String(row.next_teaser ?? ""),
    reading_minutes: Number(row.reading_minutes ?? 6),
  };
}

export async function getChapters(includeDraftBody = false): Promise<Chapter[]> {
  if (!hasDatabase()) {
    return SEED_CHAPTERS.map((ch) => ({
      ...ch,
      body: includeDraftBody || ch.status === "publicada" ? ch.body : "",
    }));
  }
  await ensureDatabaseReady();
  const sql = getSql();
  const rows = await sql`SELECT * FROM chapters ORDER BY entrega_num ASC`;
  return rows.map((r) => mapChapterRow(r as Record<string, unknown>, includeDraftBody));
}

export async function getChapterByNum(
  entregaNum: number,
  includeDraftBody = false
): Promise<Chapter | null> {
  if (!hasDatabase()) {
    const found = SEED_CHAPTERS.find((c) => c.entrega_num === entregaNum);
    if (!found) return null;
    return {
      ...found,
      body: includeDraftBody || found.status === "publicada" ? found.body : "",
    };
  }
  await ensureDatabaseReady();
  const sql = getSql();
  const rows = await sql`SELECT * FROM chapters WHERE entrega_num = ${entregaNum} LIMIT 1`;
  if (!rows[0]) return null;
  return mapChapterRow(rows[0] as Record<string, unknown>, includeDraftBody);
}

export async function upsertChapter(ch: Chapter): Promise<Chapter> {
  await ensureDatabaseReady();
  const sql = getSql();
  const words = ch.body.trim() ? ch.body.trim().split(/\s+/).length : 0;
  const readingMinutes = ch.reading_minutes || Math.max(3, Math.ceil(words / 210));
  const status: ChapterStatus = ch.status === "publicada" ? "publicada" : "proximamente";

  const rows = await sql`
    INSERT INTO chapters (
      entrega_num, book_num, book_title, title, chapter_label, subtitle,
      publish_date, status, epigraph, intro_note, body, quote, question,
      next_teaser, reading_minutes, updated_at
    )
    VALUES (
      ${ch.entrega_num}, ${ch.book_num || 1}, ${ch.book_title || "Baudilio"},
      ${ch.title}, ${ch.chapter_label || ""}, ${ch.subtitle || ""},
      ${ch.publish_date || ""}, ${status}, ${ch.epigraph || ""},
      ${ch.intro_note || ""}, ${ch.body || ""}, ${ch.quote || ""},
      ${ch.question || ""}, ${ch.next_teaser || ""}, ${readingMinutes}, NOW()
    )
    ON CONFLICT (entrega_num) DO UPDATE SET
      book_num = EXCLUDED.book_num,
      book_title = EXCLUDED.book_title,
      title = EXCLUDED.title,
      chapter_label = EXCLUDED.chapter_label,
      subtitle = EXCLUDED.subtitle,
      publish_date = EXCLUDED.publish_date,
      status = EXCLUDED.status,
      epigraph = EXCLUDED.epigraph,
      intro_note = EXCLUDED.intro_note,
      body = EXCLUDED.body,
      quote = EXCLUDED.quote,
      question = EXCLUDED.question,
      next_teaser = EXCLUDED.next_teaser,
      reading_minutes = EXCLUDED.reading_minutes,
      updated_at = NOW()
    RETURNING *
  `;
  return mapChapterRow(rows[0] as Record<string, unknown>, true);
}

export async function updateChapterStatus(
  entregaNum: number,
  status: ChapterStatus
): Promise<Chapter | null> {
  await ensureDatabaseReady();
  const sql = getSql();
  const rows = await sql`
    UPDATE chapters
    SET status = ${status}, updated_at = NOW()
    WHERE entrega_num = ${entregaNum}
    RETURNING *
  `;
  if (!rows[0]) return null;
  return mapChapterRow(rows[0] as Record<string, unknown>, true);
}

export async function deleteChapter(entregaNum: number): Promise<void> {
  await ensureDatabaseReady();
  const sql = getSql();
  await sql`DELETE FROM chapters WHERE entrega_num = ${entregaNum}`;
}

export async function getSettings(includePin = false): Promise<SiteSettings> {
  if (!hasDatabase()) {
    const fallbackPin = (process.env.ADMIN_PIN || DEFAULT_SETTINGS.admin_pin || "1962").trim();
    const s: SiteSettings = { ...DEFAULT_SETTINGS, admin_pin: fallbackPin };
    if (!includePin) delete s.admin_pin;
    return s;
  }
  await ensureDatabaseReady();
  const sql = getSql();
  const rows = await sql`SELECT * FROM settings WHERE id = 1 LIMIT 1`;
  const r = (rows[0] ?? {}) as Record<string, unknown>;
  const result: SiteSettings = {
    site_title: String(r.site_title ?? DEFAULT_SETTINGS.site_title),
    author_name: String(r.author_name ?? DEFAULT_SETTINGS.author_name),
    schedule_banner: String(r.schedule_banner ?? DEFAULT_SETTINGS.schedule_banner),
    whatsapp_number: String(r.whatsapp_number ?? ""),
    store_enabled: Boolean(r.store_enabled ?? true),
    store_title: String(r.store_title ?? DEFAULT_SETTINGS.store_title),
    store_description: String(r.store_description ?? DEFAULT_SETTINGS.store_description),
    store_url: String(r.store_url ?? DEFAULT_SETTINGS.store_url),
    store_price: String(r.store_price ?? DEFAULT_SETTINGS.store_price),
    promo_enabled: Boolean(r.promo_enabled ?? false),
    promo_text: String(r.promo_text ?? DEFAULT_SETTINGS.promo_text),
    ...(includePin ? { admin_pin: String(r.admin_pin ?? process.env.ADMIN_PIN ?? "1962") } : {}),
  };
  return result;
}

export async function updateSettings(data: Partial<SiteSettings>): Promise<SiteSettings> {
  await ensureDatabaseReady();
  const current = await getSettings(true);
  const merged = {
    ...current,
    ...data,
    admin_pin: data.admin_pin && data.admin_pin.trim().length >= 4
      ? data.admin_pin.trim()
      : current.admin_pin || "1962",
  };
  const sql = getSql();
  await sql`
    UPDATE settings SET
      site_title = ${merged.site_title},
      author_name = ${merged.author_name},
      schedule_banner = ${merged.schedule_banner},
      whatsapp_number = ${merged.whatsapp_number},
      store_enabled = ${merged.store_enabled},
      store_title = ${merged.store_title},
      store_description = ${merged.store_description},
      store_url = ${merged.store_url},
      store_price = ${merged.store_price},
      promo_enabled = ${merged.promo_enabled},
      promo_text = ${merged.promo_text},
      admin_pin = ${merged.admin_pin},
      updated_at = NOW()
    WHERE id = 1
  `;
  return getSettings(false);
}

export interface TrackPayload {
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
  clicked_share: boolean;
  clicked_buy: boolean;
  clicked_reply: boolean;
}

export async function recordVisit(payload: TrackPayload): Promise<void> {
  if (!hasDatabase()) return;
  await ensureDatabaseReady();
  const sql = getSql();

  const duration = Math.max(0, Math.min(14400, Math.round(payload.duration_sec || 0)));
  const scroll = Math.max(0, Math.min(100, Math.round(payload.max_scroll || 0)));
  const completed = scroll >= 85;

  await sql`
    INSERT INTO visits (
      session_id, visitor_id, entrega_num, page_path,
      utm_source, utm_medium, utm_campaign, referrer,
      country, city, timezone, device, os, browser,
      duration_sec, max_scroll, completed,
      clicked_share, clicked_buy, clicked_reply,
      created_at, last_seen_at
    )
    VALUES (
      ${payload.session_id}, ${payload.visitor_id}, ${payload.entrega_num}, ${payload.page_path},
      ${payload.utm_source}, ${payload.utm_medium}, ${payload.utm_campaign}, ${payload.referrer},
      ${payload.country}, ${payload.city}, ${payload.timezone}, ${payload.device}, ${payload.os}, ${payload.browser},
      ${duration}, ${scroll}, ${completed},
      ${payload.clicked_share}, ${payload.clicked_buy}, ${payload.clicked_reply},
      NOW(), NOW()
    )
    ON CONFLICT (session_id) DO UPDATE SET
      entrega_num = COALESCE(EXCLUDED.entrega_num, visits.entrega_num),
      duration_sec = GREATEST(visits.duration_sec, EXCLUDED.duration_sec),
      max_scroll = GREATEST(visits.max_scroll, EXCLUDED.max_scroll),
      completed = visits.completed OR EXCLUDED.completed,
      clicked_share = visits.clicked_share OR EXCLUDED.clicked_share,
      clicked_buy = visits.clicked_buy OR EXCLUDED.clicked_buy,
      clicked_reply = visits.clicked_reply OR EXCLUDED.clicked_reply,
      last_seen_at = NOW()
  `;
}

export async function getVisitsForRange(
  range: "today" | "7d" | "30d" | "all",
  entregaNum?: number | null
): Promise<VisitRow[]> {
  if (!hasDatabase()) return [];
  await ensureDatabaseReady();
  const sql = getSql();

  let rows: Record<string, unknown>[];
  if (range === "today") {
    rows = entregaNum
      ? ((await sql`SELECT * FROM visits WHERE created_at >= NOW() - INTERVAL '24 hours' AND entrega_num = ${entregaNum} ORDER BY created_at DESC LIMIT 2000`) as Record<string, unknown>[])
      : ((await sql`SELECT * FROM visits WHERE created_at >= NOW() - INTERVAL '24 hours' ORDER BY created_at DESC LIMIT 2000`) as Record<string, unknown>[]);
  } else if (range === "7d") {
    rows = entregaNum
      ? ((await sql`SELECT * FROM visits WHERE created_at >= NOW() - INTERVAL '7 days' AND entrega_num = ${entregaNum} ORDER BY created_at DESC LIMIT 5000`) as Record<string, unknown>[])
      : ((await sql`SELECT * FROM visits WHERE created_at >= NOW() - INTERVAL '7 days' ORDER BY created_at DESC LIMIT 5000`) as Record<string, unknown>[]);
  } else if (range === "30d") {
    rows = entregaNum
      ? ((await sql`SELECT * FROM visits WHERE created_at >= NOW() - INTERVAL '30 days' AND entrega_num = ${entregaNum} ORDER BY created_at DESC LIMIT 10000`) as Record<string, unknown>[])
      : ((await sql`SELECT * FROM visits WHERE created_at >= NOW() - INTERVAL '30 days' ORDER BY created_at DESC LIMIT 10000`) as Record<string, unknown>[]);
  } else {
    rows = entregaNum
      ? ((await sql`SELECT * FROM visits WHERE entrega_num = ${entregaNum} ORDER BY created_at DESC LIMIT 15000`) as Record<string, unknown>[])
      : ((await sql`SELECT * FROM visits ORDER BY created_at DESC LIMIT 15000`) as Record<string, unknown>[]);
  }

  return rows.map((r) => ({
    id: Number(r.id),
    session_id: String(r.session_id),
    visitor_id: String(r.visitor_id),
    entrega_num: r.entrega_num !== null && r.entrega_num !== undefined ? Number(r.entrega_num) : null,
    page_path: String(r.page_path ?? "/"),
    utm_source: String(r.utm_source ?? ""),
    utm_medium: String(r.utm_medium ?? ""),
    utm_campaign: String(r.utm_campaign ?? ""),
    referrer: String(r.referrer ?? "Directo / WhatsApp"),
    country: String(r.country ?? "Desconocido"),
    city: String(r.city ?? "Desconocida"),
    timezone: String(r.timezone ?? ""),
    device: String(r.device ?? "Móvil"),
    os: String(r.os ?? "Otro"),
    browser: String(r.browser ?? "Otro"),
    duration_sec: Number(r.duration_sec ?? 0),
    max_scroll: Number(r.max_scroll ?? 0),
    completed: Boolean(r.completed),
    clicked_share: Boolean(r.clicked_share),
    clicked_buy: Boolean(r.clicked_buy),
    clicked_reply: Boolean(r.clicked_reply),
    created_at: new Date(String(r.created_at)).toISOString(),
    last_seen_at: new Date(String(r.last_seen_at)).toISOString(),
  }));
}

export async function clearAllVisits(): Promise<void> {
  if (!hasDatabase()) return;
  await ensureDatabaseReady();
  const sql = getSql();
  await sql`TRUNCATE TABLE visits RESTART IDENTITY`;
}
