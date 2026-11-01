# Elser 1939 v4 — Layla's Retention Audit & Final Verdict (Phase 2)

**Role:** ليلى (Layla), Viral & Retention Director — Redrawn
**Companion document:** `layla_dip_risk_map.md` (Phase 1 — the beat-by-beat
dip-risk map this audit verifies against the actual file)
**Status at first writing (2026-11-01, ~04:11 EET):**
**⏳ PHASE 2 PENDING — THE FINAL IS NOT LOCAL YET.**
`exports/elser_1939_final_v4.mp4` does not exist on this machine (checked
04:07 and again ≈04:14 EET; no `*v4*.mp4` anywhere in the project tree).
The v4 build runs on the Codespace per araby's standing order; the file
has not been pulled back. **Nothing in the verification section below has
been executed or pre-claimed.** The moment the file lands and its size is
stable across two checks 3 minutes apart, this report is completed in
place: frames viewed, duration confirmed, verdict issued.

---

## 1 · Verification protocol (to execute on the pulled-back final)

Precondition: file present at `exports/elser_1939_final_v4.mp4`; byte size
identical across two `stat` checks 3 min apart (a still-growing file is
not audited).

| # | Check | Pass condition |
|---|---|---|
| V1 | Duration (ffprobe) | **731.740 s** exactly (21,951 frames @ 30 fps) — narration uncut, no timeline shift from the transition package |
| V2 | T1 dip midpoint frames @ **46.78 / 151.96 / 234.45 / 337.79 / 474.45 / 579.68 / 649.27** (film s) — *viewed*, not just probed | Charcoal frame (≈0x191919), complete gold ring, red dashed meridian centred; channel bug dipped *with* the picture (transitions sit after the bug in the graph) |
| V3 | Restoration frame @ 152.60 (100 ms after the Act-2 pause) | Incoming shot at full brightness, no emblem residue |
| V4 | Known-risk beat frames — *viewed*: B03 black ≈27.00 (number plates only) · B10 ≈109.00 · B19 ≈202.00 · **B24 black zone ≈252.00** · B38/B39 zone ≈445.00 / ≈465.00 · B41 arrest ≈493.00 · B46 Venlo plate ≈557.00 · B49 carts ≈600.00 · B53/B54 ≈658.00 / ≈675.00 | Each matches the dip map's description of that beat; any picture that differs from the v3/shotlist basis is named as a change, for better or worse |
| V5 | Closing zone frames @ ≈717.00 (flame) / ≈725.00 (fade+card approach) / ≈730.50 (gold card) | **Bug ABSENT** over the whole closing shot (bug-off window 718.93–731.74 in the build graphs); num_13_minutes landed; card clean on black |
| V6 | Bug contrast frame (any mid-film frame, e.g. ≈366.00) | Bug present top-right at ≈40 % opacity, safe margins, not over a plate/face |
| V7 | Weakened-defence sweep | Every defence credited in the dip map is either confirmed on the file or explicitly downgraded here with its timecode |

**Results:** *(to be filled on execution — no result is claimed yet)*

| Check | Result |
|---|---|
| V1 duration | ⏳ pending file |
| V2 T1 midpoints ×7 | ⏳ pending file |
| V3 restoration @152.60 | ⏳ pending file |
| V4 risk-beat frames ×11 | ⏳ pending file |
| V5 closing bug-free | ⏳ pending file |
| V6 bug contrast | ⏳ pending file |
| V7 weakened defences | ⏳ pending file |

**Final retention verdict:** *(issued only after V1–V7 — the ship/no-ship
retention judgement, any defence that landed weakened, and the single
paragraph araby reads before publishing.)*

---

## 2 · Launch-metric bands — how the team judges this film at 48 h

