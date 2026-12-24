# CLAUDE.md — vienjunaid.com

Read this first when you start a session. It records the project, the owner's preferences, how the
code fits together, and the traps already hit. Keep it current when behavior or conventions change.

## What this is

**Vien Tran's** personal site (`vienjunaid.com`, GitHub Pages, repo `VienJunaid/landingpage`). It is a
portfolio in the look of his **RPi Dashboard** (`/Users/vien/Documents/Work/rpi-dashboard`): a
pixel-art / ASCII scene behind every page, Omarchy-style boxes on top, JetBrains Mono, and a theme
that follows the scene. Personal first, with the professional content (experience, projects, resume)
inside it.

- **Home:** the scene **follows the prayer times** (Atlanta). On top: the clock with the Hijri date,
  a rotating Quran verse, "VIEN TRAN" assembling in pixels, the Salah box, and a small intro card.
  - Tap a prayer in the Salah box to preview its scene (yellow ◀ = live, light blue ◆ = picked).
  - Tap the clock for **Settings**: scenery mode, the **horse journey** (on its own, or as the home
    background), home background, 24-hour time, verse on/off, glass blur.
  - Tap the verse for another verse.
- **About, Experience, Projects, Resume:** boxes of text over one scene each, with a pixel title.
- **Tools:** a browser of working browser tools, over one scene. Tap a tile to open that tool (a box
  like any other, just interactive instead of a static blurb); `◀ All tools` returns to the grid.
  Everything runs client-side — nothing is ever uploaded. See "Adding a tool" below.
- **Dock** (bottom middle, every page): the page links, and **▣ Background** to change that page's
  scene.
- **Scenery mode:** only the art. Tap left or right to browse every scene; a faint ✕ returns.
  It also has the scenes **with the couple** in them, each right after its place: `farooq-wedding`
  (the wedding portrait at the Al-Farooq arch) and `aqsa-fajr-couple`, `kaaba-dhuhr-couple`,
  `sophia-asr-couple`, `madinah-maghrib-couple`, `farooq-isha-couple`, `kazakh-meadow-couple`, and
  `journey-couple` (the horse journey, below).
