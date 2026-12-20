# Shop: Services and AI Art

- 2 service entries (Printing Services, Framing Services) for the Shop's **Services** tab (price 0 = quote on enquiry).
- 8 **AI Art** pieces, generated with code by Claude (generative digital art), sold as canvas prints. Prices and sizes are made up — change them in Admin → Shop.

Local:
    node tools/data-intake/import-shop.mjs seed/shop-extra --apply --prune
Live (Coolify → app → Terminal):
    node tools/data-intake/import-shop.mjs seed/shop-extra --apply --prune --allow-remote

`--prune` deletes shop items this tool added earlier that are no longer in shop-items.json.
