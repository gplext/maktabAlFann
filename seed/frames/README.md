# Frames from our own photos

8 frames cut out of the photos in `maktaba-All-Fann-pics` (frames in the gallery). Each `images/*.webp` is the frame
alone (no painting): a straight piece of the real moulding, mitred at the corners, with an empty centre.
The site draws any artwork inside it — Shop → Services → Frames, the frame picker on artwork pages, the cart,
"View framed in 3D", and the 3D museum.

- `faceWidthMm` (moulding width), `depthMm` and the prices are estimates from the photos — change them in Admin → Frames.
- `mount`: none | white | cream (50 mm). `glass`: true | false. `stock`: how many (1 each now).

Local:
    node tools/data-intake/import-frames.mjs seed/frames --apply
Live (Coolify → app → Terminal):
    node tools/data-intake/import-frames.mjs seed/frames --apply --allow-remote

Re-running updates the same frames (matched by key in data_import_keys, entity "frames").

## Adding more frames (up to 100+)

1. Put the frame picture in `images/` as WebP or PNG: the frame alone, square, transparent centre, the moulding
   taking 15% of each side, mitred corners (the 8 here are examples — about 10–60 KB each).
2. Add an entry to `frames.json` (key, name, description, texture, faceWidthMm, depthMm, profileShape, colourHex, mount, glass, price, active).
3. Run the import again. Artwork pages show 6 frames; the 3D view lists all of them with search and filters
   (colour from the name — gold, silver, black, white, wood — width from faceWidthMm, "with mount").
