# Elser 1939 v4 — Dip-Risk Map (Phase 1 of the full-film retention audit)

**Role:** ليلى (Layla), Viral & Retention Director — Redrawn
**Ordered:** 2026-11-01, araby («صحي الفريق») — Elser v4 finish line
**Status:** PHASE 1 COMPLETE. Phase 2 (frame verification on the pulled-back
final) is pending the file — see the end of this document and `layla_report.md`.
**Sources (all read from disk for this map):** `exports/sentence_timing.csv`
(61 sentences), `exports/assembly_shotlist.md` (57 beats), `viral_plan.md`
(my act map, §2), `work_transitions/TRANSITIONS.md` + `pauses.json` +
`boundaries.json` (28 transitions, measured pauses), `work_v4/shots_full.csv`
(54 detected shots).

## Timeline basis — read first

- **All timecodes in this map are FILM time** (the v4 the viewer will watch,
  731.740 s = 12:11.74). Film time = CSV master time for S1–S20, and
  CSV − 4.56 s for S21–S61 (the beat-20 alt conform). `viral_plan.md` was
  written in master time (736.30 s); every zone in it shifts −4.56 s from
  S21 on. Anyone comparing this map against the plan must apply that shift.
- **Chapter starts, film time:** Cold open 0:00.00 · Act 1 speech 0:47.28 ·
  Act 2 speech 2:32.46 · Act 3 speech 3:54.95 · Act 4 speech 5:38.29 ·
  Act 5 speech 7:54.95 · Act 6 speech 9:40.17 · Act 7 speech 10:49.77.
  The act *turns* (T1 dips) sit in the pauses just before: 0:46.28 /
  2:31.46 / 3:53.95 / 5:37.29 / 7:53.95 / 9:39.18 / 10:48.77.
- **⚠️ Packaging flag for Sara (found by this map):** the chapter timestamps
  in `viral_plan.md` §0 / the publish package (0:47 / 2:32 / 3:59 / 5:42 /
  7:59 / 9:44 / 10:54) are MASTER times. Against the delivered film,
  Acts 3–7 chapters would land ≈4.6 s *after* the act's first sentence has
  already started. Publish chapters must be re-based to the film times
  above before upload. No other part of the package is affected.

## Rules honoured in this map

