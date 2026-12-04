# Musée 2046 — design handoff for Claude Code

Nuit de l'Info 2026. Visual design of the site, made on the Design canvas: https://claude.ai/artifact/4uroN81QhJgkwEUFsN8udc

The design doc (`docs/superpowers/specs/2026-12-03-musee-2046-design.md`) is still the source of truth for content, behaviour, architecture, testing and git rules. **This file is the source of truth for the look, and it overrides the doc wherever the two disagree.** Section 1 lists every override.

## 0. What's in this folder

| File | What it is |
|---|---|
| `HANDOFF.md` | This spec. Read it first. |
| `tokens.css` | Every colour, font, radius, glass and button value, ready to import in `app/layout.tsx`. |
| `artboards/*.dc.html` | In `../musee-design-reference/` (outside the repo) and the live canvas https://claude.ai/artifact/4uroN81QhJgkwEUFsN8udc. The 22 artboards, as source. They need the canvas runtime, so they won't render on their own. Read them for exact markup, copy and inline style values. |
| `artboards/canvas.json` | In `../musee-design-reference/`. Artboard list with titles. |
| `reference/mockup_renderer.py` | In `../musee-design-reference/`. The Python projection code that drew the 3D mockups. It holds every scene constant (camera, distances, pillar shape, fog, emergence curve). Port the numbers to Three.js; don't port the code. |

Artboards to read, by topic:

| Topic | Artboards |
|---|---|
| Landing | `Main`, `MobileLanding` |
| The drop (page becomes the floor) | `Drop` |
| The walk | `HallEntrance`, `HallWalk`, `MobileHall` |
| Pillars rising and items floating | `Pillars` |
| Hover rotation, click flight into the vitrine | `Interaction` |
| Exhibit panel (cartel) | `ExhibitPanel`, `MobilePanel` |
| The guard | `GuardStart`, `GuardChat`, `GuardVerdict`, `MobileGuard` |
| Visitor pass | `Badges`, `BadgeInHall` |
| Final item and lie detector | `DetectorApproach`, `DetectorPanel`, `DetectorEmpty`, `DetectorResult` |
| Accessible 2D visit | `VisiteAccessible` |
| Every token and component | `StyleSheet` |

## 1. Overrides to the design doc

1. **Open air, not a hall.** There are no walls and no ceiling. The museum is an esplanade of white quartz under a navy dusk sky, running to a real horizon. Doc §5.3 hall geometry (6 m × 5 m) no longer applies.
2. **No themes.** No theme arches, sections or signs. The museum only advances through time. Keep `theme` in the data if you like, but never show it. The exhibit panel shows *Année / Où / Qui*, so the `Exhibit` type gains a `where: string` field.
3. **Nothing painted on the floor.** No year markings, no timeline axis. Progress shows only in the HUD timeline bar.
4. **A royal road.** The walkway is crimson polished marble with a double gold border, gold crossbars every 3 m and an inlaid gold diamond every 6 m. It contrasts with the white quartz ground either side.
5. **Exhibits stand outside the road**, on fluted Ionic columns in white and grey marble, at X = ±4.6 m.
6. **Items float** 32 cm above their column and bob.
7. **Columns rise out of the ground** as you approach, and sink back once passed.
8. **Hover makes the item rotate in place. Click makes the 3D item fly into the panel's glass vitrine**, where it keeps rotating and can be dragged. This replaces the doc's "hover brightens spotlight".
9. **The final item (the lie detector) is an ordinary item on an ordinary column**, standing at the end of the road on the centre line (X = 0). It is not on a back wall. When the visitor reaches it, the whole scene goes dark and the item is lit by one spotlight.
10. **No visible scroll bar.** Keep native scrolling and hide the bar.
11. **Look:** fonts, palette, radii, buttons and ornaments as in sections 3 and 4 below.

## 2. The 3D scene

Units are metres. The world Z axis points down the road (in Three.js, put the camera on +Z looking toward −Z, or flip the sign of every Z below).

### Camera and perspective

- Eye height 1.8 m above the floor (floor at Y = −1.8 when the eye is at Y = 0).
- The camera looks level, straight down the road, so the vanishing point is the exact centre of the viewport and the horizon is the horizontal centre line.
- Vertical FOV 60°.
- On portrait phones, widen it (the mockup uses about 110° vertical, i.e. focal length 300 px at 844 px tall) so the columns at ±4.6 m are visible. Compute it from the aspect ratio rather than hard-coding it.
- Scroll mapping (doc §5.3 ranges are kept):
  - p 0 → 0.12: the drop.
  - p 0.12 → 0.92: camera Z from −3.12 to 42.5.
  - p 0.92 → 1: arrival at the final item and the darkening.
  - Damp the camera.

