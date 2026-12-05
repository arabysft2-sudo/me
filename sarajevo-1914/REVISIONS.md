# Sarajevo 1914 — build log (2026-12-05)

Look: the genre's rig (kit cast: big white round heads, ink stick limbs, small costume bodies, hats), bright
saturated painted 3D sets, blue sky with clouds. Our own designs: Franz Ferdinand (pale-blue tunic, gold
epaulettes, plumed general's helmet, moustache), Sophie (white dress, wide hat with roses, red sash), the driver
(cap + goggles), Princip (brown jacket, dark mop of hair), the bomb thrower (maroon jacket, flat cap), a crowd of fez,
top-hat and summer-hat townspeople with black-yellow flags. Face-flush emotion added to the rig (red anger,
purple shock, pale when hit).

Rounds (stills checked side by side with the reference contacts):
1. First stills: WebGL context lost under swangle -> one plaster/stone/tiles/wood sheet each, tinted (GPU memory), shadow map 2048.
2. Quay houses faced the wrong way (built into the road) -> rotated; kit plaster's brick patches too dirty -> clean flat plaster.
3. Calendar hidden behind its backing; city wide blocked by south-bank roofs; crowd shot missed the crowd -> recomposed.
4. Driver close-ups behind the windscreen; Franz Joseph street turn looked at the sky; Princip outside his walk-away shot -> recomposed.
5. "2 m" label upside down; map labels buried under rising tiles (now ride the tiles); spark blew out; number stone too wide for a vertical frame (now "20 / مليون" portrait); war smoke dead before its shot.
6. Firing shot blocked by the car's lamps -> camera moved to the pavement; final crane ends over the river on the town.

Shots: 45 written, 6 joined into camera moves -> 39 shots (mean 1.65 s), 2 dissolves (the flashback in and out), rest hard cuts.
Render: Actions, 20 slices, --gl=swangle, quality 0 (one subframe: no motion blur; quality 1 was >10x slower on CPU GL).
