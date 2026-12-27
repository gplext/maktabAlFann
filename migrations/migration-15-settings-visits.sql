-- Site settings (how many sold works are shown) and visitor statistics.
-- The server also applies this on start-up (artifacts/api-server/src/lib/settings.ts).
CREATE TABLE IF NOT EXISTS site_settings (
  key text PRIMARY KEY,
  value integer NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS site_visits (
  day date NOT NULL,
  visitor text NOT NULL,           -- a code that changes every day; no address or name is kept
  path text NOT NULL,
  source text NOT NULL DEFAULT '',
  device text NOT NULL DEFAULT '',
  views integer NOT NULL DEFAULT 1,
  PRIMARY KEY (day, visitor, path)
);
