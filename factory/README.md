# Shorts Factory · مصنع الشورتات

**العربي تحت · English below**

## بالعربي

أي إيجنت يحط ملف الصوت + ملف توقيت الكلمات في الريبو، والبرنامج لوحده يطلع الشورت النهائي حسب الـ Production Bible (`factory/BIBLE.md`).

### إزاي تبعت شغلانة (Job)
1. اعمل فولدر جديد: `factory/inbox/<اسم-الشغلانة>/` (حروف إنجليزي صغيرة وأرقام وشرطة، مثلًا `oil-sailors-01`).
2. حط فيه:
   - `voice.wav` (أو `voice.mp3`) — الفويس كما هو، من غير موسيقى.
   - `timestamps.txt` — كلمة في كل سطر بالشكل ده بالظبط:
     `[00:00.00 --> 00:00.21] كلمة`
   - اختياري: `notes.txt` — أول سطر = عنوان القصة، وبعده ملاحظات (الشخصيات، المكان، الفكرة).
   - اختياري: `shotlist.override.json` — لو عايز تفرض Shot List جاهزة (الشكل في `factory/DSL.md`)، ساعتها مفيش موديل بيشتغل.
3. اعمل commit و push. الـ push ده بيشغّل الـ workflow **Shorts Factory** لوحده. (شغلانة واحدة في كل push.)
   - أو من تبويب Actions → Shorts Factory → Run workflow واكتب اسم الشغلانة.

### النتيجة بتطلع فين
- **رابط تحميل عام:** GitHub Release اسمه `short-<اسم-الشغلانة>` وفيه `<اسم-الشغلانة>.mp4`:
  `https://github.com/arabysft2-sudo/me/releases/download/short-<job>/<job>.mp4`
- **في الريبو:** `factory/outbox/<job>/` فيه `report.md` (تقرير الجودة)، `SHOTLIST.md` و`SHOTLIST.json`، `contact.jpg` و`stills/` (8 فريمات).
- **Artifact** اسمه `final-video` في صفحة الـ run (30 يوم).

### المفتاح (اختياري) — 3 إعدادات
من Settings → Secrets and variables → Actions:
- **Secret** `LLM_API_KEY` = مفتاح الـ API.
- **Variable** `LLM_BASE_URL` و **Variable** `LLM_MODEL` (أو Variable `LLM_PRESET` باسم من الجدول تحت).

من غير مفتاح: المصنع بيشغّل موديل صغير مفتوح **جوه السيرفر بتاع GitHub نفسه** (Qwen3.5-4B عن طريق llama.cpp) — مجاني بس أبطأ وأضعف شوية. لو المفتاح موجود بيستخدم الـ API.

## English

An agent drops a voice file + a word-timestamps file into the repo; the program alone produces the final Short, following the production bible (`factory/BIBLE.md`).

### Submitting a job
1. Create `factory/inbox/<job-name>/` (lowercase letters, digits, dashes).
2. Put in it:
   - `voice.wav` (or `voice.mp3`): the narration, untouched, no music.
   - `timestamps.txt`: one word per line, exactly `[00:00.00 --> 00:00.21] word` (mm:ss.cc).
   - optional `notes.txt`: first line = title, then story notes (characters, places, the idea).
   - optional `shotlist.override.json`: a ready shot list in the scene DSL (`factory/DSL.md`); no model runs.
3. Commit and push. The push starts the **Shorts Factory** workflow (one job per push). Or Actions → Shorts Factory → Run workflow with the job name (`ignore_override: true` tests the model path on a job that has an override).

### Where the output appears
- **Public download:** GitHub Release `short-<job>` with `<job>.mp4`: `https://github.com/arabysft2-sudo/me/releases/download/short-<job>/<job>.mp4`
- **In the repo:** `factory/outbox/<job>/`: `report.md` (QC), `SHOTLIST.md` / `.json`, `contact.jpg`, `stills/` (8 frames), `qc.json`, `prepare.json`.
- **Artifact** `final-video` on the run page (30 days). The run summary shows the shot list and the QC report.

### The model: three settings
Settings → Secrets and variables → Actions:

| kind | name | value |
|---|---|---|
| Secret | `LLM_API_KEY` | your API key |
| Variable | `LLM_BASE_URL` | the provider's OpenAI-compatible base URL |
| Variable | `LLM_MODEL` | the model id |

