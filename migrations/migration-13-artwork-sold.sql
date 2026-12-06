-- Marks an artwork as sold when it was sold outside the site's own orders
-- (imported as sold, or ticked "Sold" in Admin). The site then shows it as Sold.
-- (The API also adds this column on start-up, so running this file is optional.)
BEGIN;
ALTER TABLE artworks ADD COLUMN IF NOT EXISTS is_sold boolean NOT NULL DEFAULT false;
COMMIT;
