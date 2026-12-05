# Wing v2 — the round crack-stop hole (Egyptian-Arabic Short)

Built new on the style-short kit (Remotion 4.0.530 + three.js), house style per CHANNEL_PRODUCTION_BIBLE / PRODUCTION_FILE_33.
Composition `Wing2`, 1080x1920, 30 fps, floor(63.11 x 30) = 1893 frames (0..1892), the narration's own length.
Nothing is reused from `wing-crack-hole/` (only the shared engine of the kit).

- `SHOTLIST.md`: the 38 shots, cut on the word times (Bible §13 template) + the §12 checklist result.
- `src/films/wing2/world.ts`: the sets (apron, plane, wing with crack and holes, gauge, licence, tag, welded wing,
  whiteboard, chip bag; the wind tunnel with fan, speed screen and the two test wings).
- `src/films/wing2/film.ts`: the shots, word-timed from `words.json` (from Araby's timestamp file).
- `src/films/wing2/index.ts`: captions (Cairo Black, white, thin black outline, no box, 70% from top, per word,
  numbers as digits: 40,000 / 1,000,000).
- `scripts/wing2_sfx.py`: synthesised light SFX under the untouched voice -> `public/wing2/mix.wav` (no music).
- Render: `.github/workflows/wing-v2-render.yml` (20 parallel slices, `--gl=swangle`, assemble -> artifact `final-video`).

Stills: `GL=swangle node scripts/stills.mjs 0 1892 --id Wing2 --out out/stills`.
The last shot match-cuts into the first (same camera, same pose, the holes not yet drilled): the voice ends on "ساعة ما"
and loops into "شاف شرخ".
