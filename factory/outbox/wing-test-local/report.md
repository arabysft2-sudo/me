# QC report: wing-test-local

**ALL CHECKS PASS** · shot list source: local model (Qwen3.5-4B-Q4_K_M, llama.cpp)

- Download: https://github.com/arabysft2-sudo/me/releases/download/short-wing-test-local/wing-test-local.mp4
- Run: https://github.com/arabysft2-sudo/me/actions/runs/47574587922

| check | result | detail |
|---|---|---|
| frame count | PASS | 1893 frames, expected floor(63.11 x 30) = 1893 |
| duration | PASS | 63.100 s (voice 63.110 s) |
| format | PASS | 1080x1920 @ 30.0 fps |
| audio present | PASS | 1 audio stream(s) (voice + light SFX, no music) |
| captions inside frame | PASS | widest caption ≈589 px of 1000 available: «الميكانيكي» |
| pacing 33-38 shots/min | PASS | 35 shots, 33.3/min |
| most shots under 2 s (60%+) | PASS | 68.6% under 2 s, mean 1.8 s |
| nothing over 6 s | PASS | longest 3.22 s |
| first 3 s: 2-4 shots, no title | PASS | 3 shots start before 3 s |
| hard cuts 90%+ | PASS | 97.1% hard cuts |
| last shot held ~3 s | PASS | 3.22 s |
| signs / counters in scene | PASS | 25 signs, 0 counters |
| shots cover the voice exactly | PASS | contiguous from 0 to the end |

Cameras: dolly_push_in 15, ecu_face 5, macro_insert 5, medium 4, wide_establish 2, dolly_pull_out 2, low_tilt_up 1, orbit_reveal 1

![contact sheet](contact.jpg)

## Rules pass fixes

- shot 27: medium without a character -> macro_insert
- last shot: removed a shot it swallowed
- last shot held from 59.89s (3.22s)
- split shot 1 at 1.18s (first 3 s need 3 shots)

## LLM step

```json
{
 "provider": "local",
 "model": "Qwen3.5-4B-Q4_K_M",
 "segments": 35,
 "calls": 6,
 "attempts": 6,
 "leftover_errors": 0,
 "seconds": 626.8
}
```

Shot list: SHOTLIST.md / SHOTLIST.json in this folder.
