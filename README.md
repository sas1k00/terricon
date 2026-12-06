# Nutcracker: Snow Night · Щелкунчик: Снежная ночь · Жаңғақ шағушы: Қарлы түн

A snow-powered tower defense for the **Terricon Valley Christmas game jam**.

- **Theme #11** – The Nutcracker and the Mouse King (night toy battle, tactics / tower defense)
- **Twist #7** – Snow decides everything (build, roll, melt, slide)

**Play:** https://sas1k00.github.io/terricon/ — opens **Karaganda Nutcracker** (the main game). The first prototype, the top-down
tower defense, is at https://sas1k00.github.io/terricon/td/. No install; works in any desktop or phone browser (turn the phone sideways).

> Кратко (RU): браузерная tower defense. Снег — единственный ресурс и оружие: катаешь снежный ком по клеткам, отпускаешь — получается снеговик; чем длиннее путь кома, тем сильнее снеговик. Печки на карагандинском угле и мыши-шахтёры топят снеговиков. Три уровня, босс — Мышиный король. Языки: қазақша / русский / English.

## Main game: Karaganda Nutcracker (site root, code in `pov/`)

First-person view from the top of a snowy **terricon**: hold to pack a snowball (longer = bigger), aim with the mouse or finger, release —
the ball rolls downhill, **grows on fresh snow, shrinks on bare coal**, and bowls over mice climbing to the tree. Survive until the
midnight bell (2.5 minutes). Plants-vs-Zombies-style roster, each with its own counter (new types get a "new mouse!" card; all are in
the in-game almanac): torch mouse (melts the slope), thimble mouse (helmet takes one hit), skier (zigzags), shield mouse (pot lid, needs a
big ball), gift mouse (bursts into 3 mouselings), jumper (vaults the first small ball on a candy cane), Karaganda miner (tunnels under
the snow), drummer (speeds up mice nearby), and the Mouse King.
**Build phase** (tactics layer): before each of the 3 waves the mice freeze and you spend snow — the same snow you throw — on
snow walls (mice go around or gnaw through, bunching up for combos), ramps (your ball hops and lands as an avalanche that knocks down
everything in the splash, shields included; the aim line shows the landing ring) and ice strips (rails that steer and speed up balls;
mice slip and slide back).
**The Nutcracker's Crack!** He stands by the tree; tap him, the nut button or Space: a golden shockwave over the last stretch of the
slope knocks out plain mice, pops thimbles and throws everyone else back, dazed (the King only staggers). Recharges in 20/25/30 s
(easy/normal/hard).
Pseudo-3D on a 2D canvas, so every object can be a flat 2D sprite. The first game on a device opens with a short three-panel story (miners, the terricon, the Mouse King's army in the old shaft, the Nutcracker waking up; skippable, replay with the Story button), then a guided 20-second tutorial (replay it from the start screen).

## How to play the tower defense prototype (`/td/`)

| Action | Mouse / touch |
|---|---|
| **Roll** a snowball | Press on a snow tile and drag across neighbouring snow tiles. Every tile adds 1 snow (max 7). Drag back to undo. |
| **Build a snowman** | Release on the last tile. Size grows with the ball: 1–2 small · 3–4 medium · 5–7 big (splash damage). |
| **Make a trap** | Release the ball on the mice trail. Small = snowdrift (slows). 3+ = ice (mice slip and fall, taking extra damage). |
| **Repack** | Tap a snowman: it absorbs 1 snow from a neighbouring tile (grows / stops melting). |
| **Crack!** | Tap the Nutcracker (or Space): hits and stuns every mouse near the tree. 22 s cooldown. |
| Other keys | `P`/`Esc` pause · `M` mute |

Stop the mice from reaching the Christmas tree. Survive every wave of the level to win; the score carries across levels.

## How the theme and twist live in the mechanics

- **Snow is the only resource.** Snow falls on the board over time; there is no gold or mana.
- **Roll** – the ball grows as you drag it, so *how* you roll decides *what* you get.
- **Build** – snowmen are the only towers; tiles are limited, so big balls matter.
- **Melt** – coal stoves (and Karaganda miner mice with helmets, and the Mouse King) melt snowmen around them. Placement and repacking are real decisions.
- **Slide** – ice traps make mice slip and take +50 % damage.
- **The Nutcracker** is the last-line hero ability; **the Mouse King** is the final boss (summons mice; towers prioritise him).

Kazakhstan / Karaganda touches: coal stoves and helmeted miner mice, a mine headframe, yurts with a shanyrak, a dombra-style menu tune, full Kazakh localisation.

## Run locally

ES modules need an HTTP server (double-clicking `index.html` will not work):

```bash
npm start            # = python3 -m http.server 8080   → http://localhost:8080 (Karaganda Nutcracker), /td/ (tower defense)
```

No build step, no dependencies. Total size is well under 1 MB.

## Deploy

It is a static site. GitHub Pages: *Settings → Pages → Deploy from a branch → `main`, folder `/ (root)`* → https://sas1k00.github.io/terricon/. Itch.io (upload as HTML5 zip) or Netlify/Vercel drag-and-drop also work.

## Tests & balance

```bash
npm test             # validates level data and checks that a bot can beat all 3 levels
node tests/sim.mjs 3 24 human     # level 3, 24 runs, "human-paced" bot
```

`tests/sim.mjs` plays the real game logic headlessly with bots of different skill (`smart`, `human`, `casual`, `naive`, `bad`). Balance numbers live in `js/levels.js`.

## Project layout

```
index.html          Karaganda Nutcracker page (main game; menus, build bar, tutorial bubble)
pov/pov.js          Karaganda Nutcracker: everything (projection, physics, mice, build phase, tutorial, rendering)
pov/index.html      redirect for old /pov/ links
td/index.html       tower-defense prototype page (start / intro / pause / result)
css/style.css       tower-defense menu & HUD styling (CSS variables at the top)
js/main.js          tower-defense UI glue, input, game loop
js/game.js          game rules (no DOM / drawing)
js/render.js        canvas drawing (vector placeholders + sprite hooks)
js/levels.js        levels, waves, mouse/tower stats
js/i18n.js          kk / ru / en strings
js/audio.js         procedural music + SFX (WebAudio), shared by both games
js/sprites.js       optional sprite loader (assets/manifest.json)
assets/             drop-in art, see assets/README.md
tests/sim.mjs       headless balance + sanity tests
```

## Requirement checklist (from the brief)

- [x] Start screen with the title and a **Play** button
- [x] Goal + in-game tutorial (level 1 is a guided tutorial with animated hints)
- [x] Complete loop: win / lose, result screen, retry / next level / menu
- [x] Playable session of ~3–10 min (3 levels, ~2.5 min each)
- [x] Theme and twist in the mechanics (see above)
- [x] Sound: background music + SFX for every key action
- [x] Runs in the browser, < 1 MB, 60 FPS on a laptop without a discrete GPU
- [x] Bonus: several levels with rising difficulty · score + local top 5 · kk/ru/en · mobile (touch) · Karaganda / Kazakhstan easter eggs

## Credits & licences

- **Code:** written during the hackathon by the team, plain JavaScript, no libraries.
- **Graphics:** all drawn in code (Canvas 2D vector shapes). *(Update here if the team adds sprites to `assets/`.)*
- **Sound & music:** synthesised at runtime with the WebAudio API, except three short recordings. The tune in levels 1–2 is the public-domain melody *Jingle Bells* (J. Pierpont, 1857). Menu and boss themes are original.
- **Story music:** "Jingle Bells" by Kevin MacLeod ([incompetech.com](https://incompetech.com)), licensed under [Creative Commons: By Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). Trimmed to 45 s, faded out and converted to mono (`assets/music/jingle-bells-kevin-macleod.mp3`).
- **Black-ice music:** "Fairy Dance" by abramovichalex, from [Pixabay](https://pixabay.com/music/), under the [Pixabay Content License](https://pixabay.com/service/license-summary/). A 20 s cut, faded and converted to mono (`assets/music/fairy-dance-abramovichalex.mp3`).
- **Victory music:** "Christmas Orchestra Magic: Festive Splendor" by lilliben, from [Pixabay](https://pixabay.com/music/), under the [Pixabay Content License](https://pixabay.com/service/license-summary/). A 15 s cut of the finale, faded and converted to mono (`assets/music/festive-splendor-lilliben.mp3`).
- **Fonts:** system fonts only.