Or set Variable `LLM_PRESET` to one of the presets below instead of the two variables. Optional variables: `LLM_CHUNK` (segments per call, 0 = all at once), `LLM_SCHEMA_MODE` (`json_object` default, `json_schema`, `none`), `LLM_VISION` (`1`/`0` to force the stills review on/off).

| preset | base URL | model | notes |
|---|---|---|---|
| `google` (default) | `https://generativelanguage.googleapis.com/v1beta/openai/` | `gemini-4-hydrogen` | Google AI Studio key; accepts images (stills review on) |
| `nvidia` | `https://integrate.api.nvidia.com/v1` | `z-ai/glm-5.3-flash` | NVIDIA build key |
| `nvidia-kimi` | `https://integrate.api.nvidia.com/v1` | `moonshotai/kimi-k3.1-pro` | NVIDIA build key |
| `openrouter-qwen` | `https://openrouter.ai/api/v1` | `qwen/qwen4-35b-a3b` | Qwen4-35B-A3B, multimodal: also reviews the stills |
| `qwen-cloud` | `https://ap-southeast-1.maas.qwencloudapi.com/compatible-mode/v1` | `qwen4-35b-a3b` | Qwen Cloud key; multimodal: also reviews the stills |

**No key set:** the workflow runs a small open model inside the Actions runner: **Qwen3.5-4B (Apache-2.0, run with thinking off), GGUF Q4_K_M (~2.7 GB)** on llama.cpp `llama-server` (CPU, 4 vCPU), cached with `actions/cache`. Its output is constrained to the shot-list JSON schema (llama.cpp turns the schema into a grammar), the shots come in chunks of 8 segments, and the rules pass runs after it. Free, slower, and less inventive than a big API model.

**Stills review:** when the API model accepts images (Gemini, Qwen4-35B-A3B, …) the QC step sends it the contact sheet of 8 stills and adds its notes to `report.md`. Advisory only; it never blocks.

### How it works
```
inbox/<job>/ ──push──► prepare ─────────────────────────► render ×20 ──► assemble
                       │ timestamps → phrase segments     │ three.js in   │ ffmpeg 30 fps, exactly
                       │ shot list: override | API | local│ Remotion,     │ floor(duration×30) frames,
                       │   LLM (JSON schema, repair ×3)   │ PNG slices    │ AAC, QC report + stills,
                       │ enforce.py: the bible's numbers  │               │ outbox commit, Release MP4
                       │ sfx.py: voice untouched + SFX    │               │
```
- `pipeline/llm.py`: provider-agnostic OpenAI-compatible client, segmentation, schema validation + repair.
- `pipeline/enforce.py`: the deterministic rules (cuts on word starts, 0.4–4.5 s shots, 33–38 shots/min, ≥3 shots in the first 3 s, camera moving at frame 0, last shot ≥3 s, ≤8% dissolves, a counter for every number, unknown values mapped to allowed ones).
- `pipeline/sfx.py`: a synthesised SFX library (no samples), cued per shot, ducked under the words; voice samples untouched; no music.
- `pipeline/qc.py`: frame count, duration, format, audio, caption width, checklist, stills, optional vision review.
- `renderer/`: the generic library on the style-short kit engine (wing-v2): `src/factory/sets.ts`, `props.ts`, `film.ts` (cast, cameras, signs, counters, fx), `looks.ts`; captions in `src/Captions.tsx` (Cairo 900, one word, 70% height, RTL).

### Local run
```bash
pip install numpy scipy pillow jsonschema            # + ffmpeg
python3 factory/pipeline/prepare.py --job wing-test --install
cd factory/renderer && npm install && npx remotion studio   # or: node scripts/stills.mjs 0 300 --id Short
python3 factory/pipeline/tests/test_pipeline.py      # unit tests (mocked LLM)
```

### Limits
- The library is generic: it reads clearly and follows the grammar, but it will not match a hand-built film's specific props (a particular aircraft wing's crack, a branded machine). For a hero prop, add a builder to `renderer/src/factory/props.ts` once and every later job can use it.
- Characters are billboards (they always face the camera); over-the-shoulder shots show the near character from the front, softened by depth of field.
- One job per push. Renders take roughly 20–40 minutes on the free runners (20 parallel CPU slices).
