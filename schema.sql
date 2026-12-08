-- La aplicación crea y actualiza estas tablas automáticamente en la primera petición.
-- Este archivo se incluye como referencia o por si deseas ejecutarlo manualmente en Neon.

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
  audio_url TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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
);

CREATE INDEX IF NOT EXISTS idx_visits_created_at ON visits(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_visits_entrega_num ON visits(entrega_num);
CREATE INDEX IF NOT EXISTS idx_visits_visitor_id ON visits(visitor_id);

CREATE TABLE IF NOT EXISTS comments (
  id SERIAL PRIMARY KEY,
  entrega_num INTEGER NOT NULL,
  author_name TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'aprobado', -- 'aprobado' | 'oculto'
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_comments_entrega ON comments(entrega_num, created_at DESC);

CREATE TABLE IF NOT EXISTS reactions (
  id SERIAL PRIMARY KEY,
  entrega_num INTEGER NOT NULL,
  visitor_id TEXT NOT NULL,
  reaction_type TEXT NOT NULL, -- 'me_llego' | 'buen_consejo' | 'esperando_martes'
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (entrega_num, visitor_id, reaction_type)
);

CREATE INDEX IF NOT EXISTS idx_reactions_entrega ON reactions(entrega_num);

CREATE TABLE IF NOT EXISTS subscribers (
  id SERIAL PRIMARY KEY,
  contact TEXT UNIQUE NOT NULL,
  contact_type TEXT NOT NULL DEFAULT 'email', -- 'email' | 'whatsapp'
  name TEXT NOT NULL DEFAULT '',
  source_entrega INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  site_title TEXT NOT NULL DEFAULT 'La libreta de Baudilio',
  author_name TEXT NOT NULL DEFAULT 'Moris Polanco',
  schedule_banner TEXT NOT NULL DEFAULT 'Nueva entrega todos los martes a las 8:00 a.m. · Desde el 8 de diciembre',
  whatsapp_number TEXT NOT NULL DEFAULT '',
  whatsapp_group_url TEXT NOT NULL DEFAULT '',
  ga4_id TEXT NOT NULL DEFAULT '',
  store_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  store_title TEXT NOT NULL DEFAULT 'Catálogo de Editorial Arjé',
  store_description TEXT NOT NULL DEFAULT 'Explora las obras de Moris Polanco y reserva la edición completa de Baudilio cuando concluya la temporada en el blog.',
  store_url TEXT NOT NULL DEFAULT 'https://payhip.com/EditorialArje',
  store_price TEXT NOT NULL DEFAULT 'US$4.99',
  promo_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  promo_text TEXT NOT NULL DEFAULT 'Estreno de temporada: una entrega nueva cada martes a las 8:00 a.m.',
  tts_voice_profile TEXT NOT NULL DEFAULT 'serena_latino',
  tts_rate REAL NOT NULL DEFAULT 0.96,
  admin_pin TEXT NOT NULL DEFAULT '1962',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
