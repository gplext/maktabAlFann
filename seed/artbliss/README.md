# Art Bliss Gallery catalogue

Artists, artworks and the gallery from artblissgallery.com (imported with the owner's permission), in the
`tools/data-intake` format. Titles, biographies and sizes were cleaned up; see the build notes in the project history.

- `home-carousel.txt` — the 10 paintings in the home page carousel (all available, all wide enough for it).
- `sold-showcase.txt` — the 15 sold works still shown on the site; other sold work is hidden from the lists.

Load it on the live site from Coolify → the app → Terminal:

    node tools/data-intake/import.mjs seed/artbliss --batch artbliss-v1 --create-lookups --allow-remote --apply
    node tools/data-intake/set-carousel.mjs --carousel home-hero --batch artbliss-v1 --keys-file seed/artbliss/home-carousel.txt --allow-remote --apply

- `descriptions.json` — long descriptions written from the pictures, one for every work shown on the site.
- `artist-biographies.json` — the artists' biographies, saved by the same command.

  Save both without a full import:

      node tools/data-intake/set-descriptions.mjs seed/artbliss --batch artbliss-v1,maktaba-collection --allow-remote --apply
