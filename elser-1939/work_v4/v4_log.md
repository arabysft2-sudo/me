# Elser 1939 — v4 (definitive version) build log

**Venue:** GitHub Codespace `codespaces-df86f9` (4 cores, 15 GB RAM, ffmpeg 5.1.9), per araby's standing order «الشغل كله لازم يكون على github».
**Team on this page:** Hadeer (edit lead) · المخرج The Director (creative sign-off) · Reem (independent QC) · Layla (retention) · Maryam (grade/facts) · Nourhan (plates/bug) · Sara (stem/publish) · Noor (narration integrity) · Codes & Tools · Automation · Improvements Research · Workflow Improvement · Quality Support · **Solter (follow-up & encouragement — chases stalls, logs progress shouts; never alters verdicts)**.
**Araby's thanks to the whole team are recorded with gratitude — he is awake and following the finish.**

## Core-hours ledger (Free plan: 120 core-hours/month; box burns 4/wall-hour)

| Stage | Wall (EET) | Elapsed | Core-hours (cum.) |
|---|---|---|---|
| Box boot (this session) | 03:47 | — | 0 |
| Sync complete (MD5-verified) | ~04:10 | 23 min | ~1.5 |
| Smoke test PASS (after 2 generator fixes) | 04:21 | — | ~2.3 |
| Chunk renders (4 parallel) | 04:13→04:33 | 20 min | ~3.1 |
| Concat (stream copy) | 04:33 | seconds | ~3.1 |
| Mux + mobile slices | 04:33→ | running | ~3.3 @ 04:37 |

## Build evidence (coordinator, verified — not summaries)

- **Sync:** ~527 MB rsynced (detached, resumable). MD5 on box == manifest anchors: master `06c4e324…`, stem `93822957…`, grade plan `d9119fbf…`, bug `388ff4d3…`, timing CSV `e03e38e0…`. Assets: 50 files.
- **Generator fix 1:** chunk graphs dropped the overlay prep label → ffmpeg "Cannot find a matching stream for unlabeled input pad 1". Fixed in `build_chunks.py` (prep label re-attached); regenerated on box (fades 1/2/2/2, overlays 6/7/8/7 pre-fix-2 counts).
- **Smoke test #1 (FAILED, caught):** 600 frames / 20.000 s but 51,689 B — every sampled frame flat charcoal (mean luma 24.0, max 24). Bisection: [graded] stage healthy (luma 47.7); fade pair stage flat. Micro-tests on the box's ffmpeg 5.1.9 PROVED the mechanism: `fade=t=out` alone → frame at 2 s is full colour (it HOLDS the colour forever); `fade=t=in` alone → correct (colour before st, picture after). A chained out→in pair therefore blends colour→colour and can never restore the picture — the same defect behind both earlier flat proofs.
- **Generator fix 2:** the 7 T1 dips are no longer main-chain fade pairs; each is a full-opacity charcoal-card overlay with an alpha envelope (in 10f / hold 10f / out 10f), sequenced before its emblem overlay. Regenerated: overlays 7/9/10/9.
- **Smoke test #2 (PASS, coordinator viewed all frames):** 23,814,825 B; 600 frames; 20.000 s. Frame 0.5 s = charcoal + gold ring ~60% swept + red dashed meridian (mean 24.17, max 186); 1.2 s = picture restored (46.56); 10.0 s = graded shot + bug top-right (48.43).
- **Chunks:** 4 parallel renders (PIDs 11889–11892), targets 4544/5575/5390/6442 = 21,951 frames; all completed (chunks.done), sizes 110,462,585 / 166,989,094 / 192,938,032 / 170,655,792 B.
- **Finish pipeline (accelerated):** concat (stream copy) → audio mux ∥ mobile as 4 parallel slices → mobile concat + audio copy. Launched the minute chunks verified — no idle gap.

## OPEN ITEM — +2 frames (coordinator probe, 04:37)

Chunk probes: 4545 / 5575 / 5391 / 6442 = **21,953 frames** (picture 731.7667 s) vs the 21,951 / 731.740 s target. Chunks 1 and 3 each ran +1 frame (the `-t` boundary frame), so the boundary frame is duplicated at seams 1 and 3. The in-flight mux/mobile inherit this and are NOT being killed (guardrail); when they land, the fix runs: stream-copy frame-trim chunks 1/3 to exactly 4544/5390, re-concat (21,951), re-mux, re-encode mobile slices. **All QC gates are judged on the corrected files only.**

## Box tools (.venv_tools)

- Installed: 2026-11-01 (Codes & Tools supporter, via Muse) — single nice -n 10 pip process, detached (setsid nohup, log: work_v4/tools_install.log), PIP_EXIT=0. The 4 v4 ffmpeg chunk renders were running throughout (pgrep -c ffmpeg = 4 before, during and after) and were never paused, killed or reniced.
- Venv: /workspaces/me/elser-1939/.venv_tools (python3 -m venv, Python 3.11.2)
- opencv-python-headless: 5.0.0.93 (cv2.__version__ = 5.0.0, import verified — needed by work_v4/hash_final.py no-repeat audit; scenedetect also pulled opencv-python 5.0.0.93 as a dependency, cv2 imports cleanly)
- pyloudnorm: 0.2.0 (import verified; Meter(48000) construction smoke test OK — team's loudness standard)
- scenedetect: 0.7.2 (scenedetect.__version__ verified — shot-inventory chain)
- ffmpeg-normalize: 1.43.0 (ffmpeg-normalize --version verified)
- Key deps pulled by pip: numpy 2.4.6, scipy 1.17.1, click 8.5.0, tqdm 4.70.1

## Team sign-offs

_(appended below as each mission lands — Director per-chunk sign-off, Reem per-chunk PASS/FAIL, Layla, Maryam, Nourhan, Sara, Noor, supporters, Solter's follow-up summary)_
