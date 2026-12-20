# Maktaba Al-Fann gallery collection and shop reproductions

- `galleries.json`: the "Maktaba Al-Fann" gallery, which holds all 6 paintings and their artists.
- `artists.json`: Salman Farooqi, Mansur Aye and Ahmed Ali (signatures confirmed by the owner), plus "Maktaba Al-Fann Collection" for the 3 unsigned/illegible works.
- `artworks.json`: 6 paintings (the 10 gallery photos show 6 paintings), cropped out of their frames (`images/`).
- `shop-items.json`: 2 reproductions for the Shop ("Reproductions" type).

Prices and sizes are MADE UP (listed in `madeUpFields`). Replace them with real values before relying on them.

Local:
    node tools/data-intake/import.mjs seed/maktaba-collection --batch maktaba-collection --apply --create-lookups
    node tools/data-intake/import-shop.mjs seed/maktaba-collection --apply

Live (Coolify → app → Terminal): the same commands with `--allow-remote --allow-made-up` added (import-shop: `--allow-remote`).