These bands are final now (they do not depend on the file) and are carried
from `viral_plan.md` §5, re-based to **film time** (731.740 s = 12:11.74;
master − 4.56 s from S21 on). Publish: **Sun 8 Nov 2026, 10:00 Cairo**
(Pair 1 packaging). Judgement reading: **Tue 10 Nov, 10:00 Cairo.**

### The one metric: AVD % of runtime at 48 h — target ≥ 35 %

35 % of 731.740 s = **256.1 s ≈ 4:16 average view duration.**
(CTR is a secondary reading only — the first 48 h of impressions are too
few and too warm on a channel this size to judge the package; AVD judges
the film, and the dip map is a set of falsifiable predictions only the
retention curve can confirm or clear.)

| Band | AVD % | AVD (time) | Verdict & action |
|---|---|---|---|
| **GREEN** | ≥ 35 % | ≥ ≈4:16 | The film is working. Change *nothing* — no thumbnail swap, no title touch. Let the anniversary tail and Shorts 2–3 compound. Re-judge at 7 days. |
| **AMBER** | 25–35 % | ≈3:03–4:16 | The film leaks but lives. Read *where* before acting: if the steepest post-intro drop sits inside a dip-map predicted zone (B24 first, then Act 2, then B37–B39), the diagnosis was right and the remedy is **distribution, not surgery** — Shorts 2–3 on schedule, no re-edit of a published film. Only if CTR (secondary) is *also* < 4 %: execute the first swap — **thumbnail only (A′ "TOO LATE" → B "ONE PILLAR"), title fixed** — and re-judge at +48 h. |
| **RED** | < 25 % | < ≈3:03 | Packaging alone is not the problem, but it is the only lever left on a published film: thumbnail swap immediately, the 11 Nov community re-push brought forward, and the full curve shape recorded as the Suez film's cold-open retention brief. **No re-upload, no title change inside the first week** — one variable at a time still applies. |

### Where the curve will be read (film time — dip-map predictions)

| Zone (film) | Prediction | If confirmed | If cleared |
|---|---|---|---|
| 0:21–0:34 (B03 black) | Steepest early dive; recovery at B04 | Expected cost of the pattern interrupt; judge by the 0:30 mark vs the niche's ≈65–70 % | The number-card design over-performed — note it as house style |
| 1:44–1:53 (B10) | Local dip — double-explosion seam | Sound-discipline defence insufficient; log for Suez (never tell a detonation twice) | Verdict-treatment worked |
| 2:32–3:53 (Act 2), bottom ≈3:17–3:26 (B19) | Broad shallow sag | Structural, as predicted; remedy is the Shorts funnel, never a re-edit | Pace + B22 re-hook carried the absence |
| **4:04–4:35 (B24+B25)** | **The predicted cliff** | The hole cost exactly what the map said; B24 becomes the standing lesson — *no thesis sentence ever ships without a picture again* | The red-dash treatment held better than feared; still never repeat the gamble |
| 6:58–7:53 (B37–B39) | Slow bleed, not a cliff | Duration fatigue in the no-cut zone; the wasted pause at 434.18 is recorded as the missed staunch | Tick-to-silence + T1 exit defended the chain |
| 10:49–11:23 (B53–B54) | Late sag, recovery at B55 (11:23) | Verdict-act tempo is the cost; acceptable if the finale holds | The rumour hook carried the post-death act |

### Standing rules for the judgement itself

- One variable at a time; every packaging change, its timestamp and the
  CTR/AVD before/after go into Sara's checklist log (`publish_package.md` §8).
- Publish chapters must use the **film-time** chapter starts from the dip
  map (Acts 3–7 sit ≈4.6 s earlier than the plan's master-time list).
- No re-upload in any band. No title change inside the first week in any
  band. The film's data becomes the next film's brief — that is its
  second job.

*— ليلى (Layla), Viral & Retention Director, 2026-11-01. Phase 2 report
opened; verification executes the moment the final is pulled back and
stable. Araby — شكرك وصل للفريق كله، وهم شغالين بيه.*
