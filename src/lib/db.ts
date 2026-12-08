import { neon } from "@neondatabase/serverless";
import { SEED_CHAPTERS } from "@/data/seed-chapters";
import { DEFAULT_SETTINGS } from "@/data/series-roadmap";
import {
  Chapter,
  ChapterStatus,
  CommentRow,
  CommentStatus,
  ReactionCounts,
  ReactionType,
  SiteSettings,
  SubscriberRow,
  VisitRow,
} from "@/types";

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
        is_demo BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    // Migraciones seguras si existía v1
    await sql`ALTER TABLE visits ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE`;
    await sql`ALTER TABLE chapters ADD COLUMN IF NOT EXISTS audio_url TEXT NOT NULL DEFAULT ''`;

    await sql`CREATE INDEX IF NOT EXISTS idx_visits_created_at ON visits(created_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_visits_entrega_num ON visits(entrega_num)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_visits_visitor_id ON visits(visitor_id)`;

    await sql`
      CREATE TABLE IF NOT EXISTS comments (
        id SERIAL PRIMARY KEY,
        entrega_num INTEGER NOT NULL,
        author_name TEXT NOT NULL,
        message TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'aprobado',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_comments_entrega ON comments(entrega_num, created_at DESC)`;

    await sql`
      CREATE TABLE IF NOT EXISTS reactions (
        id SERIAL PRIMARY KEY,
        entrega_num INTEGER NOT NULL,
        visitor_id TEXT NOT NULL,
        reaction_type TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (entrega_num, visitor_id, reaction_type)
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_reactions_entrega ON reactions(entrega_num)`;

    await sql`
      CREATE TABLE IF NOT EXISTS subscribers (
        id SERIAL PRIMARY KEY,
        contact TEXT UNIQUE NOT NULL,
        contact_type TEXT NOT NULL DEFAULT 'email',
        name TEXT NOT NULL DEFAULT '',
        source_entrega INTEGER,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY DEFAULT 1,
        site_title TEXT NOT NULL DEFAULT 'La libreta de Baudilio',
        author_name TEXT NOT NULL DEFAULT 'Moris Polanco',
        schedule_banner TEXT NOT NULL DEFAULT 'Nueva entrega todos los martes a las 8:00 a.m. · Desde el 8 de diciembre',
        whatsapp_number TEXT NOT NULL DEFAULT '',
        whatsapp_group_url TEXT NOT NULL DEFAULT '',
        ga4_id TEXT NOT NULL DEFAULT '',
        store_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        store_title TEXT NOT NULL DEFAULT 'Edición completa y catálogo de Editorial Arjé',
        store_description TEXT NOT NULL DEFAULT 'Explora las obras de Moris Polanco y reserva la edición completa de Baudilio cuando concluya la temporada en el blog.',
        store_url TEXT NOT NULL DEFAULT 'https://payhip.com/EditorialArje',
        store_price TEXT NOT NULL DEFAULT 'US$4.99',
        promo_enabled BOOLEAN NOT NULL DEFAULT FALSE,
        promo_text TEXT NOT NULL DEFAULT 'Estreno de temporada: una entrega nueva cada martes a las 8:00 a.m.',
        admin_pin TEXT NOT NULL DEFAULT '1962',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    // Migraciones seguras en settings si existía v1
    await sql`ALTER TABLE settings ADD COLUMN IF NOT EXISTS whatsapp_group_url TEXT NOT NULL DEFAULT ''`;
    await sql`ALTER TABLE settings ADD COLUMN IF NOT EXISTS ga4_id TEXT NOT NULL DEFAULT ''`;
    await sql`ALTER TABLE settings ADD COLUMN IF NOT EXISTS tts_voice_profile TEXT NOT NULL DEFAULT 'serena_latino'`;
    await sql`ALTER TABLE settings ADD COLUMN IF NOT EXISTS tts_rate REAL NOT NULL DEFAULT 0.96`;

    const defaultPin = (process.env.ADMIN_PIN || DEFAULT_SETTINGS.admin_pin || "1962").trim();
    await sql`
      INSERT INTO settings (
        id, site_title, author_name, schedule_banner, whatsapp_number,
        whatsapp_group_url, ga4_id, store_enabled, store_title, store_description,
        store_url, store_price, promo_enabled, promo_text, admin_pin
      )
      VALUES (
        1,
        ${DEFAULT_SETTINGS.site_title},
        ${DEFAULT_SETTINGS.author_name},
        ${DEFAULT_SETTINGS.schedule_banner},
        ${DEFAULT_SETTINGS.whatsapp_number},
        ${DEFAULT_SETTINGS.whatsapp_group_url},
        ${DEFAULT_SETTINGS.ga4_id},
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
            next_teaser, reading_minutes, audio_url
          )
          VALUES (
            ${ch.entrega_num}, ${ch.book_num}, ${ch.book_title}, ${ch.title},
            ${ch.chapter_label}, ${ch.subtitle}, ${ch.publish_date}, ${ch.status},
            ${ch.epigraph}, ${ch.intro_note}, ${ch.body}, ${ch.quote},
            ${ch.question}, ${ch.next_teaser}, ${ch.reading_minutes}, ${ch.audio_url || ""}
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
    audio_url: String(row.audio_url ?? ""),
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
      next_teaser, reading_minutes, audio_url, updated_at
    )
    VALUES (
      ${ch.entrega_num}, ${ch.book_num || 1}, ${ch.book_title || "Baudilio"},
      ${ch.title}, ${ch.chapter_label || ""}, ${ch.subtitle || ""},
      ${ch.publish_date || ""}, ${status}, ${ch.epigraph || ""},
      ${ch.intro_note || ""}, ${ch.body || ""}, ${ch.quote || ""},
      ${ch.question || ""}, ${ch.next_teaser || ""}, ${readingMinutes}, ${ch.audio_url || ""}, NOW()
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
      audio_url = EXCLUDED.audio_url,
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
    whatsapp_group_url: String(r.whatsapp_group_url ?? ""),
    ga4_id: String(r.ga4_id ?? ""),
    tts_voice_profile:
      r.tts_voice_profile === "relato_pausado" || r.tts_voice_profile === "cronista_firme"
        ? r.tts_voice_profile
        : "serena_latino",
    tts_rate: Number(r.tts_rate ?? 0.96) || 0.96,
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
    admin_pin:
      data.admin_pin && data.admin_pin.trim().length >= 4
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
      whatsapp_group_url = ${merged.whatsapp_group_url || ""},
      ga4_id = ${(merged.ga4_id || "").trim()},
      tts_voice_profile = ${merged.tts_voice_profile || "serena_latino"},
      tts_rate = ${Number(merged.tts_rate) || 0.96},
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

// ==================== COMENTARIOS Y REACCIONES ====================

export async function getPublicEngagement(
  entregaNum: number,
  visitorId?: string
): Promise<{
  comments: CommentRow[];
  reactions: ReactionCounts;
  myReactions: ReactionType[];
}> {
  if (!hasDatabase()) {
    return {
      comments: [],
      reactions: { me_llego: 0, buen_consejo: 0, esperando_martes: 0 },
      myReactions: [],
    };
  }
  await ensureDatabaseReady();
  const sql = getSql();

  const [commentRows, reactionRows, mineRows] = await Promise.all([
    sql`
      SELECT id, entrega_num, author_name, message, status, created_at
      FROM comments
      WHERE entrega_num = ${entregaNum} AND status = 'aprobado'
      ORDER BY created_at DESC
      LIMIT 60
    `,
    sql`
      SELECT reaction_type, COUNT(*)::int AS count
      FROM reactions
      WHERE entrega_num = ${entregaNum}
      GROUP BY reaction_type
    `,
    visitorId
      ? sql`
          SELECT reaction_type
          FROM reactions
          WHERE entrega_num = ${entregaNum} AND visitor_id = ${visitorId}
        `
      : Promise.resolve([]),
  ]);

  const counts: ReactionCounts = {
    me_llego: 0,
    buen_consejo: 0,
    esperando_martes: 0,
  };
  for (const r of reactionRows as Record<string, unknown>[]) {
    const t = String(r.reaction_type) as ReactionType;
    if (t in counts) counts[t] = Number(r.count || 0);
  }

  const myReactions = (mineRows as Record<string, unknown>[])
    .map((r) => String(r.reaction_type) as ReactionType)
    .filter((t) => t === "me_llego" || t === "buen_consejo" || t === "esperando_martes");

  const comments: CommentRow[] = (commentRows as Record<string, unknown>[]).map((r) => ({
    id: Number(r.id),
    entrega_num: Number(r.entrega_num),
    author_name: String(r.author_name),
    message: String(r.message),
    status: r.status === "oculto" ? "oculto" : "aprobado",
    created_at: new Date(String(r.created_at)).toISOString(),
  }));

  return { comments, reactions: counts, myReactions };
}

export async function addComment(
  entregaNum: number,
  authorName: string,
  message: string
): Promise<CommentRow> {
  await ensureDatabaseReady();
  const sql = getSql();
  const rows = await sql`
    INSERT INTO comments (entrega_num, author_name, message, status)
    VALUES (${entregaNum}, ${authorName.trim().slice(0, 80)}, ${message.trim().slice(0, 1000)}, 'aprobado')
    RETURNING *
  `;
  const r = rows[0] as Record<string, unknown>;
  return {
    id: Number(r.id),
    entrega_num: Number(r.entrega_num),
    author_name: String(r.author_name),
    message: String(r.message),
    status: "aprobado",
    created_at: new Date(String(r.created_at)).toISOString(),
  };
}

export async function toggleReaction(
  entregaNum: number,
  visitorId: string,
  reactionType: ReactionType
): Promise<{ active: boolean; reactions: ReactionCounts; myReactions: ReactionType[] }> {
  await ensureDatabaseReady();
  const sql = getSql();
  const existing = await sql`
    SELECT id FROM reactions
    WHERE entrega_num = ${entregaNum}
      AND visitor_id = ${visitorId}
      AND reaction_type = ${reactionType}
    LIMIT 1
  `;

  let active = true;
  if (existing.length > 0) {
    await sql`DELETE FROM reactions WHERE id = ${Number(existing[0].id)}`;
    active = false;
  } else {
    await sql`
      INSERT INTO reactions (entrega_num, visitor_id, reaction_type)
      VALUES (${entregaNum}, ${visitorId}, ${reactionType})
      ON CONFLICT DO NOTHING
    `;
    active = true;
  }

  const state = await getPublicEngagement(entregaNum, visitorId);
  return { active, reactions: state.reactions, myReactions: state.myReactions };
}

export async function getAllCommentsAdmin(): Promise<CommentRow[]> {
  if (!hasDatabase()) return [];
  await ensureDatabaseReady();
  const sql = getSql();
  const rows = await sql`SELECT * FROM comments ORDER BY created_at DESC LIMIT 300`;
  return (rows as Record<string, unknown>[]).map((r) => ({
    id: Number(r.id),
    entrega_num: Number(r.entrega_num),
    author_name: String(r.author_name),
    message: String(r.message),
    status: r.status === "oculto" ? "oculto" : "aprobado",
    created_at: new Date(String(r.created_at)).toISOString(),
  }));
}

export async function updateCommentStatus(id: number, status: CommentStatus): Promise<void> {
  await ensureDatabaseReady();
  const sql = getSql();
  await sql`UPDATE comments SET status = ${status} WHERE id = ${id}`;
}

export async function deleteComment(id: number): Promise<void> {
  await ensureDatabaseReady();
  const sql = getSql();
  await sql`DELETE FROM comments WHERE id = ${id}`;
}

// ==================== SUSCRIPTORES ====================

export async function addSubscriber(
  contact: string,
  contactType: "email" | "whatsapp",
  name: string,
  sourceEntrega: number | null
): Promise<{ alreadyExists: boolean }> {
  await ensureDatabaseReady();
  const sql = getSql();
  const cleanContact = contact.trim().toLowerCase().slice(0, 120);
  const existing = await sql`SELECT id FROM subscribers WHERE contact = ${cleanContact} LIMIT 1`;
  if (existing.length > 0) {
    return { alreadyExists: true };
  }
  await sql`
    INSERT INTO subscribers (contact, contact_type, name, source_entrega)
    VALUES (${cleanContact}, ${contactType}, ${name.trim().slice(0, 80)}, ${sourceEntrega})
    ON CONFLICT (contact) DO NOTHING
  `;
  return { alreadyExists: false };
}

export async function getAllSubscribersAdmin(): Promise<SubscriberRow[]> {
  if (!hasDatabase()) return [];
  await ensureDatabaseReady();
  const sql = getSql();
  const rows = await sql`SELECT * FROM subscribers ORDER BY created_at DESC LIMIT 1000`;
  return (rows as Record<string, unknown>[]).map((r) => ({
    id: Number(r.id),
    contact: String(r.contact),
    contact_type: r.contact_type === "whatsapp" ? "whatsapp" : "email",
    name: String(r.name ?? ""),
    source_entrega:
      r.source_entrega !== null && r.source_entrega !== undefined
        ? Number(r.source_entrega)
        : null,
    created_at: new Date(String(r.created_at)).toISOString(),
  }));
}

export async function deleteSubscriber(id: number): Promise<void> {
  await ensureDatabaseReady();
  const sql = getSql();
  await sql`DELETE FROM subscribers WHERE id = ${id}`;
}

export async function getEngagementSummaryCounts(): Promise<{
  totalComments: number;
  totalReactions: number;
  totalSubscribers: number;
}> {
  if (!hasDatabase()) {
    return { totalComments: 0, totalReactions: 0, totalSubscribers: 0 };
  }
  await ensureDatabaseReady();
  const sql = getSql();
  const [cRows, rRows, sRows] = await Promise.all([
    sql`SELECT COUNT(*)::int AS count FROM comments`,
    sql`SELECT COUNT(*)::int AS count FROM reactions`,
    sql`SELECT COUNT(*)::int AS count FROM subscribers`,
  ]);
  return {
    totalComments: Number(cRows[0]?.count ?? 0),
    totalReactions: Number(rRows[0]?.count ?? 0),
    totalSubscribers: Number(sRows[0]?.count ?? 0),
  };
}

// ==================== ANALÍTICA Y DATOS DE PRUEBA ====================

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
      clicked_share, clicked_buy, clicked_reply, is_demo,
      created_at, last_seen_at
    )
    VALUES (
      ${payload.session_id}, ${payload.visitor_id}, ${payload.entrega_num}, ${payload.page_path},
      ${payload.utm_source}, ${payload.utm_medium}, ${payload.utm_campaign}, ${payload.referrer},
      ${payload.country}, ${payload.city}, ${payload.timezone}, ${payload.device}, ${payload.os}, ${payload.browser},
      ${duration}, ${scroll}, ${completed},
      ${payload.clicked_share}, ${payload.clicked_buy}, ${payload.clicked_reply}, FALSE,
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

  const hasEntregaFilter = entregaNum !== null && entregaNum !== undefined && !Number.isNaN(entregaNum);
  let rows: Record<string, unknown>[];
  if (range === "today") {
    rows = hasEntregaFilter
      ? ((await sql`SELECT * FROM visits WHERE created_at >= NOW() - INTERVAL '24 hours' AND entrega_num = ${entregaNum} ORDER BY created_at DESC LIMIT 2000`) as Record<string, unknown>[])
      : ((await sql`SELECT * FROM visits WHERE created_at >= NOW() - INTERVAL '24 hours' ORDER BY created_at DESC LIMIT 2000`) as Record<string, unknown>[]);
  } else if (range === "7d") {
    rows = hasEntregaFilter
      ? ((await sql`SELECT * FROM visits WHERE created_at >= NOW() - INTERVAL '7 days' AND entrega_num = ${entregaNum} ORDER BY created_at DESC LIMIT 5000`) as Record<string, unknown>[])
      : ((await sql`SELECT * FROM visits WHERE created_at >= NOW() - INTERVAL '7 days' ORDER BY created_at DESC LIMIT 5000`) as Record<string, unknown>[]);
  } else if (range === "30d") {
    rows = hasEntregaFilter
      ? ((await sql`SELECT * FROM visits WHERE created_at >= NOW() - INTERVAL '30 days' AND entrega_num = ${entregaNum} ORDER BY created_at DESC LIMIT 10000`) as Record<string, unknown>[])
      : ((await sql`SELECT * FROM visits WHERE created_at >= NOW() - INTERVAL '30 days' ORDER BY created_at DESC LIMIT 10000`) as Record<string, unknown>[]);
  } else {
    rows = hasEntregaFilter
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
    is_demo: Boolean(r.is_demo),
    created_at: new Date(String(r.created_at)).toISOString(),
    last_seen_at: new Date(String(r.last_seen_at)).toISOString(),
  }));
}

