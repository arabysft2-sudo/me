# Elser 1939 v4 — Codespace sync manifest (2026-11-01, 03:51 EET order)

Venue: GitHub Codespace, project at `/workspaces/me/elser-1939/` — mirror the
relative layout below exactly. Local rendering is HELD (araby's order:
«الشغل كله لازم يكون على github»). ffmpeg count on the local VM: 0.

## Files to sync (local path → same relative path on the box)

| File | Bytes | Purpose |
|---|---|---|
| `exports/elser_1939_final_v3.mp4` | 371,800,238 | v3 master — picture source + untouched narration stem |
| `exports/sentence_timing.csv` | 10,149 | master sentence timings (QC reference) |
| `exports/assembly_shotlist.md` | 23,048 | beat map (log reference) |
| `work_transitions/transitions_filter.txt` | (in dir total) | transition family fragment (28 cues) |
| `work_transitions/transitions_sfx_stem.wav` | 140,494,124 | pause-only SFX stem (the ONE authorised audio addition) |
| `work_transitions/assets/` (36 PNGs) | 842,216 | act_emblem_%02d ×30 frames, page_edge_%02d ×6, charcoal_card.png |
| `work_transitions/INTEGRATION.md`, `transitions_cues.json`, `boundaries.json`, `pauses.json`, `STEM_VERIFICATION.md`, `TRANSITIONS.md` | small | integration contract + cue/pause evidence |
| `work_transitions/scripts/` | 19,419 | fragment generator (reference) |
| `work_v4/build_chunks.py` | ~9,500 | **chunk build generator (validated locally: 7 fades + 28 overlays distributed, frames sum 21,951)** |
| `work_v4/chunks/` (`graph1-4.txt`, `run_chunks.sh`, `run_finish.sh`) | small | pre-generated locally; REGENERATE on the box with the box BASE (below) |
| `work_v4/grade_plan_full.json` | 11,346 | per-shot grade plan (54 shots, Sample-4 recipe) |
| `work_v4/shots_full.json` / `shots_full.csv` | 3,185 / 2,271 | PySceneDetect inventory (54 shots) |
| `work_v4/emblem_bug.png` | 310,002 | extracted channel bug (verified over dark + bright frames) |
| `work_v4/build_v4.py` | 5,203 | monolithic build (reference only — do NOT run; superseded by chunks) |
| `work_v4/measure_plan.py` | 4,397 | plan regenerator (only if grade plan is lost) |
| `work_v4/qc_v4.py` | 5,158 | QC battery: probes, full decodes, loudness, stem-diff, after-stats, frame grabs |
| `work_v4/qc_join_audit.py` | 1,802 | 37-point join audit |
| `work_v4/hash_final.py` | 1,567 | whole-film aHash no-repeat re-audit (needs cv2 — see deps) |
| `work_sample4/sample4_log.md` | 16,256 | the adopted recipe (reference) |
| `../english-documentary-channel/branding/redrawn_emblem_official.jpg` → `branding/redrawn_emblem_official.jpg` | 234,914 | official emblem source (bug already extracted; provenance) |

Total ≈ 527 MB (dominated by the v3 master + the stem WAV).
NOT to sync: `work_v4/frames/`, `work_v4/*.log`, `work_v4/filtergraph_full.txt`
(monolithic graph, obsolete), any `picture_v4.mp4` stub (deleted locally).

## Launch sequence on the box (when Muse gives the order)

1. `pgrep ffmpeg` → must be 0 (ONE-BUILD RULE: never launch over a live build).
2. `cd /workspaces/me/elser-1939 && python3 work_v4/build_chunks.py /workspaces/me/elser-1939`
   (regenerates graphs + runners with box paths; prints the per-chunk summary —
   expect fades 1/2/2/2 and overlays 6/7/8/7 across chunks 1–4).
3. `bash work_v4/chunks/run_chunks.sh` — 4 parallel renders, one per core
   (`-threads 1 -filter_threads 1` each), PIDs in `work_v4/chunks/pids.txt`,
   live progress in `work_v4/chunks/progress{1..4}.txt` (frame=/out_time=),
   per-chunk stderr in `chunk{1..4}.log`. Chunk frame targets:
   4544 / 5575 / 5390 / 6442 (sum 21,951).
4. Verify all 4 chunk probes (durations 151.4667 / 185.8333 / 179.6667 /
   214.7333 s), then `bash work_v4/chunks/run_finish.sh` — concat (stream
   copy) → `work_v4/picture_v4.mp4` (expect 21,951 frames), audio mux
   (v3 master + stem, amix, loudnorm −14/−1.0/LRA 11, AAC 192k 96 kHz,
   faststart) → `exports/elser_1939_final_v4.mp4`, mobile (Main, 5550k)
   → `exports/elser_1939_final_mobile_v4.mp4`.
5. QC on the box: `python3 work_v4/qc_v4.py` (results →
   `work_v4/qc/qc_results.txt`; frames → `work_v4/frames/final/`), then the
   aHash audit. Frame-verify the ACTUAL finals (flat-charcoal lesson):
   dip midpoints 151.96 + 474.45 (charcoal + gold ring + red dash),
   152.60 (full brightness restored), closing still ~725 s, gold card
   ~730.5 s (no bug), one bug-visible frame.
