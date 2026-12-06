# Team zones / Зоны ответственности

Two people, each with their own Claude Code, push to the same branch. To avoid merge conflicts, each owns a zone.
Do not edit the other person's zone without agreeing in chat first.

| Zone | Owner | What's inside |
|---|---|---|
| Gameplay & balance | A | `pov/pov.js`: `update*`, spawning, `MICE`, `UNLOCK`, `BUILDS`, `PACKS`, `KING_AT`, `GAME_TIME`, ball physics |
| UI & content | B | `index.html`, menus, result screen, high scores, i18n strings (`STR`, `MSTR` in `pov/pov.js`), `README.md` |

## Rules
- Small commits; push right after each finished change.
- `git pull --rebase` before every push. Never `git push --force`.
- The deploy branch must always be playable: no console errors, the game reaches the result screen.

## In progress
- A: session length 150 → 210 s (brief requires 3–10 min); whole schedule stretched by `TS`.
- A: HUD clock runs 18:00 → 00:00 over the night (FNAF-style), `CLOCK_START` in pov/pov.js.
- A: each new hour: soft chime (`audio.sfx.chime`, new in js/audio.js) + clock swells gold.
- A (agreed in chat, B's zone): coal hint — `how3` text + one-time `coal` banner after the tutorial; banners now shrink/wrap to fit phones.
- A: mice drawn bigger (×1.35 on phones, ×1.15 desktop), hitbox ×1.15.
- A (agreed in chat): random night events in `pov/pov.js` (`EVENTS`, `EV`, `updateEvent`, `drawDark`): snowfall, black ice (+ skater mouse `k`), moon gone (darkness), coal dust. Strings `ev_*` added in all 3 languages.
- A (agreed in chat, B's zone): pause button + Esc/P, auto-pause when the tab is hidden, pause card (resume / main menu), "main menu" on the result card. New ids in `index.html`: `#pause`, `#card-pause`, `#btn-resume`, `#btn-menu`, `#btn-menu-end`.
- A: every night is randomised (`makePlan` in pov/pov.js): 2 early + 2 mid + 1 late special mice in shuffled order at random times, 4 packs at random times in random formations (wedge / line / column / blob), King at a random time with 2 escorts from that night's roster. Night events (`EVENTS`) unchanged.
- A: snow economy: regen 2.0 → 1.2/s, reserve 10 → 12; a ball's price follows its size (`ballCost`: smallest 1, largest 6; the held ball shows ❄price). Regular spawns thinned (`5.0 - 1.6p`), tree lives 8 → 10. Bot check: skilled play wins about half the nights, casual play runs dry around 3:00.
- A: difficulty levels Easy / Normal / Hard (`DIFFS` in pov/pov.js): snow regen 1.6 / 1.2 / 1.0, tree lives 14 / 10 / 7, spawn rate ×0.74 / ×1 / ×1.25, mouse speed ×0.85 / ×1 / ×1.12, King hits 2 / 3 / 4. Bot check: Easy is won by skilled play every time and by casual play half the time.
- A (B's zone — please confirm, B): difficulty selector on the start card (`.diff` buttons + `#diff-tip` in index.html, strings `d_*` in STR), best score kept per difficulty (`nsn_pov_best_<diff>`), difficulty shown on the result card.

- A (agreed in chat): sound pass — menu music on first tap, boss theme while the King lives, own stings for each event / new mouse / build start / fight, longer win fanfare and sad-trombone lose (js/audio.js).
- A: walls vs mouse size: the narrowest gap allowed between two walls is now one plain mouse's drawn width (`WALL_GAP` ≈ 1.02 world units, from `BODY_W` measured off mouse-art.js at the phone scale). Mice collide with walls by their drawn width, pick a side they actually fit past (`wallDetour`), slide along a wall instead of drifting into it, and wider mice (torch, miner, shield, skier) go around the outer end. A wall placed too close shows ↔.
- A: tree lives per difficulty: Easy 7, Normal 5, Hard 3 (was 14 / 10 / 7). The Mouse King reaching the tree still costs 3 lives, so on Hard he ends the night. Bot check: skilled play wins Easy every time; Normal and Hard were not won by the bots.
- A (B's zone, asked by the team lead): game renamed to Karaganda Nutcracker (kk: Қарағанды Жаңғақ шағушысы, ru: Карагандинский Щелкунчик) in `STR.title`, `<title>`, README, ART_DIRECTION; the "Prototype · feel test" tag (`feel` string, `.tag` line in index.html) removed from the start card.
- A (asked by the team lead; touches Zhangir's art files and B's menus/strings): opening story cutscene, 3 panels (Christmas Eve in Karaganda · Deep in the abandoned shaft · At nightfall the toys come alive). New `pov/story-art.js` (Nutcracker figure, terricon, headframe, mine tunnel) and `pov/cutscene.js`; `pov/scenery.js` painters moved into an exported `storyPainters` (backdrop verified pixel-identical); `pov/mouse-art.js` now exports its drawing primitives. Plays once before the first Play, Skip anytime, a "Story" button replays it. Strings `story*` in STR; markup `#story` and `#btn-story` in index.html; styles at the end of css/pov-menus.css. Kazakh story text needs a native speaker's check.
- A (asked by the team lead; touches B's index.html and strings): **Nutcracker "Crack!" ability**. The Nutcracker (`drawStoryNutcracker` from story-art.js) now stands by the tree at the bottom-left of the slope. Crack sends a golden shockwave over the last 8 m before the tree: plain mice, mouselings and skaters are knocked out (as a combo), the thimble pops off, everyone else (shield, torch, drummer, jumper, gift...) is pushed back 4 m and stunned 1.2 s (stars over the head); the King is only pushed 2 m, no damage. Cooldown per difficulty `DIFFS[*].crack` (easy 20 s, normal 25 s, hard 30 s), first charge 12 s into the night, disabled in the build phase. Controls: nut button above pause (`#crack`, cooldown ring), Space, or tap the Nutcracker. Strings `crack`, `crackReady`, `how6` (+ an li in the start-card rules). Balance: bot on Normal 1/8 wins with Crack vs 0/8 without.

- A (agreed in chat): ending animations — win: midnight blast sweeps the mice away, fireworks, the Nutcracker dances a jig; loss: ornaments shatter, the Nutcracker topples, mice hop for joy, red dusk. Result card after ~3 s or on a tap (`startEnding` / `updateEnding` / `drawEnding` in pov/pov.js; `firework`, `burst`, `crash`, `miceLaugh` in js/audio.js).