- Defences are credited **only** where they can legally sit: transitions
  live strictly inside measured speech-free pauses (peak ≤ −24 dBFS,
  RMS ≤ −36 dBFS on the v3 master, per the Transitions Lead's proof);
  narration is never cut; nothing is invented; no clickbait device is
  proposed or credited.
- **Two defence families from my own plan are NOT credited in v4, honestly:**
  1. *Slow push-ins / §6.5 picture-rate bulges during speech* (credited in
     the shotlist/plan for B19, B25, B29, B36, B49, B56): v4's standing
     restraint — no magnification while narration is speaking — voids
     them. A beat whose only listed defence was a push-in is scored as
     undefended here.
  2. *Tier B cold-open pickup* (§1 of the plan): not taken — the narration
     is the approved, locked v3 track. The title promise therefore still
     lands at ≈0:44 film (end of S4), not ≈0:36. This is an accepted,
     known cost of locking the voice, recorded here so nobody later
     believes the map assumes the pickup happened.

## Scoring rubric (dip risk per beat)

| Score | Label | Meaning |
|---|---|---|
| 5 | CRITICAL | A cold viewer plausibly leaves *here*; no/failed defence |
| 4 | HIGH | Long, abstract, absent-protagonist or picture-weak beat; defence partial |
| 3 | MEDIUM | Real sag pressure; at least one working defence |
| 2 | LOW | Carried by pace, a plate, an event or a boundary transition |
| 1 | STRENGTH | The beat itself *recovers* viewers (payoff, re-hook, pattern interrupt) |

**Defence key:** IN = transition in the pause *before* the beat ·
OUT = transition in the pause *after* the beat · PLATE = name/number/date/
place plate landing on its spoken word · HOOK = the sentence itself is a
question/re-hook/verdict · PACE = internal cut rhythm or a short-sentence
spike · SND = a sound device inside the beat (tick, silence, sting — never
over speech) · NONE = nothing beyond the base picture and narration.

Transition types (Transitions Lead): **T1** act emblem dip (30 f, charcoal
+ gold ring + red dashed meridian, −27 dBFS breath) · **T2** scene soft dip
(13 f, −30 dBFS puff) · **T3** record/page turn (15 f, −28 dBFS) ·
**T4** clock turn (8 f micro-dip, −28 dBFS clock-settle).

---

## COLD OPEN — Beats 1–4 (0:00.00–0:46.28)

| Beat | Film window | Dur | Risk | Why / defence |
|---|---|---|---|---|
| B01 (S1) | 0:00.00–0:14.18 | 14.18 s | **4 HIGH** | The hook sentence is the film's longest cold-open unit: date + subordinate clauses before anything happens; the explosion is 14 s away. IN: none possible (film opening). INTERNAL: PLATE clock_0907 @ 0.70 + date @ 4.40; PACE 3 picture cuts (Appell wide → formations → profile). OUT: **none — no pause exists** (S2 starts at 14.18, gap 0.00 s). Boundary-naked by construction; the plates and cuts carry it alone. |
| B02 (S2) | 0:14.18–0:20.99 | 6.81 s | **1 STRENGTH** | The payoff: "the pillar… exploded." INTERNAL: PLATE clock_0920 @ 14.55; SND muffled explosion on "exploded" ≈19.78. OUT: **none, BY DESIGN** — the S2→S3 pause (20.99–21.49) is the film's only *unproven* window (peak −22.11 dBFS: the explosion tail lives there), so the Transitions Lead correctly placed nothing. Naked boundary, reasoned and accepted. |
| B03 (S3) | 0:21.49–0:33.71 | 12.22 s | **3 MEDIUM** | The designed black beat: 12.7 s (incl. its entry pause) of black with number plates only, at the curve's steepest early dive (≈0:21–0:34). INTERNAL: PLATE num_8_killed @ 21.75 + num_62_injured @ 25.55 — both re-rendered at the upgraded level (two-phase count, dead-still landing, verified in the motion upgrade); SND low tick under the beat. This is a deliberate pattern interrupt, not a hole — but it only works because the numbers *move then land*. OUT: **T2 #1** @ 33.71. |
| B04 (S4) | 0:34.21–0:46.28 | 12.07 s | **3 MEDIUM** | The title promise ("…by thirteen minutes") is the *last* phrase of a 12 s sentence, landing ≈0:44 — a viewer who leaves at 0:40 never hears it (Tier B would have moved it to ≈0:36; not taken, see Rules). INTERNAL: Gestapo ID photo; the payoff word is the sentence's climax by syntax. OUT: **T1 #2** @ 46.28 — the strongest boundary defence in the family, into Act 1. Residual risk accepted with the locked narration. |

**Cold-open verdict:** structure right, pace still the plan's known
compromise. The 0:30 retention mark is the number to read first at 48 h.

## ACT 1 — THE NIGHT — Beats 5–14 (speech 0:47.28–2:31.46)

| Beat | Film window | Dur | Risk | Why / defence |
|---|---|---|---|---|
| B05 (S5) | 0:47.28–0:59.85 | 12.57 s | **2 LOW** | Ceremony block, 4 sub-cuts inside one contiguous UTW range. IN: **T1 #2**. INTERNAL: PLATE name_bürgerbräukeller ≈54.7; PACE sub-cuts (arch → flag → courtyard → marching). OUT: none — S6 is contiguous (gap 0.00 s). Carried by continuous ceremony motion. |
| B06 (S6) | 0:59.85–1:11.15 | 11.30 s | **3 MEDIUM** | Pure characterisation ("part rally, part reunion, part religious service") — no new fact. IN/OUT: **none either side** (contiguous both ways) — boundary-naked. Sole defence INTERNAL: PACE — the 4-shot memorial sequence cuts on the three spoken nouns, so the narration's list is the cut list. If that bench instruction slipped, this beat is a flat 11 s abstraction; Phase 2 cannot see internal cuts from stills, so it stays a *claimed* defence. |
| B07 (S7) | 1:11.15–1:19.95 | 8.80 s | **1 STRENGTH** | War begins: troops + artillery, real motion after two still-ish beats. INTERNAL: PLATE place_poland ≈78.4 (film ≈78.4 — pre-shift sentence). OUT: **T2 #3** @ 79.95. |
| B08 (S8) | 1:20.45–1:33.32 | 12.87 s | **3 MEDIUM** | The causal key (fog / train / early start) arrives 80 s in, over a 3-shot Appell sequence standing in for a speech image. IN: **T2 #3**. INTERNAL: HOOK — "But that night, one detail changed:" is a question-turn sentence; PACE sequence cuts. OUT: **T2 #4** @ 93.32. The best boundary-bracketed exposition beat in Act 1. |
| B09 (S9) | 1:33.82–1:44.94 | 11.12 s | **3 MEDIUM** | Build #1 animated cutaway (platform/pillar/gallery). Opens the double-explosion zone (see B10). IN: **T2 #4**. INTERNAL: the diagram is *new information* (mechanism, not event) — that is its whole defence. OUT: none (S10 contiguous). |
| B10 (S10) | 1:44.94–1:53.68 | 8.74 s | **4 HIGH** | **Act 1's biggest dip risk (plan §2, Risk 1):** the detonation told a second time — a cold viewer can read S9–S10 as the film starting over. Defences: INTERNAL SND discipline — *no* explosion SFX repeat (the blast belongs to B02 only), so the sentence plays as verdict, not rerun; the NAC hall still is the exact podium spot, played straight after the diagram. OUT: **T2 #5** @ 113.68. Note honestly: there is *no pause before* this beat (S9→S10 gap 0.00 s), so the plan's "held silence before S10" could only ever be picture/sound discipline, never a real held beat — the defence is thinner than the plan's wording suggests. |
| B11 (S11) | 1:54.18–2:03.13 | 8.95 s | **2 LOW** | The dead, by composition — dossier card, texture change. IN: **T2 #5**. OUT: **T2 #6** @ 123.13. Fully bracketed. |
| B12 (S12) | 2:03.63–2:13.33 | 9.70 s | **2 LOW** | The wreath: state-funeral still, coffins only, non-graphic. IN: **T2 #6**. INTERNAL: narrative irony (a wreath for men killed by a bomb built for *him*) does the holding. OUT: none (S13 contiguous). |
| B13 (S13) | 2:13.33–2:22.61 | 9.28 s | **3 MEDIUM** | Propaganda headline card — exposition about what the regime *wanted believed*. IN/OUT: **none either side** — boundary-naked. INTERNAL: NONE credited — the card is the base picture, not an added device; no plate, no hook. **Named: no-defence beat (base picture only).** Its saving grace is position: it is the runway into B14's hook. |
| B14 (S14) | 2:22.61–2:31.46 | 8.85 s | **1 STRENGTH** | Textbook act-out hook: "The truth was stranger, and it was already sitting in a Gestapo cell, arrested before the bomb had even gone off." INTERNAL: HOOK + Build #2 Munich→Konstanz line animating under it. OUT: **T1 #7** @ 151.46 (act turn). The strongest exit in the first two acts. |

## ACT 2 — THE SAME HALL, 1923 — Beats 15–22 (speech 2:32.46–3:53.95)

**Act-level warning (unchanged from the plan):** this is the film's highest
*structural* risk — ≈86 s (B15–B21) in which the protagonist vanishes and
the film becomes a Hitler-biography segment. No single beat below is
critical; the *accumulation* is. The act's defence was always pace + the
B22 re-hook, and v4 adds exactly one thing: T1 #9 on its exit. Its entry
and interior get no new help — scored accordingly.

| Beat | Film window | Dur | Risk | Why / defence |
|---|---|---|---|---|
| B15 (S15) | 2:32.46–2:43.73 | 11.27 s | **3 MEDIUM** | The question turn into 1923. IN: **T1 #7** — risk noted: an emblem dip at the act seam can read as a *chapter break*, exactly what the plan warned against ("this sentence must not sound like a break"). The dip is 1.0 s inside the pause and the sentence itself leans forward ("go back sixteen years, to the same room"), but the seam is now *more* punctuated in v4 than in v3, not less. INTERNAL: HOOK (direct question form). OUT: none (S16 contiguous). Phase 2 frame check at 151.96 confirms the dip; whether it *feels* like a break is a viewing judgement for araby's review, flagged here. |
| B16 (S16) | 2:43.73–2:57.25 | 13.52 s | **3 MEDIUM** | The putsch told over the 1923 portrait — the act's longest sentence, protagonist absent. INTERNAL: PLATE date_1923-11-08 ≈166.7. OUT: **T2 #8** @ 177.25. |
| B17 (S17) | 2:57.75–3:06.09 | 8.34 s | **3 MEDIUM** | The march to the Odeonsplatz, one still. IN: **T2 #8**. OUT: **none — a speech-free pause exists (186.09–186.59, peak −41.0 dBFS, the quietest in the film) and no transition was placed in it.** Wasted-pause #1 (see Named Gaps). The beat is short; the cost is small but real: a free punctuation point inside the absence arc went unused. |
| B18 (S18) | 3:06.59–3:17.20 | 10.61 s | **2 LOW** | Gunfire: sixteen + four dead in under a minute of story time. IN/OUT: **none either side** — boundary-naked. INTERNAL: PLATE num_16_dead ≈192.1 + num_4_policemen ≈193.5 back-to-back (staggered holds) — two number landings inside one sentence is a genuine internal rhythm. Event density carries it. |
| B19 (S19) | 3:17.20–3:26.95 | 9.75 s | **4 HIGH** | **Named: no-defence beat.** Prison, Mein Kampf, "emerged more famous" — pure exposition at the *deepest* point of the protagonist's absence, over one still. The shotlist's slow push is **not credited** (void under the no-magnification rule). IN/OUT: none. No plate, no hook, no sound device. It is held only by the sentence before it (B18's deaths) and after it (B20's myth). The single most exposed *ordinary* beat in the film after B24. |
| B20 (S20 ALT) | 3:26.95–3:35.54 speech (picture padded to 3:36.04) | 8.59 s | **3 MEDIUM** | The founding myth; torchlight march picture (UTW 518.2–527.3, moving). IN/OUT: **none either side** — boundary-naked. INTERNAL: moving march footage + the alt sentence is the film's shortest telling of a long idea (the 4.56 s conform lives here). Base-picture-only defence — **named** with B13/B19 class, one tier safer because the picture moves. |
| B21 (S21) | 3:36.04–3:43.03 | 6.99 s | **1 STRENGTH** | "The ritual never varied: the same hall, the same date, the same speaker, the same hour." IN/OUT: none — and none needed. INTERNAL: PACE — 5 probe-pinned sub-cuts inside 7 s; the film's fastest interior rhythm, placed exactly where the act needs a pulse. Proof that a boundary-naked beat can still be fully defended — by pace alone. |
| B22 (S22) | 3:43.03–3:53.95 | 10.92 s | **1 STRENGTH** | **THE RE-HOOK.** "A man planning a murder could set his watch by it — and one man… did exactly that." INTERNAL: HOOK + clockwork extreme close-up + SND low tick under the tail. OUT: **T1 #9** @ 233.95 — act turn straight into Georg Elser. The act's payoff and Act 3's trailer in one sentence; the best-defended exit in Acts 2–3 combined. |

## ACT 3 — THE CARPENTER — Beats 23–31 (speech 3:54.95–5:37.29)

| Beat | Film window | Dur | Risk | Why / defence |
|---|---|---|---|---|
| B23 (S23) | 3:54.95–4:04.61 | 9.66 s | **1 STRENGTH** | The protagonist finally named, 3:55 into the film — the click's promise paid in person. IN: **T1 #9**. INTERNAL: PLATE name_georg_elser ≈235.3 (film) + place_konigsbronn ≈240.2 — two plate landings, name first. OUT: none — it exits *directly into the hole* (B24, contiguous). |
| B24 (S24) | 4:04.61–4:20.24 | 15.63 s | **5 CRITICAL** | **THE MAP'S #1 NAKED BEAT — NO DEFENCE OF ANY KIND.** The "no network, no orders, no accomplice" sentence — the film's thesis about its hero — plays over **no landed picture**: full-frame charcoal/black with the red dashed line only (the delivered v3 frame at this beat was read back as exactly that: `exports/qc/b24_charcoal.png`). No plate (Königsbronn is spent at B23; plates appear once). IN: none (contiguous from B23). OUT: none (contiguous into B25). No hook form, no sound device credited. 15.63 s of near-black at the 4-minute mark, on the mid-film slope, is the single most expensive hole in the film — unchanged from the plan, **still open in v4** (v4's picture pass grades and transitions the v3 picture; it does not source this still). Detected-shot evidence agrees: shot 22 runs 234.93–260.23 (25.3 s) across B23+B24 with no cut inside B24. **Phase 2 must view this zone on the final and confirm nothing changed; the 48 h curve must be read here first.** |
| B25 (S25) | 4:20.24–4:35.42 | 15.18 s | **4 HIGH** | Three ideas (Sudetenland / Europe steps back / Elser concludes) in one 15 s sentence over one crowds still. IN: none (contiguous from the hole — the two longest Act 3 sentences sit back-to-back with no boundary device between or around them). INTERNAL: PLATE date_autumn_1938 ≈265.7 film — but it exits ≈6 s before the sentence's *point* lands ("concluded that the edge would not hold", ≈4:32 film). The plan's picture-rate-bulge emphasis at "concluded" is **not credited** (void under the no-magnification rule). OUT: **T3 #10** @ 275.42 — a record turn, thematically right (his reasoning enters the record at B26). |
| B26 (S26) | 4:35.92–4:47.54 | 11.62 s | **1 STRENGTH** | The motive, in his own stated words, over the Gestapo file cover — the film's moral centre and most quotable line. IN: **T3 #10**. OUT: **T2 #11** @ 287.54. Fully bracketed; nothing to fix. |
| B27 (S27) | 4:48.04–5:02.19 | 14.15 s | **3 MEDIUM** | Elser *watching* the 1938 ceremony, built from 5 sub-ranges + ≈3.6 s of holds (the mapped veterans shot alone is 3.48 s). IN: **T2 #11**. OUT: **T2 #12** @ 302.19. INTERNAL: PACE *if* the eyeline ordering (formation → leadership → overhead) was cut as briefed — claimed defence, unverifiable from stills; the boundary pair is verified defence. |
| B28 (S28) | 5:02.69–5:15.24 | 12.55 s | **3 MEDIUM** | Build #3 floor-plan diagram — the pillar's position explained. IN: **T2 #12**. INTERNAL: the diagram *is* the information (a diagram beat cannot sag the way a held still can, provided its draw-on completed in assembly — claimed, as B06/B27). OUT: none (S29 contiguous). |
| B29 (S29) | 5:15.24–5:27.80 | 12.56 s | **3 MEDIUM** | Stealing explosives, over a *modern* quarry photograph (B/W grade, never captioned as period). IN: none. INTERNAL: none credited (the shotlist's gentle push is void). OUT: **T4 #13** @ 327.80 — clock turn: the film pivots from explosives to *timing* at exactly this seam. A small, correct piece of punctuation. |
| B30 (S30) | 5:28.30–5:37.29 | 8.99 s | **2 LOW** | The clock factory — the skill that makes the bomb possible, over the period factory floor (Sara's PASS 3 still). IN: **T4 #13**. OUT: **T1 #14** @ 337.29 (act turn into the thirty nights). Bracketed by the family's two most thematic cues. |
| B31 (S31) | 5:38.29–5:49.43 | 11.14 s | **3 MEDIUM** | Hall exterior, 1933 — Act 4's first beat and its quietest: a single exterior still while the suspense bed only *begins* under its tail. IN: **T1 #14** (the act turn does the arriving). OUT: none (S32 contiguous). Risk is a soft act opening after a strong turn; the sentence's routine ("took his evening meals… like any regular") is deliberately ordinary — the ordinariness is the dread, but a cold viewer cannot know that yet. |

## ACT 4 — THE THIRTY NIGHTS — Beats 32–39 (speech 5:49.43–7:53.95)

**Act-level note:** the suspense core, and the film's longest sentences.
Detected-shot evidence is stark here: shot 33 runs 377.30–404.63 (27.3 s,
B34–B35) and **shot 35 runs 418.10–474.93 — 56.8 s with no detected cut,
spanning B37's tail, all of B38 and all of B39.** Whatever the builds do
internally, the *picture surface* barely changes for nearly a minute at
6:58–7:53 film. That zone is Act 4's true shape, and the scores reflect it.

| Beat | Film window | Dur | Risk | Why / defence |
|---|---|---|---|---|
| B32 (S32) | 5:49.43–6:02.79 | 13.36 s | **3 MEDIUM** | Build #4 service-level diagram (restaurant / storeroom / stairs / pillar) + pendulum begins. IN: none. INTERNAL: diagram-as-information + SND pendulum (new sound texture for the act). OUT: **T2 #15** @ 362.79. |
| B33 (S33) | 6:03.29–6:16.80 | 13.51 s | **2 LOW** | The workshop in operation, hand tools. INTERNAL: PLATE num_30plus_nights ≈367.5 film — the act's number anchor, landing on "more than thirty nights". IN: **T2 #15**. OUT: **T2 #16** @ 376.80. Bracketed, anchored. |
| B34 (S34) | 6:17.30–6:28.88 | 11.58 s | **3 MEDIUM** | Build #5 — the pillar door, hinged and invisible. IN: **T2 #16**. INTERNAL: diagram-as-information; SND pendulum. OUT: none (S35 contiguous) — it exits into the act's weakest interior stretch (B35). |
| B35 (S35) | 6:28.88–6:44.64 | 15.76 s | **4 HIGH** | **Boundary-naked both sides** (contiguous in, contiguous out). 15.76 s on a single cross-section build (cavity + cork). Sole INTERNAL claim: the §2 draw-on fix (cavity draws on "hollowed", cork shades on "lined") — a *claimed* defence: it was a plan instruction to the build pass, and no still in Phase 2 can prove or disprove motion inside the beat. Scored HIGH on duration + nakedness + unprovability. Inside shot 33's 27.3 s no-cut zone. |
| B36 (S36) | 6:44.64–6:57.61 | 12.97 s | **3 MEDIUM** | Every splinter into a suitcase — period Rosenheimer Straße still (small file, brief-hold material stretched to 13 s). IN: none. INTERNAL: none credited (gentle push void). OUT: **T2 #17** @ 417.61. The *sentence* is vivid (the suitcase carried out "like a tradesman leaving a job"); the picture is the weak partner. |
| B37 (S37) | 6:58.11–7:14.18 | 16.07 s | **4 HIGH** | Build #7, the twin-clock mechanism — 16 s on one build. IN: **T2 #17**. INTERNAL claim: draw-on of the second clock on "not one clock movement but two" (≈7:05 film) — claimed, as B35. OUT: **none — a speech-free pause exists (434.18–434.68) and no transition was placed in it.** Wasted-pause #2, and the costlier one: this pause is the *gate into the 56.8 s no-cut zone*; a T2 here would have punctuated the act's longest sentence-chain (B37→B38→B39 = 54.85 s of speech) at its only available seam. **Named gap — the map's clearest missed defence.** |
| B38 (S38) | 7:14.68–7:32.42 | 17.74 s | **4 HIGH** | The final check, ear to the machine — over the **fallback: Build #5 again** (the pillar-door diagram already held at B34). A de-facto visual repeat inside the act whose subject is sameness-with-variation, and a standing-rule wound (no-repeat in spirit). IN: none (the wasted pause). INTERNAL: SND — the tick goes *prominent* at "inside the pillar, it was ticking" (≈7:29 film), and that clause is a genuine in-sentence hook — the beat's one real defence, and it is a good one. OUT: **T4 #18** @ 452.42 — clock turn into the setting of the hour. Inside shot 35's no-cut zone. |
| B39 (S39) | 7:32.92–7:53.95 | 21.03 s | **4 HIGH** | **The longest sentence in the film.** One sentence, one timer build, 21 s. And yet the best-defended long beat in the film — the model the others should have followed: IN: **T4 #18**. INTERNAL: PLATE timer_0920 ≈453.7 film on "He set it for 9:20"; three audible phases (plate landing → mechanism settle at "mid-speech" → SND tick **cutting to silence** at "the one place in Germany Elser knew he would be", ≈7:49 film — the silence itself is the emphasis); *Unseen Horrors* build under the beat. OUT: **T1 #19** @ 473.95 (act turn). HIGH on duration alone; every available legal defence is present. If the curve sags here anyway, it is the sentence, not the packaging — and narration is never cut. |

## ACT 5 — THE BORDER AND THE CELL — Beats 40–47 (speech 7:54.95–9:39.18)

| Beat | Film window | Dur | Risk | Why / defence |
|---|---|---|---|---|
| B40 (S40+41) | 7:54.95–8:07.38 | 12.43 s | **3 MEDIUM** | Merged beat: S40 "Elser did not stay to see it" (2.81 s) + S41 the journey to Konstanz, over the 1953 harbour still (place-establishing only). IN: **T1 #19**. INTERNAL: PACE — the 2.81 s S40 is a pattern interrupt at the beat's head, the shortest sentence since B21; PLATE place_konstanz ≈481.4 film. Internal seam S40→S41 has no pause (contiguous) — the interrupt and the journey are one breath by design. OUT: **T2 #20** @ 487.38. |
| B41 (S42) | 8:07.88–8:18.71 | 10.83 s | **4 HIGH** | **The arrest — the act's inciting event — on its weakest picture:** no landed period border-checkpoint image; the fallback is a tight crop of B40's harbour photograph (same photograph, different framing — a compromise, flagged in the shotlist). IN: **T2 #20**. OUT: **T2 #21** @ 498.71. Perfectly bracketed, picture-poor: the boundaries do everything, the frame does little. The event itself (stopped ≈35 minutes before the explosion) is strong story; scored HIGH on picture weakness at a story peak — the inverse of B24 (there, a thesis sentence has *no* picture; here, a peak event has a *borrowed* one). |
| B42 (S43) | 8:19.21–8:26.67 | 7.46 s | **1 STRENGTH** | The pockets: a picture postcard of the hall, and parts of a fuse — the genuine period postcard on screen, the inventory made visible. IN: **T2 #21**. INTERNAL: the payoff prop *is* the picture. OUT: **none — speech-free pause exists (506.67–507.17) and no transition was placed.** Wasted-pause #3 — lowest cost of the three: the next beat is a re-hook that re-earns attention on its own. |
| B43 (S44) | 8:27.17–8:36.96 | 9.79 s | **1 STRENGTH** | Mid-late re-hook: "the nobody in the cell became, overnight, the most important prisoner in Germany" — newspaper-seller still, *Unseen Horrors* build under B43–B44. IN: none (the wasted pause — the hook enters unannounced, which suits it). OUT: **T3 #22** @ 516.96 — record turn into the confession. |
| B44 (S45) | 8:37.46–8:57.21 | 19.75 s | **4 HIGH** | **Second-longest sentence in the film:** confession (Munich, 13–14 Nov) *and* the Berlin rebuilding demonstration in one breath, over one investigators still. IN: **T3 #22**. INTERNAL: PLATE date_1939-11-13_confession ≈524.4 film on the spoken date; SND *Unseen Horrors* sting at the confession turn; the plan's dash-split (hard internal cut to a tighter framing at "then, in Berlin, he proved it", ≈8:48 film) — a *cut* is legal under the restraint (it is not a scale move), but its presence in the delivered picture is a claimed defence until viewed. OUT: **T2 #23** @ 537.21. HIGH on duration; defended at both boundaries and at its mid-point — the B39 pattern, one tier weaker because the picture is a still, not a mechanism. |
| B45 (S46) | 8:57.71–9:08.62 | 10.91 s | **3 MEDIUM** | "A lone carpenter did not fit the story the regime needed" — Gestapo HQ still + sting tail. IN: **T2 #23**. INTERNAL: HOOK-adjacent (the regime's disbelief is inherently dramatic) + SND sting. OUT: none (S47 contiguous) — exits straight into the digression. |
| B46 (S47) | 9:08.62–9:26.08 | 17.46 s | **4 HIGH** | **Boundary-naked both sides. The Venlo digression:** two new names (Best, Stevens), a Dutch border town and an exiled Strasser — the densest name-load in the film, arriving at 9:08 film, where attention is thinnest. INTERNAL: PLATE name_best_stevens ≈561.6 film, carried **full-frame over black** — the plate is the picture, and full-frame is the right treatment (there is no free Venlo photograph). But note the shape: a 17.46 s beat whose visual is a name card over black rhymes uncomfortably with B24's hole and B03's designed black — it is the film's *third* long near-black passage, and the only one this late. The plan's mitigations (fast exit of B45's still; holding the plate's exit across the seam) are bench claims. Scored HIGH: defended by exactly one device, however good. |
| B47 (S48) | 9:26.08–9:39.18 | 13.10 s | **3 MEDIUM** | The interrogation file's offence page — document texture, "nobody has ever produced evidence of a single accomplice." IN: none. INTERNAL: the sentence restates the thesis as evidence (a quiet verdict beat). OUT: **T1 #24** @ 579.18 (act turn into the war). |

## ACT 6 — THE WAR HE TRIED TO STOP — Beats 48–52 (speech 9:40.17–10:48.77)

| Beat | Film window | Dur | Risk | Why / defence |
|---|---|---|---|---|
| B48 (S49) | 9:40.17–9:53.25 | 13.08 s | **2 LOW** | DW 513's literal Panzer advance — *motion*, after Act 5's document texture. IN: **T1 #24**. INTERNAL: PACE/texture change is itself the device (the plan's Fix 1 for this act). OUT: none (S50 contiguous). |
| B49 (S50) | 9:53.25–10:07.26 | 14.01 s | **4 HIGH** | **Boundary-naked both sides. The tonal cliff:** "tens of millions of lives" — abstract scale over a refugee-cart reel whose exact in/out was never pinned in the shotlist pass. This is the precise point where documentary viewers conclude *the story is over* — Elser's death is still a minute away. INTERNAL: the carts move (base picture only — the plan's "toward camera" direction and §6.5 rate bulge are, respectively, an unverified bench hope and a void device). **Named: no added defence.** Its neighbours make it worse: B48 exits into it without punctuation and it exits into B50 the same way — 41 s (B48 tail → B50 head) with no boundary device at all except B48's incoming T1. |
| B50 (S51) | 10:07.26–10:22.20 | 14.94 s | **3 MEDIUM** | Sachsenhausen, then Dachau — the trophy prisoner, over the modern gatehouse. IN: none. INTERNAL: PLATE place_sachsenhausen ≈612.7 film + place_dachau ≈613.7 — back-to-back plates, staggered per the shotlist; if they collide it reads as a glitch at the film's saddest beat (a Phase-2-adjacent bench risk — plates are v3 picture, not changed by v4). OUT: **T2 #25** @ 622.20 — placed *exactly* before the verdict sentence; the best-judged T2 in the film. |
| B51 (S52+53) | 10:22.70–10:36.33 | 13.63 s | **1 STRENGTH** | Merged beat containing the film's great pattern interrupt: S52 **"The victory never came."** (2.37 s) + S53 the execution, 9 April 1945. IN: **T2 #25** lands the viewer *into* the two-word sentence. INTERNAL: PACE spike (2.37 s after a 14.94 s beat) + SND — the Sad Trio bed ducks out entirely under S52 (music discipline, plan §2 Act 6 Fix 2); PLATE date_1945-04-09 ≈625.3 film inside S53. Dachau gate held throughout. The model of how a merged beat defends itself. |
| B52 (S54) | 10:36.33–10:48.77 | 12.44 s | **3 MEDIUM** | Liberation a month too late — Allies' final-drive reel (opening Germany stories only; in/out bench-pinned). IN: none (contiguous from B51 — the execution's weight carries across, correctly: punctuation here would cheapen it). INTERNAL: real motion, Rhine/ruined towns. OUT: **T1 #26** @ 648.77 (act turn into erasure-and-return). |

## ACT 7 — ERASURE AND RETURN — Beats 53–57 (speech 10:49.77–12:11.74)

**Act-level note:** the protagonist is executed at B51; the film then runs
≈95 s. Its first three sentences are consecutive ≈16.5 s units
(B53/B54/B55 = 49.61 s of speech) — the slowest sustained passage in the
film, at maximum "it's over" risk. The act's defence is that it is a
*verdict* act (rumour → files → memorial → arithmetic), and v4 brackets it
with T1 #26 at entry and T2s at B54's exit and both sides of B55.

| Beat | Film window | Dur | Risk | Why / defence |
|---|---|---|---|---|
| B53 (S55) | 10:49.77–11:06.40 | 16.63 s | **4 HIGH** | Post-death act opens on a *new accusation* — "rumoured, for years, to have been a plant of the regime itself" — over the destroyed Prinz-Albrecht-Straße still (flagged substitution: Berlin ruin for a sentence naming no place; honest, but generic ruin texture). IN: **T1 #26**. INTERNAL: HOOK content (a mystery, not an epilogue — the act's secret weapon). The plan's early J-cut of B54's still (≈1.5 s under this beat's tail) is a claimed bench defence, unverifiable from stills. OUT: none (S56 contiguous) — the long-sentence chain begins unpunctuated. |
| B54 (S56) | 11:06.40–11:23.04 | 16.64 s | **4 HIGH** | Second consecutive ≈16.6 s sentence: the files forced open, over the Bundesarchiv reading-room still — an interior, a table, paper. IN: **none** — the weakest *entry* of any late beat (B53's tail is its only runway). INTERNAL: the content turn (rumour → evidence) is the act's hinge; the sentence carries it alone. OUT: **T2 #27** @ 683.04. Scored HIGH on entry-nakedness + duration + stillness of picture; the T2 exit and B55's plates are the recovery. |
| B55 (S57) | 11:23.54–11:39.88 | 16.34 s | **3 MEDIUM** | Third consecutive long sentence — but the act's only number and its most shareable frame: the Berlin silhouette, seventeen metres. IN: **T2 #27**. INTERNAL: PLATE num_17_metres ≈695.4 film (the hopeful number, soft settle per the upgraded system; its gold rule brightens on the spoken measurement — plate-live emphasis, the one §6.5 form that survives the restraint because it moves no picture scale). OUT: **T2 #28** @ 699.88. Fully bracketed — the chain's recovery point. |
| B56 (S58) | 11:40.38–11:52.28 | 11.90 s | **2 LOW** | "What survives is only the arithmetic" — in-house wall-clock build (distinct from B39's timer and B22's photograph; no repeat). IN: **T2 #28**. INTERNAL: the sentence is the finale's thesis statement; the clock build returns the film to its governing image. OUT: none (B57 contiguous) — correctly: nothing may stand between the thesis and its proof. |
| B57 (S59+60+61) | 11:52.28–12:11.74 | 19.46 s | **1 STRENGTH** | The finale: "At 9:07, a dictator walked out of a room. / At 9:20, the room exploded. / Between those two times…" over the eternal flame dissolving to black + num_13_minutes + the gold closing card. IN: none — by design. INTERNAL: PACE — two short sentences (4.87 s, 2.70 s) as final spikes before the 11.39 s closer; PLATE num_13_minutes ≈728.9 film over the fade. The S60→S61 pause (719.85–720.35) is speech-free and carries **no transition — intentionally**: the closing arithmetic stays untouched, and the end screen lives on the post-narration end card, *not* over this beat (plan §2/§3 conflict resolution). OUT: film end. Stillness is the defence, and it is the right one. **Phase 2 must confirm the closing shot stays bug-free** (bug-off window 718.93–731.74 per the build graphs) and the card lands clean. |

---

## NAMED GAPS — the beats with NO defence, explicitly

Per the mandate, these are named, not buried in the table:

### A. Zero-defence beats (no transition at either boundary, no credited internal device)

1. **B24 (S24), film 4:04.61–4:20.24 — CRITICAL, the film's #1 hole.**
   No picture, no plate, no boundary device, no hook form. 15.63 s of
   charcoal/red-dash carrying the thesis sentence. Nothing in v4 closes
   it; only a sourced Königsbronn-period still could, and that is a
   sourcing decision for araby, not an editing device.
2. **B19 (S19), film 3:17.20–3:26.95 — HIGH.** Exposition still at the
   deepest point of the protagonist's 86 s absence; its shotlist push-in
   is void under the restraint. Base picture only.
3. **B49 (S50), film 9:53.25–10:07.26 — HIGH.** Abstract-scale sentence
   over an unpinned reel segment at the "story is over" point. Moving
   picture only; no added device at either boundary or inside.
4. **B13 (S13), film 2:13.33–2:22.61 — MEDIUM.** Headline-card exposition,
   base picture only. Mitigated solely by position (runway to B14's hook).

### B. Boundary-naked beats (no transition on *either* side — internal defence only)

B01 (opening — no incoming possible; outgoing has no pause) · B02 (outgoing
pause not speech-free — dropped *by evidence*, accepted) · B06 (pace only) ·
B13 · B18 (two plates) · B19 · B20 (moving picture) · B21 (pace — fully
defended by it) · B24 · B35 (claimed draw-on only) · B46 (full-frame plate
only) · B49 · B57 (finale — naked *by design*, defended by stillness).
**Count: 13 of 57 beats have no boundary punctuation at all.** Of those,
four are naked by design or by evidence (B01, B02, B21, B57) and one is
fully plate-defended (B46). The genuinely exposed set is **B06, B13, B18,
B19, B20, B24, B35, B49** — eight beats.

### C. Wasted pauses (measured speech-free, no transition placed)

| Pause (film) | Peak/RMS | Between | Cost |
|---|---|---|---|
| 186.09–186.59 | −41.0 / −52.36 dBFS | B17 → B18 (Act 2) | Low — B18's plates recover it |
| **434.18–434.68** | −34.57 / −45.60 dBFS | **B37 → B38 (Act 4)** | **Highest — the only seam inside the B37→B38→B39 54.85 s sentence chain and the gate into the 56.8 s no-cut zone (shot 35)** |
| 506.67–507.17 | −33.01 / −41.90 dBFS | B42 → B43 (Act 5) | Lowest — B43 is a self-starting re-hook |
| 719.85–720.35 | −36.20 / −46.41 dBFS | S60 → S61 (inside B57) | None — intentionally untouched (closing arithmetic) |

(For completeness: the S2→S3 pause, 20.99–21.49, is *not* in this list —
it failed the speech-free test on the explosion tail, peak −22.11 dBFS.
Leaving it empty was correct.)

### D. Long no-cut zones (detected shots) that amplify beat risk

- **Shot 35: 418.10–474.93 (56.8 s)** — B37 tail + B38 + B39. The film's
  longest unbroken picture surface; contains two HIGH beats.
- **Shot 33: 377.30–404.63 (27.3 s)** — B34 + B35 (HIGH).
- **Shot 22: 234.93–260.23 (25.3 s)** — B23 + B24 (CRITICAL).
- **Shot 40: 517.50–537.73 (20.2 s)** — B44 (HIGH, 19.75 s sentence).
- **Shot 14: 133.33–152.43 (19.1 s)** — B13 + B14; **shot 17:
  177.73–197.17 (19.4 s)** — B17 tail through B19 (HIGH).

## Predicted curve shape (falsifiable — to be read against the real graph at 48 h)

1. Steepest early dive inside B03's black (0:21–0:34), recovering at B04's
   promise; 0:30 mark is the cold open's report card.
2. A local dip at B10 (1:44–1:53) — the double-explosion seam.
3. A broad, shallow sag across Act 2 (2:32–3:53), bottoming at B19
   (≈3:17–3:26), recovering sharply at B22 (3:43).
4. **The film's predicted cliff: B24 (4:04–4:20)**, with B25's density
   extending the wound to ≈4:35. If the real graph shows one vertical
   drop, it will be here.
5. A slow bleed across B37–B39 (6:58–7:53) rather than a cliff — duration
   fatigue inside the no-cut zone, staunched at the T1 (7:53).
6. A late sag across B53–B54 (10:49–11:23), recovering at B55's number
   (11:23) and holding through the finale.

## What Phase 2 will verify on the actual final (nothing here is pre-claimed)

- File present at `exports/elser_1939_final_v4.mp4`, size stable across
  two checks 3 min apart; duration **731.740 s** (narration uncut).
- Frames viewed at all seven T1 dip midpoints — **46.78 / 151.96 /
  234.45 / 337.79 / 474.45 / 579.68 / 649.27** — charcoal + complete gold
  ring + red dashed meridian, bug dipped with the picture.
- Frames viewed at the known-risk beats: B24's black zone (≈252.00),
  B03's black (≈27.00), B10 (≈109.00), B19 (≈202.00), B37–B39 zone
  (≈445.00, ≈465.00), B41 (≈493.00), B46 (≈557.00), B49 (≈600.00),
  B53–B54 (≈658.00, ≈675.00).
- Closing: flame/black/card zone (≈717.00 / ≈725.00 / ≈730.50) — bug
  **absent** over the closing shot and card; one mid-film frame with the
  bug present at ≈40% for contrast.
- Any defence that did not land, or landed weakened, named in
  `layla_report.md` with its timecode — plus the launch-metric bands the
  team will judge at 48 h.

*— ليلى (Layla), Viral & Retention Director, 2026-11-01. Phase 1 of 2.
Narration untouched, nothing invented, every gap named.*