- **Horse journey** (the dashboard's `journey` scene): the couple ride in the bottom-left corner while
  the world scrolls right to left through Al-Aqsa (dawn), Makkah (noon), Madinah (sunset) and Istanbul
  (night), 30 s each. Here it is two scenes: `journey` is the road and the places without the riders
  (in the ▣ Background picker like any place), and `journey-couple` has the riders. The Settings row
  **Horse journey** has two buttons, as on the dashboard: **scenery ▸** opens scenery mode on
  `journey-couple`; **as home ▸** makes `journey-couple` the visitor's home background, with the
  clock, verse, name and Salah box still on top (**home ✓** undoes it).

| Page | Default scene |
|---|---|
| Home | `aqsa-fajr`, `kaaba-dhuhr`, `sophia-asr`, `madinah-maghrib`, `farooq-isha` (by prayer) |
| About | `kazakh-meadow` |
| Experience | `madinah` |
| Projects | `haram-aerial` |
| Resume | `night-mosque` |
| Tools | `farooq-arch` |

Also available in the picker and scenery mode: `aqsa-sunset`, `journey`.

## Owner preferences (follow these)

- **Claude writes the code for this project.** The user asked for this explicitly. This overrides the
  global "hints only" memory, which applies to the user's coursework.
- **Match the dashboard.** When a style or behavior exists there, copy it rather than inventing one.
  CSS taken from its Svelte components is marked "dashboard" in `css/site.css`.
- **The couple's characters are in scenery mode only** (`vien-*`, `wife-*`, `bride-*`, `groom-*`).
  The owner chose this on 2026-10-10: every scene with the couple is synced as a separate scene
  (`variantOf` its place), shown in scenery mode and kept out of the ▣ Background picker, because
  page text would cover them. Pages and the home page show the places only; ask before changing
  that.
  - **One exception, asked for on 2026-10-13:** the horse journey with the riders
    (`journey-couple`) can be the **home** background, but only through Settings → Horse journey →
    "as home". It is still not in the ▣ Background picker, and no other page can show it
    (`sceneFor` in `js/app.js` allows it for the home page alone). The riders' assets are
    `rider-*`, in the sync script's `PERSONAL` list.
  - **Second exception, asked for on 2026-12-23:** the 3D home diorama (`js/diorama/`, on the
    `diorama` branch) shows the two of us twice, as small voxel figures with plain faces, in the
    Atlanta outfits (`vien-atlanta`, `wife-atlanta`): one couple by the fountain, one strolling the
    cross path. They are drawn in `js/diorama/scene.js` (`couple`), not taken from the synced assets.
    The Kaaba diorama (`js/diorama/kaaba.js`, asked for the same day) also has the two of us, walking
    the tawaf side by side among the pilgrims: him in white ihram, her in a white abaya and cream
    hijab. Nothing in that scene is clickable, out of respect. The Hagia Sophia diorama
    (`js/diorama/sophia.js`, asked for the same day) has the two of us strolling the garden path
    along the narthex in the Atlanta outfits; it too has nothing clickable. The Al-Aqsa Fajr
    diorama (`js/diorama/aqsa.js`) has the two of us walking with the worshippers to the Qibli
    mosque's porch, in the Atlanta outfits; nothing clickable either. The walkers of the look-only
    dioramas share `js/diorama/people.js`. The Madinah Maghrib diorama (`js/diorama/nabawi.js`, the
    Green Dome) has the two of us walking to Bab al-Salam in the Saudi clothes of the 2D Madinah
    couple (`vien-saudi`, `wife-saudi`); nothing clickable.
- **Faces are always plain** on any character, as in the dashboard.
- **Never type Quran text by hand.** Verses come from `data/verses.json`, which the sync script builds
  from the dashboard's `quran.json` (Tanzil, unmodified). The verse list is the dashboard's curated
  `verse.featured`.
- **No sound.** Nothing on the site plays audio.
- **Don't put the home location on the site.** Salah times use city-centre Atlanta coordinates in
  `js/config.js`, never the dashboard's `.env`.
- **Keep Vien's own words.** The page text was carried over from the old site as written; don't
  rewrite facts, dates or claims without being asked.
- **Don't commit or push without being asked.** The user does that.

## Run and deploy

```bash
python3 -m http.server 8000          # preview at http://localhost:8000 (file:// won't work: ES modules)
node tools/sync-dashboard.mjs        # pull engine, scenes, themes, fonts, verses from the dashboard
```

There is **no build step**. GitHub Pages serves the repo as it is (`CNAME` → vienjunaid.com), so
everything the sync writes is committed.

**Preview URL parameters:**

| Parameter | Effect |
|---|---|
| `?prayer=fajr\|dhuhr\|asr\|maghrib\|isha` | Force a prayer period on the home page |
| `&dawn=0..1` | Fajr sunrise progress |
| `?scene=<name>` | Open scenery mode on a scene |
| `&debug` | Renderer, grid size, FPS and ms per frame |
| `&renderer=canvas2d` | Use the fallback renderer |

**Direct scenery links:** `/scenery/?scene=<scene-id>` opens any scene by ID, and `/scenery-horse/`
opens `journey-couple`. The route entry pages embed the root app so GitHub Pages can serve these
static paths without rewrites. Scene links are listed in [SCENERY-LINKS.md](SCENERY-LINKS.md).

## Architecture (short version; see ARCHITECTURE.md)

```
index.html           every page's content, as plain HTML (also the no-JavaScript version)
css/site.css         boxes, layout, phone layout, no-JS fallback
js/config.js         pages and scenes, the name, Salah location, verse timing
js/app.js            pages, hash routing, clock, Salah, verse, settings, picker, scenery mode
js/scene-view.js     canvas + pixel wipe            (port of AsciiScene.svelte)
js/pixel-title.js    fly-in pixel titles            (port of PixelTitle.svelte)
js/prayer-times.js   adhan in the browser           (same shape as /api/prayer/today)
js/tools.js          the Tools page's browse ⇄ tool switch (js/tools-*.js are the tools themselves)
js/tools-pdf.js      the Tools page's PDF Converter card
js/tools-video.js    the Tools page's Video Converter card
js/tools-color.js    the Tools page's Color Converter card (no library: the browser is the parser)
js/tools-qr.js       the Tools page's QR Code Generator card
js/tools-image.js    the Tools page's Image Format Converter card
js/tools-qibla.js    the Tools page's Qibla Direction card (reuses adhan's own Qibla() bearing calc)
js/tools-pixelart.js the Tools page's Pixel Art / ASCII Art card
js/engine/           GENERATED: the dashboard's renderer, scenes and lib helpers, TS → JS
js/vendor/           adhan (MIT) is GENERATED, synced from the dashboard; pdf-lib, pdf.js, JSZip,
                     ffmpeg.wasm and qrcode (for js/tools-*.js) are vendored by hand (see
                     "Adding a tool")
data/                GENERATED: scenes.json (scenes + themes + backgrounds + characters), verses.json
fonts/               GENERATED: JetBrains Mono, Amiri Quran (OFL)
tools/               sync-dashboard.mjs
.claude/skills/      add-tool, add-page, test-in-browser — read these before the matching task
```

- **Generated folders are never edited here.** Change the dashboard, then run the sync.
- **Content is in the HTML**, not in JavaScript. `app.js` shows one `<section class="page">` at a
  time and animates it. Search engines and no-JS visitors get the whole document.
- **`html.js`** is set by an inline script in `<head>`. If the modules fail to load or `boot()`
  throws, it is removed and the site falls back to the plain document.
- **Routing is the URL hash** (`#about`). The dock links are ordinary anchors; `hashchange` calls
  `showPage`. Back and forward work.
- **Direct scenery routes** are static entry pages in `scenery/` and `scenery-horse/`; they embed
  `/index.html` and keep the current scene in the outer URL query string.
- **Visitor settings** live in `localStorage` (`site:prefs`): `hour24`, `verse`, `glass`, and
  `backgrounds` (page id → scene name). There is no server.
- **Panels on text pages are darker** than the dashboard's (`.content { --panel: … }`), because long
  text over a bright daytime theme needs more contrast. Home-page boxes match the dashboard exactly.

## Conventions

- **Adding a page, or an entry/card within one:** see the **add-page** skill
  (`.claude/skills/add-page/`) for the full recipe and templates.
- **Adding a scene:** build it in the dashboard, then sync. It appears in the picker automatically.
  If it has the couple in it, the sync also writes `<name>-couple` for scenery mode.
- **Class names:** `.label` belongs to Settings rows. Don't reuse it elsewhere (see Gotchas).
- **Adding a tool to the Tools page**, or extending an existing one: see the **add-tool** skill
  (`.claude/skills/add-tool/`) for the full recipe, the CSS classes to reuse, vendoring a library,
  and the pitfalls already hit. Short version: it's a browser of tools (`js/tools.js`), not a wall
  of cards; no backend ever exists here, so a tool needing a server, an API key, or to bypass a
  site's own access controls (a YouTube downloader is the precedent) gets declined, not built.

## Gotchas already hit

- **`let` before use in `boot()`:** function declarations inside `boot()` are hoisted, but the
  `let`/`const` they touch are not. `prayers` and `refreshPrayers` are declared at the top for this
  reason.
- **Don't recompute `period` inside `refreshPrayers`.** The one-second tick compares the new period
  with the stored one to switch the home scene; if the refresh overwrites it first, the scene never
  changes.
- **adhan reads the calendar day from the Date's local fields.** A visitor in another timezone can be
  on a different day than Atlanta, so `prayer-times.js` builds the date from Atlanta's day.
- **A `.label` class clash** made the Background button wrap into three lines (Settings' `.label` is
  a flex column). The dock's word is `.word`.
- **Resizing rebuilds every scene's static layers.** `scene-view.js` debounces `resize` and skips it
  when the grid size is unchanged. Pages scroll inside their own container, so a phone's URL bar
  doesn't resize the canvas.
- **Testing a change:** see the **test-in-browser** skill (`.claude/skills/test-in-browser/`) —
  this project has no test suite, so that skill *is* the testing process. Headless runs at ~14 fps
  (software rendering); CPU per frame is about 0.2 ms.
- **The journey costs more than the other scenes.** It redraws its sky, hills and ground in full
  every frame: about two to three times the per-frame cost of `kazakh-meadow` in the same headless
  test. It only runs when a visitor picks it. On an upright phone the screen is a narrow centre crop,
  so the horses run off both edges; the scene keeps both riders in view (`journey.ts`, the two
  `rider(...)` calls), and on the phone home page the boxes cover most of them.
- **`startLoop` returns `{ stop, setPaused }`**, not a bare stop function (the dashboard changed
  it). `scene-view.js` calls `loop.stop()`.
- **Don't pipe the sync script into `head`.** It deletes and rewrites `js/engine/` and then prints;
  a closed pipe kills it part-way. Let it run to the end.
- **Old template leftovers:** `assets/`, `Elements.txt` and `LICENSE.txt` are from the previous
  HTML5 UP template and are unused. They are the owner's to delete. A copy of the old page is at
  `/Users/vien/Documents/LandingPage/index.old.html`.

## Ideas not built yet

- The couple's pixel art on the home scenes (owner's call; they are in scenery mode already)
- Hijri and personal-calendar cards on the Projects (Haram) page, as on the dashboard
- A "prayer just started" banner in Arabic, as on the dashboard
- Pixelated versions of the project images
- A contact form
