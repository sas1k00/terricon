# Karaganda Nutcracker art direction

Karaganda Nutcracker is a Christmas storybook arcade game set in an Alpine village at night. Build depth with cool mountain ridges, snowy pines, warm cottage windows, and a clear lane through the middle. Use rounded, irregular shapes, soft shading, and selective highlights. Reserve sharp edges for ice fractures, metal fittings, and other details that need them.

## Palette and materials

These colors are starting points. Adjust the light and shadow to suit the scene.

| Material or role | Approximate colors | Treatment |
| --- | --- | --- |
| Night and UI | Midnight navy `#10182F`, mountain blue `#293A55`, panel blue `#263751` | Keep distant scenery cool and quiet. Use deeper navy behind text. |
| Snow | Highlight `#E5EFF7`, shadow `#A8BED8` | Use rounded caps, soft blue-gray shadows, and irregular accumulation. Packed bricks have seams and chipped faces. Depleted road snow must still read as dark coal. |
| Ice | Cyan `#52A8D1`, glint `#C5FBFE` | Use translucent facets, thin fractures, and bright edges. Placed ice reads as a distinct cyan strip against snow and the broader black-ice weather glaze. |
| Wood | Warm brown `#70452E`, honey highlight `#D39B69` | Use beveled edges and a few grain strokes along each plank. Darken joins and undersides. |
| Metal | Steel `#96A4AD`, antique gold `#AD8559`, warm gold `#FFD080` | Use small, crisp highlights over darker edges. Save bright gold for royal fittings, lanterns, and priority accents. |
| Fabric and foliage | Crimson `#B92D3B`, plum shadow `#682A3D`, pine green `#234D40`, cream `#F7EAD5` | Show fabric through broad folds, warm lit edges, and darker undersides. Use cream for fur trim and readable type. |

## Mice, tools, and motion

- **Mice:** Start with rounded anatomy, oversized ears, small paws, an expressive face, and a curved tail where it fits. Use soft fur shading and restrained outlines. Keep the face visible around costume and equipment. Give each role one dominant prop or shape. The Mouseling reads as young through its large ears and compact body. The King reads as royal through his cape, crown, and scepter.
- **Readability:** Check the silhouette against snow at both ends of the lane, then check the portrait for clipped equipment. Keep tools aligned to their projected footprints. Use shape, contrast, and position as well as color to communicate armor loss, damage, expiration, selection, and invalid placement.
- **Animation:** Keep the feet anchored to the world projection. Use small loops for cloth, flames, and props, and short accents for damage and phase changes. Drive state changes from existing game state. Keep static scenery cached and avoid per-frame randomness for decoration.
- **Examples:** For a future armored mouse, make the helmet the strongest silhouette above its face and show the exposed ears immediately when the armor breaks, as the Thimble does. For a future directional tool, make the working surface and markings point the same way, as the Ramp's raised lip and chevrons do. Reuse that silhouette for the selector icon.

## UI and source of truth

Use deep navy surfaces, timber on title and section headers, thin antique-gold trim, cream type, and crimson primary actions. Use serif display headings and readable sans-serif labels, descriptions, and numbers. Keep decoration sparse and outside the play lane. Make focus, hover, press, selection, and unavailable states distinct. Check portrait and short landscape layouts, longer localized labels, and the scrollable encyclopedia.

| Area | Where to look |
| --- | --- |
| Mouse art | [pov/mouse-art.js](pov/mouse-art.js) defines anatomy, materials, and gear in `drawStoryMouse` and `drawStoryThimble`. [pov/pov.js](pov/pov.js) shares `drawMouseFigure` across gameplay, `drawIntro`, and `buildAlmanac`. Use `drawMouse` for world placement and effects. |
| Construction art | [pov/piece-art.js](pov/piece-art.js) contains `paintPiece` and `wallDamageStage`. In `pov.js`, `drawPiece` projects the art and previews, and `buildToolIcons` renders the same art in miniature. |
| UI | [index.html](index.html) defines the construction panel, controls, and menu markup. [css/pov-menus.css](css/pov-menus.css) styles menus, difficulty, results, and the encyclopedia. In `pov.js`, `drawHud`, `drawKingHealth`, `drawWeather`, and `drawIntro` define the canvas UI. |
| Story | [pov/story-art.js](pov/story-art.js) holds the Nutcracker (`drawStoryNutcracker`, built from the same primitives and units as `drawStoryMouse`), the terricon, the mine headframe, and the mine tunnel. [pov/cutscene.js](pov/cutscene.js) composes the three opening panels from these, `storyPainters`, and `drawStoryMouse`. |
| Environment | [pov/scenery.js](pov/scenery.js) paints the village, sky, and terrain; `storyPainters` exposes its pines, drifts, cottages, lanterns, glows, and shadows for other scenes. [pov/road-art.js](pov/road-art.js) defines the road snow, mountain pass, and roadside timber and lanterns. The current POV artwork is drawn in Canvas. |
