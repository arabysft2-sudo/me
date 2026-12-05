# The scene DSL (shot list format)

The renderer draws **only** this format. A shot list is JSON: `{"title", "cast": [...], "shots": [...]}`.
The model writes it per phrase segment (it never writes times); a hand-made `shotlist.override.json` may use either
`from_word`/`to_word` (indexes into timestamps.txt, 0-based) or `start`/`end` in seconds. Either way the rules pass
(`pipeline/enforce.py`) snaps cuts to word starts, fixes lengths/pacing and maps unknown values to allowed ones.

## cast (2-5 characters, our own designs)
`{"id": "chief", "name": "رئيس المهندسين", "body": "#283a6a", "hat": "helmet", "hat_color": "#f4f4f0", "mustache": true, "glasses": true, "belly": 0.6, "height": 1.62}`
Every character is drawn in the house look: big round white head, dot eyes, brows/mouth expressions, thin black stick limbs, small costume body.

## shots
SHOT FIELDS (one shot per segment id; values ONLY from these lists):
- id: the segment id you are drawing
- camera: wide_establish, dolly_push_in, dolly_pull_out, macro_insert, ecu_face, medium, ots, ground_track, low_tilt_up, crane_up, crane_down, orbit_reveal, top_down
- set: outdoors, street, workshop, office, lab, hangar, room, sea, desert, space (keep the same set while the story stays in one place); time: day|night (default day)
- focus: what the camera looks at: "char:<cast id>" | "prop:<index in props>" | "sign" | "number" | "set"
- characters: up to 4 of {id (from cast), slot, expression, pose, facing?, flush?, steam?, talk?}
    slot: center, left, right, back, back_left, back_right, front; expression: neutral, smug, determined, angry, laugh, shock, worried, smirk, sleepy, blow
    pose: down, hips, point, up, cross, belly, flail, shrug, raise, wave, throw, hammer, knock, fan, grope, coin, flag, wheel, walk; facing: camera|left|right; flush=true face turns red (anger); steam=true steam from the head; talk=true lips move
- props: up to 3 of {type, slot, label?, action?}  type: crate, barrel, table, desk, chair, computer, phone, book, paper, money, coin, moneybag, gold, clock, lamp, drill, hammer, wrench, gear, lever, button, gauge, bottle, jar, bomb, rocket, car, truck, train, plane, boat, tree, house, tower, door, bed, globe, chart, trophy, key, lock, box, ladder, wheel, pipe, magnifier, flag, bag, cup, pizza, toilet, screen, dial, wing, rock, fire, ball
    slot: center, left, right, back, back_left, back_right, front, held ("held" = in the first character's hand); label = short text painted on it
    action: none, spin, shake, fall, break, rise, glow, drive, fly, bounce, open
- sign: null or {text (1-4 words, digits for numbers, Arabic or English), kind: board, screen, banner, tag, neon, paper, slot: back, left, right, front, held}
- number: null or a number to show on a counter (e.g. "40,000") -> use camera macro_insert with focus "number"
- fx: up to 2 of sparks, smoke, flash, steam, speedlines, confetti, rain, fire, sparkle, money_rain, dust, crack, shake
- sfx: up to 2 of whoosh, impact, thud, click, ding, bell, drill, laugh, crowd_laugh, wind, snap, steam, cash, pop, rip, crunch, engine, creak, alarm, typing, ticks, boing, riser, sizzle, splash, footsteps, gasp, trombone, crickets, explosion, hammer, glass, door, applause, heartbeat, ambience_street, ambience_workshop, ambience_office, ambience_sea, ambience_outdoors
- transition: cut|dissolve (cut almost always)


Times in an override: `"start": 0.0, "end": 0.67` (seconds) or `"from_word": 0, "to_word": 2`.

## Example shot
```json
{"start": 11.76, "end": 13.92, "camera": "low_tilt_up", "set": "hangar", "focus": "char:chief",
 "characters": [{"id": "chief", "slot": "center", "expression": "laugh", "pose": "belly", "talk": true}],
 "props": [], "sign": null, "number": null, "fx": [], "sfx": ["laugh"], "transition": "cut"}
```
Full example: `factory/inbox/wing-test/shotlist.override.json` (38 shots).

## What the library draws
- **sets**: outdoors, street, workshop, office, lab, hangar (apron + red hangar + white airliner), room, sea (boat deck on waves), desert, space (moon surface) — each by day or night
- **props**: generic parametric models (crate … ball). An unknown prop becomes a crate with its name stencilled on it.
- **signs**: board, screen, banner, tag, neon, paper — Arabic is shaped right-to-left (Cairo), English in Inter
- **number**: a glowing counter on a stand (for macro_insert on numbers)
- **fx**: sparks, smoke, flash (+ camera shake), steam, speedlines (2D overlay), confetti, money_rain, rain, fire, sparkle, dust, crack, shake
- **camera**: all moves of the bible, aimed automatically at `focus`, with a light handheld drift