6. Chat preview (≤15 MB) cut from the final: 593–653 s, 720p,
   `-b:v 1150k -maxrate 1250k -bufsize 2500k`, AAC 96k, faststart →
   `~/workspace/your_files/elser_v4_preview_mid.mp4` (on whichever machine
   holds the verified final).

## Dependencies on the box

- ffmpeg with libx264 + loudnorm (used for v1 assembly ✓).
- python3 + numpy for qc_v4.py.
- cv2 ONLY for hash_final.py: if absent, `pip install opencv-python-headless`
  in a venv, or run the hash audit locally after the final is transferred back.
- PySceneDetect NOT needed on the box (inventory + plan already computed).

## Status at manifest time

- Local VM: all renders killed/discarded per Muse 03:49 EET; ffmpeg = 0;
  nothing launched since. The 48-byte corrupt `picture_v4.mp4` was deleted.
- Codespace: ASLEEP (probed 03:51 EET); only araby can wake it.
- Awaiting: wake confirmation + sync completion → launch order from Muse.

## Takeover verification — NEW coordinator (2026-11-01, ~03:55 EET)

Independently re-verified from disk (not from the previous coordinator's
claims):

- **Correction to the table above:** `work_transitions/assets/` holds
  **46 PNGs** (act_emblem_00..29 ×30, **page_edge_00..14 ×15**, charcoal_card
  ×1) + 4 SFX WAVs = 50 files, 842,216 B total (byte total was right; the
  "36 PNGs / page_edge ×6" line was wrong). Sync copies the whole directory,
  so nothing is missing.
- **Checksums (md5) — verify on the box after sync:**
  - `exports/elser_1939_final_v3.mp4` 06c4e3244ff7402dab809393edb15dda
    (371,800,238 B; ffprobe: H.264 1920×1080 @30, AAC 96 kHz, **731.740 s**)
  - `work_transitions/transitions_sfx_stem.wav`
    93822957592f9cd5f4d7722ca0a1a410 (PCM 48 kHz stereo, 731.740 s)
  - `work_v4/grade_plan_full.json` d9119fbfc4682d064ce0aeacf603799f
  - `work_v4/emblem_bug.png` 388ff4d3a349d5e862ca2240203b3d75 (480×480 RGBA;
    graph scales to 120×120 at 40 %)
  - `exports/sentence_timing.csv` e03e38e01ab04d2fa68e650a258a665d
    (header + 61 sentences)
- **Grade plan:** 54 shots, frames 0..21,951 contiguous, no gaps/overlaps.
- **Chunk boundaries sit in measured pauses** (pauses.json, all
  `speech_free: true`): 151.46–152.46 (peak −29.2 dBFS) → chunk 1|2;
  337.29–338.29 (peak −31.2 dBFS) → chunk 2|3; 516.96–517.46
  (peak −32.91 dBFS) → chunk 3|4.
- **Fragment arithmetic re-derived from `transitions_filter.txt`:**
  7 T1 fade pairs (46.27 / 151.47 / 233.93 / 337.30 / 473.93 / 579.17 /
  648.77) + 28 overlay units (7 emblem + 2 page + 17 T2 cards + 2 T4 cards).
  Per chunk: fades **1/2/2/2**, transition overlays **6/7/8/7** — matches the
  generator's expected summary. Every T1 window lies wholly inside one
  chunk, so no dip straddles a concat seam.
- **Chunk graphs (static validation):** graph1–4 all terminate in `[cto1]`;
  overlay counts 7/8/9/8 (= transitions + bug); fade-filter counts
  12/12/16/12 (T1 pairs ×2 + card alpha fades ×2); shot trims 14/16/11/16
  (= shots intersecting each chunk). Chunk-4 bug-off window local
  201.9663–214.7733 s = global 718.933–731.740 (closing shot) ✓.
- **QC battery present:** `qc_v4.py` (probes, faststart, full decode ×2,
  loudness, join audit, stem-in-mix diff, after-stats, frame grabs at
  40.7 / 151.96 / 152.60 / 247.6 / 366 / 474.45 / 512.4 / 557.4 / 725 /
  730.5), `qc_join_audit.py` (the exact 37 points), `hash_final.py`
  (whole-film aHash no-repeat, needs cv2). NOTE: `qc_v4.py` and
  `hash_final.py` hardcode the LOCAL base path — on the box run them with
  BASE rewritten to `/workspaces/me/elser-1939` (one sed), or run after
  pull-back. Luma stats + visual check of grabbed frames are the
  coordinator's own step (flat-charcoal lesson).
- **Local state at takeover:** `pgrep ffmpeg` = NONE; no renders running;
  nothing launched locally.

## Launch sequence — coordinator's amendment (step 0 added)

0. **Smoke test before the full launch (NEW):** the chunk graphs have never
   been rendered end-to-end (the only rendered proof used a different
   segment-concat method). On the box, first render chunk 2 with
   `-t 20` to a throwaway file (contains the 151.47 T1 dip at its head:
   dip midpoint ≈ local 0.5 s, restored picture ≈ 1.2 s, graded shot +
   bug at 10 s). Frame-grab those three moments, check luma stats AND
   view them. Only if all three are correct, delete the throwaway and
   proceed to step 2 of the original sequence (the 4 parallel renders,
   launched detached per RUNBOOK_CODESPACE.md §2, with progress
   heartbeats). If the smoke test shows flat/missing picture, STOP and
   report — do not burn box hours on the full renders.
