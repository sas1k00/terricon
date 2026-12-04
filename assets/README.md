# Art hand-off (for the designer)

The game currently draws everything with vector placeholders, so it is fully playable without any file here.
To replace a placeholder: put a **transparent PNG** in this folder and register it in `manifest.json`:

```json
{
  "tree": "tree.png",
  "nutcracker": "nutcracker.png",
  "snowman1": "snowman1.png",
  "mouse_m": "mouse.png"
}
```

Reload the page – no code changes needed. Anything not listed keeps its placeholder, so you can swap things one at a time.
Paths in the manifest are relative to this folder. SVG / WebP also work.

## Sprite names and on-screen size

Sizes are in game pixels (one tile = 64 × 64). Export at **2×** for crisp rendering on retina screens; the game scales the image to the size below. Every sprite is drawn **centred** on its tile.

| Name | Size (w × h) | Notes |
|---|---|---|
| `tree` | 96 × 109 | the Christmas tree the mice attack (bottom-right of the map) |
| `nutcracker` | 44 × 66 | hero standing next to the tree |
| `stove` | 58 × 58 | coal stove (heat ring is drawn by the game) |
| `yurt` | 64 × 64 | decoration (blocks a tile) |
| `headframe` | 64 × 64 | mine headframe decoration |
| `snowman1` | 52 × 70 | small snowman (shrinks up to 14 % as it melts) |
| `snowman2` | 60 × 83 | medium |
| `snowman3` | 68 × 96 | big (also drawn above its tile) |
| `mouse_m` | 40 × 32 | normal mouse – **faces right**, the game mirrors it when it walks left |
| `mouse_f` | 34 × 27 | scout (scaled ×0.85) |
| `mouse_x` | 46 × 37 | Karaganda miner with a coal helmet (×1.15) |
| `mouse_K` | 76 × 61 | Mouse King (×1.9) |

Not yet replaceable (still code-drawn): snow tiles, path tiles, traps, projectiles, particles, the mouse hole.
Ask the dev if you want any of those exposed as sprites too.

## Menus, HUD and colours

All menu / HUD styling is in `css/style.css`; the palette is the CSS variables at the top (`--red`, `--gold`, `--cream`, `--ice`, `--panel`). Screens are plain HTML in `index.html`, so they can be restyled freely.

## Licences

Everything you add must be your own work or CC0 / CC-BY (or similar). **Add each source to the *Credits* section of the root `README.md`.**