export async function seedDemoVisits(): Promise<number> {
  if (!hasDatabase()) return 0;
  await ensureDatabaseReady();
  const sql = getSql();

  // Limpia demos previos para no duplicar
  await sql`DELETE FROM visits WHERE is_demo = TRUE`;

  const samples = [
    { daysAgo: 0, src: "whatsapp", med: "primos", camp: "entrega1", city: "Asunción Mita", country: "GT", dev: "Móvil", os: "Android", dur: 295, scroll: 100, share: true, buy: false, reply: true },
    { daysAgo: 0, src: "whatsapp", med: "primos", camp: "entrega1", city: "Ciudad de Guatemala", country: "GT", dev: "Móvil", os: "iOS", dur: 340, scroll: 96, share: true, buy: true, reply: false },
    { daysAgo: 0, src: "whatsapp", med: "primos", camp: "entrega1", city: "Jutiapa", country: "GT", dev: "Móvil", os: "Android", dur: 210, scroll: 88, share: false, buy: false, reply: true },
    { daysAgo: 0, src: "whatsapp", med: "primos", camp: "entrega1", city: "Los Ángeles", country: "US", dev: "Móvil", os: "iOS", dur: 410, scroll: 100, share: true, buy: true, reply: true },
    { daysAgo: 0, src: "whatsapp", med: "estado", camp: "entrega1", city: "Antigua Guatemala", country: "GT", dev: "Móvil", os: "Android", dur: 180, scroll: 72, share: false, buy: false, reply: false },
    { daysAgo: 0, src: "whatsapp", med: "amigos", camp: "entrega1", city: "Ciudad de Guatemala", country: "GT", dev: "Escritorio", os: "Windows", dur: 315, scroll: 94, share: false, buy: true, reply: false },
    { daysAgo: 0, src: "whatsapp", med: "exalumnos", camp: "entrega1", city: "Ciudad de Guatemala", country: "GT", dev: "Escritorio", os: "macOS", dur: 265, scroll: 90, share: true, buy: false, reply: false },
    { daysAgo: 1, src: "whatsapp", med: "primos", camp: "entrega1", city: "Asunción Mita", country: "GT", dev: "Móvil", os: "Android", dur: 245, scroll: 92, share: false, buy: false, reply: false },
    { daysAgo: 1, src: "whatsapp", med: "familia", camp: "entrega1", city: "Lancaster", country: "US", dev: "Móvil", os: "iOS", dur: 380, scroll: 100, share: true, buy: false, reply: true },
    { daysAgo: 2, src: "whatsapp", med: "amigos", camp: "entrega1", city: "Quetzaltenango", country: "GT", dev: "Móvil", os: "Android", dur: 190, scroll: 85, share: false, buy: false, reply: false },
    { daysAgo: 3, src: "whatsapp", med: "estado", camp: "entrega1", city: "San Salvador", country: "SV", dev: "Móvil", os: "Android", dur: 225, scroll: 88, share: true, buy: false, reply: false },
    { daysAgo: 4, src: "", med: "", camp: "", city: "Ciudad de México", country: "MX", dev: "Escritorio", os: "Windows", dur: 145, scroll: 64, share: false, buy: false, reply: false },
    { daysAgo: 5, src: "whatsapp", med: "exalumnos", camp: "entrega1", city: "Madrid", country: "ES", dev: "Tablet", os: "iOS", dur: 310, scroll: 95, share: false, buy: true, reply: false },
    { daysAgo: 7, src: "whatsapp", med: "primos", camp: "entrega1", city: "Asunción Mita", country: "GT", dev: "Móvil", os: "Android", dur: 270, scroll: 100, share: true, buy: false, reply: true },
    { daysAgo: 7, src: "whatsapp", med: "primos", camp: "entrega1", city: "Ciudad de Guatemala", country: "GT", dev: "Móvil", os: "iOS", dur: 300, scroll: 95, share: false, buy: false, reply: false },
    { daysAgo: 7, src: "whatsapp", med: "amigos", camp: "entrega1", city: "Ciudad de Guatemala", country: "GT", dev: "Móvil", os: "Android", dur: 215, scroll: 86, share: false, buy: false, reply: false },
    { daysAgo: 7, src: "whatsapp", med: "estado", camp: "entrega1", city: "Jutiapa", country: "GT", dev: "Móvil", os: "Android", dur: 165, scroll: 70, share: false, buy: false, reply: false },
    { daysAgo: 7, src: "whatsapp", med: "familia", camp: "entrega1", city: "Houston", country: "US", dev: "Móvil", os: "iOS", dur: 350, scroll: 100, share: true, buy: true, reply: false },
    { daysAgo: 9, src: "", med: "", camp: "", city: "Bogotá", country: "CO", dev: "Escritorio", os: "Windows", dur: 195, scroll: 80, share: false, buy: false, reply: false },
    { daysAgo: 11, src: "whatsapp", med: "amigos", camp: "entrega1", city: "Ciudad de Guatemala", country: "GT", dev: "Escritorio", os: "macOS", dur: 280, scroll: 92, share: false, buy: false, reply: false },
  ];

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const sid = `demo_session_${i}_${Date.now()}`;
    const vid = `demo_visitor_${i % 15}`;
    const created = new Date(Date.now() - s.daysAgo * 86400 * 1000 - i * 1800 * 1000).toISOString();
    await sql`
      INSERT INTO visits (
        session_id, visitor_id, entrega_num, page_path,
        utm_source, utm_medium, utm_campaign, referrer,
        country, city, timezone, device, os, browser,
        duration_sec, max_scroll, completed,
        clicked_share, clicked_buy, clicked_reply, is_demo,
        created_at, last_seen_at
      )
      VALUES (
        ${sid}, ${vid}, 1, '/entrega/1',
        ${s.src}, ${s.med}, ${s.camp}, ${s.src ? "WhatsApp" : "Directo / WhatsApp"},
        ${s.country}, ${s.city}, 'America/Guatemala', ${s.dev}, ${s.os}, 'Chrome',
        ${s.dur}, ${s.scroll}, ${s.scroll >= 85},
        ${s.share}, ${s.buy}, ${s.reply}, TRUE,
        ${created}::timestamptz, ${created}::timestamptz
      )
    `;
  }
  return samples.length;
}

export async function clearVisits(scope: "demo" | "all"): Promise<void> {
  if (!hasDatabase()) return;
  await ensureDatabaseReady();
  const sql = getSql();
  if (scope === "demo") {
    await sql`DELETE FROM visits WHERE is_demo = TRUE`;
  } else {
    await sql`TRUNCATE TABLE visits RESTART IDENTITY`;
  }
}
