-- La aplicación crea y puebla estas tablas automáticamente en la primera petición.
-- Este archivo se incluye únicamente como referencia o si deseas ejecutarlo manualmente en Neon.

CREATE TABLE IF NOT EXISTS chapters (
  id SERIAL PRIMARY KEY,
  entrega_num INTEGER UNIQUE NOT NULL,
  book_num INTEGER NOT NULL DEFAULT 1,
  book_title TEXT NOT NULL DEFAULT 'Baudilio',
  title TEXT NOT NULL,
  chapter_label TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  publish_date TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'proximamente', -- 'publicada' | 'proximamente'
  epigraph TEXT NOT NULL DEFAULT '',
  intro_note TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  quote TEXT NOT NULL DEFAULT '',
  question TEXT NOT NULL DEFAULT '',
  next_teaser TEXT NOT NULL DEFAULT '',
  reading_minutes INTEGER NOT NULL DEFAULT 6,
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_visits_created_at ON visits(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_visits_entrega_num ON visits(entrega_num);
CREATE INDEX IF NOT EXISTS idx_visits_visitor_id ON visits(visitor_id);

CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  site_title TEXT NOT NULL DEFAULT 'La libreta de Baudilio',
  author_name TEXT NOT NULL DEFAULT 'Moris Polanco',
  schedule_banner TEXT NOT NULL DEFAULT 'Nueva entrega todos los martes a las 8:00 a.m. · Desde el 8 de diciembre',
  whatsapp_number TEXT NOT NULL DEFAULT '',
  store_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  store_title TEXT NOT NULL DEFAULT 'Edición completa y libros de Editorial Arjé',
  store_description TEXT NOT NULL DEFAULT '¿Prefieres leer sin esperar al martes o conocer los demás libros de Moris Polanco? Visita el catálogo de Editorial Arjé.',
  store_url TEXT NOT NULL DEFAULT 'https://payhip.com/EditorialArje',
  store_price TEXT NOT NULL DEFAULT 'US$4.99',
  promo_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  promo_text TEXT NOT NULL DEFAULT 'Edición digital de lanzamiento disponible muy pronto',
  admin_pin TEXT NOT NULL DEFAULT '1962',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
