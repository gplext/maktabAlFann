-- Sold artworks are hidden from the public lists, except the ones marked show_when_sold
-- (a small showcase of the gallery's best sold pieces). Ticked in Admin, or set by the importer.
-- (The API also adds this column on start-up, so running this file is optional.)
BEGIN;
ALTER TABLE artworks ADD COLUMN IF NOT EXISTS show_when_sold boolean NOT NULL DEFAULT false;
COMMIT;