### Ground and road

- **Floor:** an infinite plane of white quartz (#F4F2EE) in 1.5 m square tiles.
  - Each tile has a lighter bevelled inset (Minecraft quartz-block feel), seams at about 9% navy, and the odd faint grey vein.
  - A procedural or baked texture is fine.
- **Road:** half-width 2.88 m (see the drop below), from Z = 3.6 (the end of the entrance mat) to the horizon.
  - Crimson gradient from #A3203F near the camera to #3E0716 far away, with a soft white sheen strip down the middle.
  - Gold double border: lines at |X| = 2.88 (5 cm) and |X| = 2.68 (2.5 cm).
  - Dotted gold guide lines at |X| = 1.9.
  - Gold crossbars every 3 m.
  - Inlaid gold diamond (outline plus filled core) every 6 m on the centre line.
- **Entrance mat:** quartz, Z 0 → 3.6, as wide as the road. It shows the landing title, because it *is* the landing page lying flat.

### Sky and horizon

- **Sky:** a vertical gradient #070D26 (top) → #16265A → #4E78A8 → #9ED8EE at the horizon, with a few dim stars in the upper 70%.
- **Horizon haze:** a band of ice (#9ED8EE fading to #EAF4F8) along the horizon line, plus a soft glow at the vanishing point.
- **Fog:** everything fades in from the haze. Opacity is 0 beyond 42 m and 1 under 15 m, linear in between. Three.js `Fog(#CFE6EF, 15, 42)` is a good start; tune it so the floor melts into the haze too.

### Exhibits

- **Placement:**
  - Exhibit Z = 4.6 + (year − 2006).
  - Sides alternate: X = −4.6 or +4.6.
  - The final item sits at Z = 48, X = 0.
- **Column**, base to top, 2.2 m in all:
  - square plinth, 1.0 × 0.22 m
  - two torus mouldings
  - fluted shaft, 0.62 m tapering to 0.54 m, 1.5 m tall, 8 flutes
  - a gold necking ring
  - echinus
  - two Ionic volutes with gold centres
  - abacus, 1.1 m
  - Material: white to grey marble with faint veins.
- **Floating:**
  - The item hovers 0.32 m above the abacus.
  - It bobs ±6 cm on a 3 s ease-in-out loop.
  - A soft navy contact shadow on the abacus breathes with it, with a faint ice glow and two or three sparks under the item.
- **Rising and sinking** (`emerge(r)`, where r is the distance along Z from camera to column):
  - At r ≤ 13 m the column stands fully up.
  - Between 13 and 30 m it rises linearly out of the ground.
  - At r ≥ 30 m it is fully underground, and only a gold ring with a dark opening shows in the quartz.
  - Once passed, it sinks back by the same curve.
  - Tie it to distance, not time, so scrolling back raises it again.
  - Clip the column and item at the floor plane (a clipping plane or stencil).
  - Labels show only when the column is fully up.
- **Future items** (2027–2046) look like fading memories: about 80% opacity, faint horizontal scanlines, and a few white or ice pixels flaking off upward.
- **Placeholder primitives** by `kind`:
  - `sculpture`: a marble bust.
  - `painting`: a gilded frame with a gradient canvas, standing on the column and facing the viewer.
  - `gem`: a faceted icosahedron in ice glass.
  - `logo`: an extruded gold ring with a bar.
  - `lens`: the final item (below).
- **Labels:** small plaques floating above each item, built in HTML or with drei `Html`.
  - Navy glass, 2 px gold top rule.
  - Year in gold (ice for future items), then the title, then a "FUTUR" tag for future items.

### Hover and click (see the `Interaction` artboard)

- **Hover or keyboard focus:**
  - The item makes one 360° turn about its vertical axis in 6 s, repeating while hovered.
  - A gold orbit arc appears around it.
  - The label grows: "Il tourne sur lui-même · cliquez pour l'attirer".
  - The cursor becomes a pointer.
- **Click or Enter**, over about 700 ms, ease-out:
  - The 3D item leaves its column along a curved arc and grows into the vitrine slot of the exhibit panel.
  - Meanwhile the scene blurs and the panel draws itself around the item.
  - The column stays empty with a soft ice glow.
  - Implementation idea: get the vitrine's DOM rect, unproject its centre to a world point at a fixed depth, tween position and scale, then hand the mesh to a drei `View` (or a second small canvas) inside the vitrine.
- **Panel open:**
  - The item floats above a gold ring in the vitrine and keeps turning slowly.
  - Dragging rotates it (azimuth only).
- **Close:** the reverse flight back to its column.

### Arrival: the final item

- The lens is a gold-ringed ice lens holding a glass prism. A white ray enters it, and three rays leave it (white, ice, gold), with ice particles around it.
- At p ≥ 0.92 (or r < about 6 m) the whole scene darkens to about 86% black over 1.2 s.
- What stays lit:
  - one white spotlight from above, in a narrow cone down to the column;
  - a bright pool on the floor;
  - the column and the lens.
- Hint plaque beside it: "Vérité ou intox ?", "Approchez… Cliquez pour examiner".

### The drop (see the `Drop` artboard)

- The landing is a DOM layer rotating about its bottom edge (`rotateX` 0 → about 85°) over p 0 → 0.12.
- **CSS perspective must equal the scene's focal length in pixels:** (viewport height / 2) / tan(vfov / 2). `perspective-origin` is 50% 50%, the vanishing point. Then the page's side edges slide exactly along the lines to the vanishing point.
- At the hinge the page stands at distance r_h = 1.8 / tan(vfov / 2), which is 3.12 m at 60°. The road half-width should equal the page's half-width there: r_h × tan(hfov / 2), which is 2.88 m at 16:10.
  - Compute it at runtime and clamp it to 2.4–3.4 m, so the landing lands exactly between the gold borders.
- At the end of the tilt, cross-fade the DOM layer into the WebGL mat.
- **Reduced motion:** a plain cross-fade.

### Reduced motion overall

- No drop: a cross-fade instead.
- No rising or sinking: all columns stand up from the start.
- No floating, no hover rotation and no flight: the panel fades in with the item already in its vitrine.
- The darkening at the end becomes an instant switch.

## 3. Visual language

- **Palette:** two cold colours (navy #0B1433, ice #9ED8EE) and one hot (gold #FFA51F). Crimson #8A1538 is used only for the road. Quartz and marble are materials. All values are in `tokens.css`.
  - For Brandak, swap `--accent` and `--accent-2` only.
- **Fonts:**
  - Display is Highcrest, a gothic face, for titles only. Use title case, never all caps, never smaller than 22 px.
  - We don't have the font file yet: Grenze Gotisch (Google Fonts) is the fallback. The Highcrest licence says "personal use": check it before shipping publicly.
  - Everything else uses Inter, a clean sans-serif, including labels: 11–15 px, weight 700, uppercase, +0.14 em.
- **Royal touches:**
  - double gold hairline frame on the landing (outer 1 px gold, inner 1 px gold at 45%, 6 px apart)
  - gold diamond dividers (line, dot, outlined diamond with solid core, dot, line)
  - crowns beside the event line
  - gold ring on columns, gold borders on glass
  - gilded frames
  - the gold foil band on the pass
- **Deliberately non-default choices.** Keep these; they are what stops it looking generated.
  - Tight 2–5 px radii everywhere, no pills.
  - Hard offset shadows (14 px 16 px 0) instead of big soft glows.
  - Primary buttons are gold plaques with an inner navy hairline.
  - Secondary buttons are gold-underlined text.
  - Verdict icons sit in rotated lozenges, not circles.
  - The guard's portrait sits in an arched niche.
  - Chat bubbles have one sharp corner.
  - The landing is asymmetric (title left, years right).
  - Separators are " / ", not "·".
- **Glass panels:**
  - background rgba(13,24,60,.62)
  - blur 15 px, saturate 125%
  - 1 px gold border at 38%
  - inner highlight
  - hard offset shadow
  - radius 3 px
  - The scene behind gets a 14 px blur and a 45% navy veil, so text stays above 4.5:1.

## 4. Screens and components

Take exact copy, sizes and spacing from the artboards. Summary:

- **HUD** (hall views):
  - Top left: logo slot plus "Team Name".
  - Top right: "Visite accessible" link and a "Plan du musée" button.
  - Bottom centre: a 520 px timeline bar (2006 / current year / 2046) with a gold fill and a knob.
  - Bottom right: the mini visitor pass.
- **Landing:**
  - Quartz background, double gold frame, perspective guide lines to the centre (8% navy).
  - Header with the logo slot, "Visite accessible" and "Pour les IA : MCP".
  - Left block: event line with crowns, a two-line title (the second line indented), a diamond divider, the story line, then the "Entrer au musée" plaque button.
  - Right: "2006" in gold over "→ 2046" in navy.
  - QR card at the top right; "Faites défiler pour avancer" at the bottom centre.
- **Exhibit panel (cartel):**
  - A 940 px glass dialog; the left side is a 300 × 400 vitrine.
    - The vitrine is translucent with an ice border, gold corner brackets and a gold ring under the floating item. Caption: "VITRINE / GLISSEZ POUR TOURNER".
  - Right side:
    - the year in display gold
    - the title at 60 px with a diamond divider
    - a meta row: *Année / Où / Qui*
    - "L'histoire"
    - "Pourquoi ça compte pour 2046"
    - sources in the footer
  - Close with a 44 px square button, Esc, or a click outside.
- **Guard:** a glass dialog.
  - Header: arched-niche portrait, "Le Gardien", "CONTRÔLE D'ENTRÉE 2046", a turn counter with segment bars, and an always-visible "Quitter".
  - Guard bubbles: translucent. Visitor bubbles: quartz with navy text.
  - A pasted answer gets the tag "COLLÉ / 0 FRAPPE".
  - The verdict screen has:
    - a lozenge icon and the verdict in display type
    - a confidence meter
    - the guard's closing line
    - clues tagged "＋ POUR" / "− CONTRE" (in words, not colour alone)
    - an "uncertain" box
    - the pass preview
    - "Entrer avec mon pass" and "Rejouer"
- **Visitor pass:**
  - **Large:** quartz card with a navy band and a gold foil rule, the event line, the lozenge verdict icon, the verdict, the confidence, a perforated tear line with side notches, the number and date, and a barcode.
  - **Mini:** 264 × 76, with a colour strip holding the icon, plus the verdict and "Rejouer contre le Gardien". It is a button that reopens the guard.
- **Lie detector:**
  - **Empty state:** textarea, three example tags (Fiable / Trompeur / Difficile à vérifier), a disabled "Analyser" in ice, and the empty-state illustration slot (Brandak).
  - **Result:**
    - a semicircle gauge 0–100 with the band arcs (0–34, 35–59, 60–100) and the band plaque
    - confidence plus an "IA utilisée" tag
    - the pasted text with highlighted, numbered quotes
    - six criteria rows (weight, sub-score bar with band icon, explanation, quoted evidence)
    - "Ce qui reste incertain" and "Comment vérifier vous-même"
    - the method line
- **Visite accessible:** a fluid page on quartz, in time order, with four blocks: 2006 → 2015, 2016 → 2025, 2026 → 2035 (souvenirs du futur), 2036 → 2046. Plus a skip link and quick-access cards to the guard and the detector.
- **Mobile:** the same screens stacked. The exhibit panel is a bottom sheet, and the guard is nearly full screen.

## 5. Accessibility (non-negotiable)

- Real `<button>`, `<a>`, `<input>` and `<label>` elements.
- An `aria-label` on every icon-only button.
- Dialogs use `aria-modal`, trap focus and close on Esc.
- The 3D canvas is `aria-hidden`; every exhibit is also reachable from the "Plan du musée" menu and the accessible page.
- Contrast is at least 4.5:1 for text.
- Verdicts and bands always show icon + label + colour.
- Touch targets are at least 44 px.
- `lang="fr"`.

## 6. Placeholders still open

- Team name and logo.
- The Highcrest font file.
- The QR design.
- Brandak illustrations (detector empty state, onboarding).
- Exhibit texts and GLB models from the teammate. The placeholder titles and summaries are in `artboards/VisiteAccessible.dc.html`, in `../musee-design-reference/`; the real 2006–2026 ones are factual, and the future ones are invented.

## 7. Prompt to paste into Claude Code

Read docs/design/HANDOFF.md, docs/design/tokens.css and docs/superpowers/specs/2026-12-03-musee-2046-design.md. The design doc defines behaviour, architecture, tests and git rules; HANDOFF.md defines the look and overrides the doc where they disagree. The artboards in ../musee-design-reference/ (outside the repo) and the live canvas https://claude.ai/artifact/4uroN81QhJgkwEUFsN8udc are reference markup only. Start with the P0 skeleton from the doc's night plan (Next.js app, Toyota workflow, Sonar green, one test, Vercel deploy). Then build the open-air scene in this order:
1. Camera, scroll mapping, quartz floor, crimson road, sky, horizon fog.
2. Columns with the emergence curve and floating items, plus labels.
3. The drop, with CSS perspective matched to the camera.
4. Hover rotation, then the click flight into the exhibit panel's vitrine.
5. The final item's darkening and spotlight.

Put every scene constant in one typed config file and the pure maths (projection, `emerge(r)`, fog, road width from viewport, scroll phases) in src/lib, with Vitest tests. Follow the doc's branching and commit rules, and ask me before anything that needs an account, a secret or the GitHub repo settings.
