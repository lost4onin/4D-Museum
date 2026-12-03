# Musée 2046: skeleton and open-air scene, implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the P0 skeleton (Next.js app, tooling, Toyota/Sonar wiring, Vercel), then the open-air 3D museum: the walk, the columns rising out of the ground, the drop from the landing, hover and the click flight into the vitrine, and the final item under a spotlight.

**Architecture:** One Next.js App Router app. All scene numbers live in one typed config. All maths (projection, viewport, scroll phases, `emerge`, fog, motion, layout, the flight state machine) lives in pure `src/lib` modules covered by Vitest. React Three Fiber components in `src/museum/` only read the config and call the pure functions, and are excluded from coverage. A tiny external store carries scroll progress to both the DOM layer (landing, panel) and the canvas.

**Tech stack:** Next.js (App Router, TypeScript, `src/` dir), React 19, three, @react-three/fiber, @react-three/drei, Vitest with @vitest/coverage-v8 (LCOV), @testing-library/react with jsdom. Deployed on Vercel. Fonts through `next/font/google`.

**Spec:**
- `docs/superpowers/specs/2026-12-03-musee-2046-design.md`: behaviour, architecture, tests, git.
- `docs/design/HANDOFF.md`: the look and the scene numbers. It **overrides the spec on the look**.
- `docs/design/tokens.css`.
- Artboards in `docs/design/artboards/*.dc.html`, for copy only.
- `CLAUDE.md` at the repo root.

**Out of scope (next plan):**
- HUD (team, links, timeline bar, mini pass)
- "Plan du musée" menu (the keyboard path to exhibits)
- the `/visite` page
- the guard
- the lie-detector panel and API
- MCP
- Brandak slots
- OG image

## Global Constraints

- **Language:** UI in French, with copy taken verbatim from the artboards.
- **Units:** metres. Every scene constant lives in `src/lib/scene/config.ts`; no magic numbers in `src/museum/`.
- **Road axis:** `d` is the distance along the road, with d = 0 at the hinge (the landing's bottom edge). In Three.js, `z = -d`. The camera looks toward −Z.
- **Camera:**
  - eye height 1.8 m (floor at Y = −1.8, camera at Y = 0), looking level
  - vertical FOV 60° in landscape; in portrait, widened so the horizontal FOV is ≥ 66°
  - the vanishing point is the viewport centre
- **Scroll phases:**
  - p 0 → 0.12: the drop
  - p 0.12 → 0.92: camera d from −hinge (−3.12 at 60°) to 42.5
  - p 0.92 → 1: arrival
- **Road:**
  - half-width = hinge × tan(hfov / 2), clamped to 2.4–3.4 (2.88 at 1440×900)
  - starts at d = 3.6
  - crimson #A3203F (near) → #3E0716 (far), with a white sheen strip down the centre
  - gold borders at |X| = hw (5 cm) and hw − 0.20 (2.5 cm), dotted gold guides at |X| = 1.9
  - gold crossbars every 3 m, a gold diamond every 6 m
- **Entrance mat:** quartz, d 0 → 3.6, as wide as the road.
- **Floor:** quartz #F4F2EE in 1.5 m tiles, with bevel insets, seams at ~9% navy and faint veins.
- **Sky:** #070D26 → #16265A → #4E78A8 → #9ED8EE at stops 0 / .55 / .88 / 1, plus stars in the upper 70%.
- **Haze:** #9ED8EE → #EAF4F8.
- **Fog:** #CFE6EF from 15 to 42 m.
- **Exhibits:**
  - d = 4.6 + (year − 2006), X = ±4.6, sides alternating starting left
  - the final lens at X = 0, d = 48
- **Column:**
  - 2.2 m tall in total
  - plinth 1.0 × 0.22
  - two tori
  - shaft r 0.31 → 0.27, 1.5 m tall, 8 flutes
  - gold necking ring
  - echinus
  - two volutes with gold centres
  - abacus 1.1
- **Emergence:**
  - fully up at r ≤ 13, gone at r ≥ 30, linear between
  - symmetric once passed (uses |r|)
  - sink depth 2.75 m
  - clipped at the floor; a gold ring shows when it's not fully up
  - labels show only when k ≥ 0.97
- **Float:** 0.32 m above the abacus, bobbing ±0.06 m on a 3 s ease-in-out loop.
- **Future items** (year > 2026): 80% opacity, scanlines, flaking pixels.
- **Hover:** one 360° turn per 6 s while hovered, a gold orbit arc, and the label grows to read "Il tourne sur lui-même · cliquez pour l'attirer". Cursor: pointer.
- **Flight:** 700 ms ease-out along an arc into the vitrine. The column is left empty with an ice glow. Close reverses the flight.
- **Arrival:** at p ≥ 0.92 or r < 6 to the final item, darkness goes to 0.86 over 1.2 s. One white spotlight, a floor pool, and the column and lens stay lit. Hint plaque: "Vérité ou intox ?" / "Approchez… Cliquez pour examiner".
- **The drop:**
  - CSS `perspective` = focal px = (H/2) / tan(vfov/2), with `perspective-origin: 50% 50%`
  - the landing rotates about its bottom edge, `rotateX` 0 → 85°
  - it cross-fades into the WebGL mat
- **Reduced motion:**
  - cross-fade instead of the drop
  - columns always up
  - no bob, no rotation, no flight (the panel fades in with the item already in place)
  - instant darkening
- **Styling:** colours, fonts, radii, glass and buttons only from tokens (CSS variables). Display font (Highcrest → Grenze Gotisch) for titles only: never all caps, never < 22 px. Inter for everything else. No visible scroll bar; native scroll kept.
- **Accessibility:**
  - the canvas is `aria-hidden`
  - dialogs are `role="dialog"` + `aria-modal`, trap focus, and close on Esc
  - icon-only buttons have an `aria-label`
  - touch targets ≥ 44 px
  - `lang="fr"`
- **Ownership:** `src/modules/truth-lens/` belongs to the A2TS session. Don't touch it.
- **Git:**
  - one `feat/…` (or `chore/…`, `test/…`) branch per task
  - Conventional Commits with a scope
  - `git rebase origin/main` before the PR
  - merge with `gh pr merge --rebase --delete-branch`
  - never force-push main
  - no co-author or attribution trailer in commits or PRs (Akrem is the sole author)
- **Ask Akrem** before anything that needs an account, a secret, or GitHub/Vercel settings.

## Review Focus

1. **Resize and orientation change** (a phone rotated, a window resized): vfov, focal px, hinge and road width must all recompute together, so the drop still lands between the gold borders. Pinned in Task 2 (`viewportScene` at 390×844, 1440×900 and 2560×1080) and wired to `resize` in Task 5.
2. **Scrolling backward:** columns rise again, darkness lifts below p 0.92, and the hover state clears. Pinned in Task 3 (`emerge` symmetric, `darknessTarget(0.9, 8) = 0`).
3. **Overscroll and jumps** (iOS rubber-band negative scrollY, the End key, dragging the scroll position): progress is clamped to [0, 1] and damping catches up without overshooting. Pinned in Task 3 (`progressFromScroll(-50, …) = 0`, past the max = 1) and Task 5 (damping uses the config's `dampLambda`).
4. **Reduced motion:** every motion path has a reduced branch. Pinned in Task 3 (`emergeFor(r, true) = 1`, `bobOffset(t, true) = 0`, `darknessAt(…, reduced) = target`) and Task 8 (`flightReducer` jumps straight to `open` or `idle`).
5. **Interrupting the flight** (Esc or a click outside while the item is flying in, or a click on another exhibit while one is open): no double flight, no lost item. Pinned in Task 8 (`flightReducer` cases).

---

## File map

```
.github/workflows/toyota.yml          Toyota's 3-line call file (verbatim from Akrem)
sonar-project.properties              Sonar sources/tests/LCOV/exclusions
vitest.config.ts                      jsdom, v8 coverage, lcov reporter, exclusions
src/app/layout.tsx                    lang="fr", fonts, tokens + globals
src/app/page.tsx                      renders <MuseumPage/>
src/app/globals.css                   hidden scroll bar, body reset, landing/drop CSS
src/styles/tokens.css                 copy of docs/design/tokens.css (header comment says so)
src/lib/scene/config.ts               SCENE: every constant (typed, `as const`)
src/lib/scene/projection.ts           vfov/focal/hinge/hfov/road width, project/unproject
src/lib/scene/emerge.ts               emerge, emergeFor, sinkOffset, labelVisible, fogOpacity
src/lib/scene/motion.ts               bobOffset, hoverAngle, easeOutCubic, darknessTarget, darknessAt
src/lib/scroll/scroll.ts              progressFromScroll, phaseOf, dropAngleDeg, cameraD, landingOpacity
src/lib/store.ts                      createStore<T>() (get/set/subscribe)
src/lib/webgl.ts                      hasWebGL(doc)
src/content/types.ts                  Exhibit type
src/content/exhibits.ts               13 placeholder exhibits (artboard copy)
src/lib/layout/exhibits.ts            layoutExhibits()
src/lib/exhibit/flight.ts             flightReducer, arcPoint, flight timing
src/museum/*.tsx                      R3F render components (coverage-excluded)
src/ui/MuseumPage.tsx                 client composition: scroll container, Landing, Scene, panel
src/ui/Landing.tsx                    landing DOM (tested)
src/ui/ExhibitPanel.tsx               glass cartel with vitrine (tested)
```

Tests sit next to their files as `*.test.ts(x)`.

---

### Task 1: Repo, skeleton, tooling, CI wiring

**Files:**
- Create: the Next app scaffold, `vitest.config.ts`, `sonar-project.properties`, `src/styles/tokens.css`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/lib/scene/config.ts` (a stub with `eyeHeight`), `src/lib/scene/config.test.ts`, `README.md`, `.gitignore`
- Keep: `CLAUDE.md`, `docs/**` (commit as is)

**Interfaces:**
- Produces: the scripts `npm test` (vitest run), `npm run coverage` (vitest run --coverage, writing `coverage/lcov.info`), `npm run lint`, `npm run typecheck` (tsc --noEmit) and `npm run build`. The path alias `@/*` → `src/*`.

- [ ] **Step 1: Check the tools.** Run `node -v`, `npm -v`, `git --version` and `gh auth status`. Expected: Node ≥ 20 and gh logged in. If gh isn't logged in, ask Akrem to run `gh auth login`.

- [ ] **Step 2: Scaffold into a temp folder and move it in** (the project root already has `docs/` and `CLAUDE.md`):
  `npx create-next-app@latest museum-tmp --ts --app --eslint --src-dir --no-tailwind --import-alias "@/*" --use-npm --no-turbopack`
  Then move its contents into the repo root, merging `.gitignore`. Delete the demo assets in `public/` and `src/app/page.module.css`; these are files we just generated, not Akrem's.

- [ ] **Step 3: Install dependencies.**
  `npm i three @react-three/fiber @react-three/drei`
  `npm i -D vitest @vitest/coverage-v8 @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom @types/three @vitejs/plugin-react`

- [ ] **Step 4: Write `vitest.config.ts`.**
  - environment `jsdom`, `globals: true`, setup file importing `@testing-library/jest-dom/vitest`, alias `@` → `src`
  - coverage: provider `v8`, reporters `['text', 'lcov']`, `reportsDirectory: 'coverage'`, `include: ['src/**']`
  - coverage exclude: `src/museum/**`, `src/app/**/layout.tsx`, `src/app/**/page.tsx`, `**/*.test.*`, `src/modules/truth-lens/**` (the A2TS session owns its own coverage)

- [ ] **Step 5: Write `sonar-project.properties`.**
  ```
  sonar.projectKey=<ASK AKREM>
  sonar.organization=<ASK AKREM>
  sonar.sources=src
  sonar.tests=src
  sonar.test.inclusions=src/**/*.test.ts,src/**/*.test.tsx
  sonar.exclusions=src/**/*.test.ts,src/**/*.test.tsx
  sonar.javascript.lcov.reportPaths=coverage/lcov.info
  # WebGL render components can't be exercised in jsdom; their logic lives in src/lib (covered).
  sonar.coverage.exclusions=src/museum/**,src/app/**/layout.tsx,src/app/**/page.tsx
  ```
  `sonar.sources=src` keeps the 2 MB of artboard HTML and the Python reference out of the scan.

- [ ] **Step 6: Styles and fonts.**
  - Copy `docs/design/tokens.css` to `src/styles/tokens.css`, adding a first-line comment saying it's a copy.
  - `layout.tsx` imports it and `globals.css`.
  - It loads `Grenze_Gotisch` (weights 500, 700, variable `--font-grenze`) and `Inter` (400–700, variable `--font-inter`) from `next/font/google`.
  - On `<html lang="fr">` it sets `--font-display: 'Highcrest', var(--font-grenze), serif; --font-body: var(--font-inter), system-ui, sans-serif; --font-mono: var(--font-body)`.
  - Metadata title: "Musée 2046, Nuit de l'Info 2026".
  - `page.tsx` renders a `<main>` with the h1 "Musée des Réussites de l'Humanité" until Task 7 replaces it.

- [ ] **Step 7: Write the failing test.** In `src/lib/scene/config.test.ts`:
  ```ts
  import { SCENE } from './config';
  it('puts the eye 1.8 m above the floor', () => {
    expect(SCENE.eyeHeight).toBe(1.8);
    expect(SCENE.floorY).toBe(-1.8);
  });
  ```
  Run `npm test`. Expected: FAIL (module not found).

- [ ] **Step 8: Write the stub.** Create `src/lib/scene/config.ts` exporting `SCENE = { eyeHeight: 1.8, floorY: -1.8 } as const`. Run `npm test && npm run coverage && npm run lint && npm run typecheck && npm run build`. Expected: all pass, and `coverage/lcov.info` exists.

- [ ] **Step 9: Write the README skeleton.** Sections:
  - title "Musée 2046 · Nuit de l'Info 2026"
  - live URL (TBD)
  - how to run (`npm i`, `npm run dev`, `npm test`)
  - challenges: one heading per challenge, filled in later
  - team: Akrem Medimagh

- [ ] **Step 10: Make the first commit on main and push** (the repo is empty, so this is the only direct push):
  ```bash
  git init && git branch -M main
  git add -A && git commit -m "chore: bootstrap Next.js app with Vitest, LCOV and Sonar config"
  git remote add origin https://github.com/lost4onin/4D-Museum.git
  git push -u origin main
  ```

- [ ] **Step 11: ASK AKREM**, in one message, for:
  1. Toyota's 3-line workflow call file, verbatim, with the fingerprint.
  2. The SonarCloud organisation and project key, plus confirmation that `SONAR_TOKEN` is set as a repo secret.
  3. Importing the repo into Vercel (framework Next.js, defaults), and the URL.
  4. Repo settings:
     - allow only "Rebase and merge"
     - protect `main` (require a PR, require the Sonar/Toyota check, require linear history, no force-push, no deletion)
     - auto-delete head branches

- [ ] **Step 12: Add the CI files.** When the answers arrive, on branch `chore/toyota-ci`:
  - add `.github/workflows/toyota.yml` with the text exactly as given
  - fill in the two Sonar keys
  - commit `ci(toyota): add Toyota workflow call and Sonar keys`
  - push, open a PR, wait for the check

  Expected: the Quality Gate is green. Merge with rebase. Put the Vercel URL in the README in a `docs(readme)` commit.

---

### Task 2: Scene config and viewport maths

Branch: `feat/scene-projection`.

**Files:**
- Modify: `src/lib/scene/config.ts`
- Create: `src/lib/scene/projection.ts`, `src/lib/scene/projection.test.ts`

**Interfaces:**
- Produces:
  - `SCENE`: the full config. Keys used later:
    - `eyeHeight`, `floorY`
    - `vfovLandscapeDeg: 60`, `minHfovDeg: 66`
    - `road: { start: 3.6, hwMin: 2.4, hwMax: 3.4, innerOffset: 0.2, outerLine: 0.05, innerLine: 0.025, guideX: 1.9, crossbarEvery: 3, diamondEvery: 6, near: '#A3203F', far: '#3E0716' }`
    - `mat: { from: 0, to: 3.6 }`
    - `floor: { tile: 1.5, color: '#F4F2EE' }`
    - `sky: { stops: [[0,'#070D26'],[0.55,'#16265A'],[0.88,'#4E78A8'],[1,'#9ED8EE']], starsUpper: 0.7 }`
    - `haze: ['#9ED8EE','#EAF4F8']`
    - `fog: { color: '#CFE6EF', near: 15, far: 42 }`
    - `exhibits: { baseYear: 2006, firstD: 4.6, metresPerYear: 1, pillarX: 4.6, finalD: 48, futureAfterYear: 2026 }`
    - `column: { height: 2.2, plinth: [1.0, 0.22], shaftR: [0.31, 0.27], shaftH: 1.5, flutes: 8, abacus: 1.1, sinkDepth: 2.75 }`
    - `emerge: { full: 13, gone: 30, labelFrom: 0.97 }`
    - `float: { height: 0.32, bob: 0.06, period: 3 }`
    - `hover: { turnSeconds: 6 }`
    - `flight: { ms: 700, lift: 1.2 }`
    - `scroll: { dropEnd: 0.12, walkEnd: 0.92, walkEndD: 42.5, lengthVh: 1200, dampLambda: 4 }`
    - `drop: { maxAngleDeg: 85, fadeFrom: 0.10 }`
    - `arrival: { darkness: 0.86, seconds: 1.2, triggerR: 6 }`
  - `toThreeZ(d: number): number` (returns `-d`)
  - `vfovForAspect(aspect: number): number` (degrees)
  - `hfovDeg(vfovDeg: number, aspect: number): number`
  - `focalPx(viewportH: number, vfovDeg: number): number`
  - `hingeDistance(vfovDeg: number): number`
  - `roadHalfWidth(w: number, h: number): number`
  - `viewportScene(w: number, h: number): { aspect: number; vfov: number; hfov: number; f: number; hinge: number; roadHW: number }`
  - `projectToScreen(p: { x: number; y: number; d: number }, camD: number, f: number, w: number, h: number): { x: number; y: number } | null` (null when the point is behind the camera, r ≤ 0)
  - `screenToWorld(px: number, py: number, r: number, camD: number, f: number, w: number, h: number): { x: number; y: number; d: number }`

`lengthVh`, `dampLambda` and the `lift` value are this plan's calls; HANDOFF doesn't fix them.

- [ ] **Step 1: Write the failing tests** in `projection.test.ts`:
  ```ts
  it('keeps 60° vfov on landscape', () => expect(vfovForAspect(1440/900)).toBe(60));
  it('widens vfov on a portrait phone', () => expect(vfovForAspect(390/844)).toBeCloseTo(109.15, 1));
  it('focal px at 1440×900 is 779.4', () => expect(focalPx(900, 60)).toBeCloseTo(779.42, 1));
  it('focal px at 390×844 is ~300', () => expect(focalPx(844, vfovForAspect(390/844))).toBeCloseTo(300.3, 0));
  it('hinge is 3.12 m at 60°', () => expect(hingeDistance(60)).toBeCloseTo(3.1177, 3));
  it('road half-width is 2.88 at 16:10', () => expect(roadHalfWidth(1440, 900)).toBeCloseTo(2.88, 2));
  it('road half-width is 3.2 at 16:9', () => expect(roadHalfWidth(1920, 1080)).toBeCloseTo(3.2, 2));
  it('clamps road half-width (phone → 2.4, ultrawide → 3.4)', () => {
    expect(roadHalfWidth(390, 844)).toBe(2.4);
    expect(roadHalfWidth(2560, 1080)).toBe(3.4);
  });
  it('projects the vanishing point to the centre', () => {
    expect(projectToScreen({ x: 0, y: 0, d: 1000 }, 0, 779.42, 1440, 900)!.x).toBeCloseTo(720);
  });
  it('projects the hinge floor point to the bottom edge', () => {
    const p = projectToScreen({ x: 0, y: -1.8, d: 0 }, -hingeDistance(60), focalPx(900, 60), 1440, 900)!;
    expect(p.y).toBeCloseTo(900, 0);
  });
  it('returns null behind the camera', () => expect(projectToScreen({ x: 0, y: 0, d: -1 }, 0, 500, 100, 100)).toBeNull());
  it('screenToWorld inverts projectToScreen', () => {
    const w = screenToWorld(1000, 300, 5, 10, 779.42, 1440, 900);
    const s = projectToScreen(w, 10, 779.42, 1440, 900)!;
    expect(s.x).toBeCloseTo(1000); expect(s.y).toBeCloseTo(300);
  });
  it('viewportScene bundles consistent values', () => {
    const v = viewportScene(1440, 900);
    expect(v.vfov).toBe(60); expect(v.roadHW).toBeCloseTo(2.88, 2); expect(v.f).toBeCloseTo(779.42, 1);
  });
  ```
  Run `npx vitest run src/lib/scene`. Expected: FAIL (no exports).

- [ ] **Step 2: Implement.**
  - Replace the stub with the full `SCENE`, as `as const`.
  - Implement `projection.ts`:
    - `vfovForAspect` = max(60, 2·atan(tan(minHfov/2) / aspect))
    - screen x = w/2 + f·X/r, y = h/2 − f·Y/r, where r = d − camD

- [ ] **Step 3: Run the checks.** Run `npm test && npm run typecheck`. Expected: PASS.

- [ ] **Step 4: Commit, push and merge.** Make two commits: `test(scene): pin projection and viewport maths`, then `feat(scene): add typed scene config and projection maths`. Rebase on origin/main, push, open a PR, wait for green, rebase-merge.

---

### Task 3: Scroll, emergence, fog and motion maths, plus the store

Branch: `feat/scene-motion-maths`.

**Files:**
- Create: `src/lib/scroll/scroll.ts`, `src/lib/scene/emerge.ts`, `src/lib/scene/motion.ts`, `src/lib/store.ts`, plus a `.test.ts` for each

**Interfaces:**
- Consumes: `SCENE` (Task 2).
- Produces:
  - `progressFromScroll(scrollY: number, scrollHeight: number, viewportH: number): number`, clamped to [0, 1]
  - `phaseOf(p: number): 'drop' | 'walk' | 'arrival'`
  - `dropAngleDeg(p: number): number`
  - `landingOpacity(p: number, reduced: boolean): number`
  - `cameraD(p: number, hinge: number): number`
  - `emerge(r: number): number`
  - `emergeFor(r: number, reduced: boolean): number`
  - `sinkOffset(k: number): number`
  - `labelVisible(k: number): boolean`
  - `fogOpacity(r: number): number`
  - `bobOffset(tSec: number, reduced: boolean): number`
  - `hoverAngle(tSec: number): number`
  - `easeOutCubic(t: number): number`
  - `darknessTarget(p: number, rToFinal: number): number`
  - `darknessAt(from: number, to: number, elapsedSec: number, reduced: boolean): number`
  - `createStore<T>(initial: T): { get(): T; set(v: T | ((prev: T) => T)): void; subscribe(fn: () => void): () => void }`

- [ ] **Step 1: Write the failing tests:**
  ```ts
  // scroll.test.ts
  expect(progressFromScroll(0, 10000, 900)).toBe(0);
  expect(progressFromScroll(4550, 10000, 900)).toBeCloseTo(0.5);
  expect(progressFromScroll(9100, 10000, 900)).toBe(1);
  expect(progressFromScroll(-50, 10000, 900)).toBe(0);        // iOS rubber band
  expect(progressFromScroll(99999, 10000, 900)).toBe(1);
  expect(progressFromScroll(0, 900, 900)).toBe(0);            // nothing to scroll
  expect(phaseOf(0.05)).toBe('drop'); expect(phaseOf(0.5)).toBe('walk'); expect(phaseOf(0.95)).toBe('arrival');
  expect(dropAngleDeg(0)).toBe(0); expect(dropAngleDeg(0.06)).toBeCloseTo(42.5); expect(dropAngleDeg(0.5)).toBe(85);
  expect(landingOpacity(0.05, false)).toBe(1); expect(landingOpacity(0.11, false)).toBeCloseTo(0.5); expect(landingOpacity(0.12, false)).toBe(0);
  expect(landingOpacity(0.06, true)).toBeCloseTo(0.5);         // reduced: plain cross-fade over 0 → 0.12
  expect(cameraD(0, 3.12)).toBeCloseTo(-3.12); expect(cameraD(0.12, 3.12)).toBeCloseTo(-3.12);
  expect(cameraD(0.52, 3.12)).toBeCloseTo(19.69); expect(cameraD(0.92, 3.12)).toBeCloseTo(42.5); expect(cameraD(1, 3.12)).toBeCloseTo(42.5);
  // emerge.test.ts
  expect(emerge(0)).toBe(1); expect(emerge(13)).toBe(1); expect(emerge(21.5)).toBeCloseTo(0.5); expect(emerge(30)).toBe(0); expect(emerge(45)).toBe(0);
  expect(emerge(-20)).toBeCloseTo(emerge(20));                 // sinks back once passed
  expect(emergeFor(40, true)).toBe(1);                         // reduced: always up
  expect(sinkOffset(1)).toBe(0); expect(sinkOffset(0)).toBeCloseTo(-2.75);
  expect(labelVisible(0.97)).toBe(true); expect(labelVisible(0.96)).toBe(false);
  expect(fogOpacity(10)).toBe(1); expect(fogOpacity(28.5)).toBeCloseTo(0.5); expect(fogOpacity(50)).toBe(0);
  // motion.test.ts
  expect(bobOffset(0, false)).toBeCloseTo(0); expect(bobOffset(0.75, false)).toBeCloseTo(0.06);
  expect(bobOffset(2.25, false)).toBeCloseTo(-0.06); expect(bobOffset(1.3, true)).toBe(0);
  expect(hoverAngle(3)).toBeCloseTo(Math.PI); expect(hoverAngle(6)).toBeCloseTo(0);
  expect(easeOutCubic(0)).toBe(0); expect(easeOutCubic(0.5)).toBeCloseTo(0.875); expect(easeOutCubic(1)).toBe(1);
  expect(darknessTarget(0.9, 8)).toBe(0); expect(darknessTarget(0.93, 7)).toBe(0.86); expect(darknessTarget(0.9, 5.5)).toBe(0.86);
  expect(darknessAt(0, 0.86, 0.6, false)).toBeCloseTo(0.43); expect(darknessAt(0, 0.86, 5, false)).toBe(0.86);
  expect(darknessAt(0, 0.86, 0, true)).toBe(0.86); expect(darknessAt(0.86, 0, 0.6, false)).toBeCloseTo(0.43);
  // store.test.ts: set notifies subscribers; the updater form gets prev; unsubscribe stops notifications
  ```
  Run `npx vitest run src/lib`. Expected: FAIL.

- [ ] **Step 2: Implement** the functions with the values from `SCENE`:
  - `bobOffset` = `bob · sin(2π t / period)`
  - `hoverAngle` = `2π · ((t / turnSeconds) mod 1)`
  - `landingOpacity`, normal: 1 until `drop.fadeFrom` (0.10), then linear down to 0 at `dropEnd`
  - `landingOpacity`, reduced: linear 1 → 0 over 0 → `dropEnd`

- [ ] **Step 3: Run the checks.** Run `npm test && npm run coverage`. Expected: PASS, with `src/lib` lines ≥ 90%.

- [ ] **Step 4: Commit, push and merge.** Commits: `test(scene): pin scroll phases, emergence, fog and motion` and `feat(scene): add scroll, emergence, fog and motion maths`, then `feat(core): add tiny external store`. Rebase, push, PR, rebase-merge.

---

### Task 4: Exhibit content and layout

Branch: `feat/exhibit-layout`.

**Files:**
- Create: `src/content/types.ts`, `src/content/exhibits.ts`, `src/content/exhibits.test.ts`, `src/lib/layout/exhibits.ts`, `src/lib/layout/exhibits.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type ExhibitKind = 'sculpture' | 'painting' | 'gem' | 'logo' | 'lens';
  export interface Exhibit {
    id: string; year: number; kind: ExhibitKind; title: string;
    summary: string; where: string; who: string; story: string; whyItMatters: string;
    future: boolean; canvas?: 'A' | 'B' | 'C'; model?: string; image?: string; sources?: string[];
    theme?: string; // kept in the data, never shown (HANDOFF override 2)
  }
  export const EXHIBITS: Exhibit[];
  export interface PlacedExhibit { exhibit: Exhibit; x: number; d: number; side: -1 | 0 | 1 }
  export function layoutExhibits(list: readonly Exhibit[]): PlacedExhibit[];
  ```

- [ ] **Step 1: Write the failing tests.**
  ```ts
  // exhibits.test.ts (content)
  it('has 13 exhibits from 2006 to 2046 with unique ids', ...);           // years within [2006, 2046], ids unique
  it('has exactly one lens, in 2046', ...);
  it('marks future = year > 2026', ...);
  // layout test
  const placed = layoutExhibits(EXHIBITS);
  expect(placed[0]).toMatchObject({ d: 6.6, x: -4.6, side: -1 });   // 2008, LHC
  expect(placed[1]).toMatchObject({ d: 8.6, x: 4.6, side: 1 });     // 2010
  expect(placed.at(-1)).toMatchObject({ d: 48, x: 0, side: 0 });   // the lens
  it('sorts by year whatever the input order', ...);              // reversed input → same output
  it('keeps alternating sides when two exhibits share a year', ...);
  ```
  Run it. Expected: FAIL.

- [ ] **Step 2: Fill in `EXHIBITS`.**
  - Take the 13 entries in order: titles, years, kinds and summaries from `docs/design/artboards/VisiteAccessible.dc.html`; `canvas` for paintings from `mockup_renderer.py` `EXHIBITS`. "Emblème" maps to `logo` and "Objet" to `lens`.
  - **Accord de Paris** gets its full cartel from `ExhibitPanel.dc.html`: where "Paris, COP21", who "Les 196 parties à la convention climat", the story and why-it-matters text verbatim, and source "unfccc.int, Accord de Paris (2015)".
  - **LHC:** where "CERN, Genève", who "Des milliers de physiciens".
  - Other entries: `where`, `who`, `story` and `whyItMatters` are empty strings (the panel shows "Contenu provisoire").
  - Ids are kebab-case slugs of the titles.

- [ ] **Step 3: Implement `layoutExhibits`:**
  - Sort stably by year.
  - The `lens` goes to `{ x: 0, d: finalD, side: 0 }`.
  - Every other exhibit gets `d = firstD + (year − baseYear) · metresPerYear`, with sides alternating −1, +1, … in sorted order and `x = side · pillarX`.

- [ ] **Step 4: Run the checks and merge.** Run `npm test`. Expected: PASS. Commits: `test(content): pin exhibit data and layout`, `feat(content): add placeholder exhibits and layout`. Rebase, push, PR, rebase-merge.

---

### Task 5: Scene step 1: camera, scroll, floor, road, sky, haze, fog

Branch: `feat/scene-ground-sky`.

**Files:**
- Create: `src/lib/webgl.ts` + test, `src/ui/stores.ts`, `src/ui/MuseumPage.tsx`, `src/museum/Scene.tsx`, `src/museum/CameraRig.tsx`, `src/museum/QuartzFloor.tsx`, `src/museum/Road.tsx`, `src/museum/Sky.tsx`, `src/museum/textures.ts`
- Modify: `src/app/page.tsx`, `src/app/globals.css`

**Interfaces:**
- Consumes: `SCENE`, `viewportScene`, `toThreeZ`, `progressFromScroll`, `cameraD`, `createStore` (Tasks 2–3).
- Produces:
  - `hasWebGL(doc: Document): boolean`
  - `scrollStore: Store<{ p: number }>` and `viewportStore: Store<ReturnType<typeof viewportScene>>`, both exported from `src/ui/MuseumPage.tsx`'s sibling `src/ui/stores.ts`
  - `reducedMotion(): boolean` in `src/ui/stores.ts`, from `matchMedia('(prefers-reduced-motion: reduce)')`
  - `lightsStore: Store<{ hemi: THREE.HemisphereLight | null; dir: THREE.DirectionalLight | null }>` in `src/ui/stores.ts` (Task 9 dims these lights)
  - `<Scene>{children}</Scene>`, which accepts children so Tasks 6–10 mount into it

- [ ] **Step 1: Write the failing tests** in `webgl.test.ts`:
  - `hasWebGL` returns true when `createElement('canvas').getContext('webgl2' | 'webgl')` returns an object
  - it returns false when both return null
  - it returns false when `getContext` throws

  Run it. Expected: FAIL. Then implement it, and the tests pass.

- [ ] **Step 2: Build `MuseumPage` (client component).**
  - A scroll spacer div of `SCENE.scroll.lengthVh` vh.
  - A fixed full-viewport `<Canvas aria-hidden>` behind everything.
  - Wiring:
    - a passive `scroll` listener → `scrollStore.set({ p: progressFromScroll(scrollY, scrollHeight, innerHeight) })`
    - a `resize` listener → `viewportStore.set(viewportScene(innerWidth, innerHeight))`, also called on mount
  - If `!hasWebGL(document)`, render instead a centred quartz card: "Votre navigateur n'affiche pas la 3D." plus a link "Ouvrir la visite accessible" → `/visite` (that page comes in the next plan).
  - `page.tsx` renders `<MuseumPage/>`.

- [ ] **Step 3: Build `CameraRig`.**
  - Each frame: target `d = cameraD(p, viewport.hinge)`. Damp the camera's z toward `toThreeZ(d)` with `THREE.MathUtils.damp(current, target, SCENE.scroll.dampLambda, delta)`.
  - Camera at y 0, x 0, rotation 0 (looking −Z).
  - Set `camera.fov = viewport.vfov` and call `updateProjectionMatrix()` when the viewport changes.
  - Near 0.05, far 400.

- [ ] **Step 4: Build the ground, sky and fog.**
  - **`QuartzFloor`:** a 400 × 400 m plane at y = −1.8.
    - Use a `CanvasTexture` built once in `textures.ts`: 1.5 m tile with a lighter bevel inset, a seam stroke `rgba(11,20,51,.09)`, random faint grey veins. Repeat it over the plane.
    - `MeshStandardMaterial` with roughness 0.35 (polished).
  - **`Road`:**
    - Crimson plane from d 3.6 to d 400, half-width `viewport.roadHW`. Vertex colours go from near → far over the first 45 m, far beyond that.
    - A centre sheen strip: white, opacity 0.10.
    - Gold lines: outer at ±hw (5 cm), inner at ±(hw − 0.20) (2.5 cm), and dotted guides at ±1.9.
    - Crossbars every 3 m and diamonds (outline plus filled core) every 6 m on X = 0, drawn as instanced meshes.
    - Lift every layer by 1–3 mm to avoid z-fighting.
    - Gold material: `MeshStandardMaterial` colour `#FFA51F`, metalness 0.8, roughness 0.3.
  - **`Sky`:**
    - A large back-facing sphere with a shader gradient on view elevation, using the 4 stops (the horizon sits at elevation 0, so it's the screen's centre line).
    - Stars: `Points` limited to the upper 70%.
    - Haze: a horizontal band mesh at the horizon line with #9ED8EE → #EAF4F8, transparent and additive, plus a soft radial glow sprite at the vanishing point.
    - Scene `fog = new THREE.Fog('#CFE6EF', 15, 42)`. The floor uses fog so it melts into the haze.
    - The sky shader ignores fog. Expose a `uDim` uniform (0 to 1) for Task 10.
  - **Lights:** a hemisphere light (sky #9ED8EE, ground #F4F2EE, 0.9) and a soft directional light from behind the camera. Register both in a `lightsStore` so Task 10 can dim them.

- [ ] **Step 5: Verify.** Run `npm run lint && npm run typecheck && npm test && npm run build`. Expected: PASS.
  - Then `npm run dev` and check at 1440×900: the vanishing point is at the viewport centre and the horizon is the centre line.
  - Scrolling moves forward smoothly, and the road's gold borders run to the vanishing point.
  - At 390×844 the view widens.
  - If a browser tool is available, take a screenshot of `http://localhost:3000` scrolled to 30% for Akrem; if not, ask Akrem to look.

- [ ] **Step 6: Commit, push and merge.** Commits:
  - `feat(webgl): detect WebGL support with accessible fallback`
  - `feat(museum): add scroll-driven camera rig`
  - `feat(museum): add quartz floor and crimson road`
  - `feat(museum): add dusk sky, horizon haze and fog`

  Rebase, push, PR, rebase-merge. Ask Akrem to confirm the Vercel preview.

---

### Task 6: Columns, emergence, floating items, labels

Branch: `feat/museum-columns`.

**Files:**
- Create: `src/museum/Column.tsx`, `src/museum/GroundRing.tsx`, `src/museum/ExhibitStand.tsx`, `src/museum/placeholders/{Bust,Painting,Gem,Logo,Lens}.tsx`, `src/museum/FutureEffect.tsx`, `src/museum/ItemLabel.tsx`, `src/museum/Exhibits.tsx`

**Interfaces:**
- Consumes: `layoutExhibits`, `EXHIBITS`, `emergeFor`, `sinkOffset`, `labelVisible`, `bobOffset`, `reducedMotion`, `scrollStore`.
- Produces:
  - `<ExhibitStand placed={PlacedExhibit} />`, which owns the column, the floating item and the label
  - `<ItemMesh kind={ExhibitKind} canvas? />`, which renders a placeholder by kind. It's reused by the flight layer in Task 8.
  - `itemRefs: Map<string, THREE.Object3D>`, a module-level registry of each item's world object (Task 8 reads it)

- [ ] **Step 1: Build `Column`.** Stack primitives bottom to top, from `SCENE.column`:
  - plinth box 1.0 × 0.22 × 1.0
  - two tori
  - shaft: an `ExtrudeGeometry` of a scalloped circle (8 flutes), height 1.5, scaled from r 0.31 at the bottom to 0.27 at the top through vertex scaling along Y
  - gold necking ring (a thin cylinder)
  - echinus (a flattened cylinder)
  - two volutes (tori facing ±X) with small gold spheres at their centres
  - abacus box 1.1 × 0.08 × 1.1

  Total height 2.2. Material: white marble `MeshStandardMaterial` (colour #EDEBE6, roughness 0.4) with a faint vein canvas texture from `textures.ts`.

- [ ] **Step 2: Build `ExhibitStand`.** Each frame:
  - `r = placed.d − camD`, then `k = emergeFor(r, reduced)`
  - group y = `sinkOffset(k)`
  - item y = 2.2 + 0.32 + `bobOffset(t, reduced)` above the floor

  Clipping and the floor:
  - Clip every material under the floor with `new THREE.Plane(new Vector3(0, 1, 0), 1.8)`, with `gl.localClippingEnabled = true` set in `Scene`.
  - When k < 1, show `GroundRing`: a gold torus ring flat on the floor (radius 0.62) around a dark navy disc (opacity 0.6), plus an ice glow whose opacity is 0.5 · (1 − k).
  - Under the item: a navy contact-shadow disc on the abacus, opacity 0.28 scaled by (1 − bob/0.12), plus three tiny ice sparks.

- [ ] **Step 3: Build the placeholders.**
  - `Bust`: marble shoulders + neck + head ellipsoid.
  - `Painting`: gold frame box 1.4 × 1.0 with a gradient canvas plane (A, B or C from the renderer's `cA`/`cB`/`cC` gradients), facing +Z (toward the camera).
  - `Gem`: `IcosahedronGeometry(0.45, 0)` with `MeshPhysicalMaterial` (transmission 0.9, colour #9ED8EE, roughness 0.05, flatShading) on a gold mount.
  - `Logo`: a gold torus ring (r 0.38, tube 0.07) with a vertical gold bar.
  - `Lens`: a gold ring around an ice disc lens holding a translucent prism, one white ray in, three rays out (white, #9ED8EE, #FFA51F) as thin emissive boxes, and 40 ice particle `Points`.

- [ ] **Step 4: Build the future look.** When `exhibit.future`:
  - wrap the item so its materials are transparent at opacity 0.8
  - add a scanline overlay (a camera-facing plane with a repeating 1.2 px line texture at opacity 0.3)
  - add 16 white or ice `Points` drifting upward and fading, looping every 4 s
  - with reduced motion, the points don't move

- [ ] **Step 5: Build `ItemLabel`.**
  - drei `Html` anchored 0.3 m above the item top, and only rendered when `labelVisible(k)`.
  - Navy glass (`--surface-glass`) with a 2 px gold top rule and radius 2 px.
  - Contents: the year in gold (`--accent-2` for future items), the title in Inter 600, and a "FUTUR" tag for future items.
  - `pointer-events: none`.
  - It mustn't use the display font below 22 px.

- [ ] **Step 6: Wire it up.** `Exhibits` maps `layoutExhibits(EXHIBITS)` to `ExhibitStand`s, and `Scene` mounts `<Exhibits/>`.

- [ ] **Step 7: Verify.** Run `npm run lint && npm run typecheck && npm test && npm run build`. Expected: PASS. Then in dev:
  - Columns far ahead show only gold rings, rise between 30 and 13 m, and stand fully up closer than that.
  - Scrolling back raises passed ones again.
  - Items bob, and labels appear only when a column is fully up.
  - With reduced motion emulated (DevTools), everything stands still and stays up.

- [ ] **Step 8: Commit, push and merge.** Commits:
  - `feat(museum): add Ionic column with emergence and floor clipping`
  - `feat(museum): add floating placeholder items by kind`
  - `feat(museum): add fading-memory look for future items`
  - `feat(museum): add exhibit labels`

  Rebase, push, PR, rebase-merge.

---

### Task 7: The drop (landing → floor)

Branch: `feat/landing-drop`.

**Files:**
- Create: `src/ui/Landing.tsx`, `src/ui/Landing.test.tsx`, `src/museum/EntranceMat.tsx`
- Modify: `src/ui/MuseumPage.tsx`, `src/app/globals.css`

**Interfaces:**
- Consumes: `dropAngleDeg`, `landingOpacity`, `viewportStore` (`f`), `scrollStore`, `reducedMotion`.
- Produces: `<Landing onEnter={() => void} />`

- [ ] **Step 1: Write the failing tests** in `Landing.test.tsx`:
  ```tsx
  render(<Landing onEnter={onEnter} />);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Musée des Réussites de l’Humanité');
  expect(screen.getByText('« Nous revenons de 2046. Nos souvenirs s’effacent : visitez vite. »')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Visite accessible' })).toHaveAttribute('href', '/visite');
  expect(screen.getByRole('link', { name: 'Pour les IA : MCP' })).toHaveAttribute('href', '/mcp');
  await user.click(screen.getByRole('button', { name: /Entrer au musée/ }));
  expect(onEnter).toHaveBeenCalledOnce();
  expect(screen.getByText('Faites défiler pour avancer')).toBeInTheDocument();
  ```
  Run it. Expected: FAIL.

- [ ] **Step 2: Build `Landing`.** Copy, layout and inline sizes come from `docs/design/artboards/Main.dc.html`:
  - quartz background with the double gold frame
  - perspective guide lines to the centre at 8% navy (an SVG)
  - a header with the logo slot, "Team Name" and the two links
  - left block:
    - the event line with crowns: "NUIT DE L'INFO 2026 / 20e ÉDITION"
    - a two-line h1, the second line indented
    - a diamond divider
    - the story line
    - the `.btn-primary` "Entrer au musée"
  - right: "2006" in gold over "→ 2046" in navy
  - a QR card placeholder at the top right: "Sur votre téléphone" / "Scannez pour visiter en mobile"
  - "Faites défiler pour avancer" at the bottom centre

  Run it. Expected: the tests pass.

- [ ] **Step 3: Implement the drop in `MuseumPage`.**
  - The landing sits in a fixed full-viewport wrapper with `perspective: {f}px; perspective-origin: 50% 50%`.
  - Inner element: `transform-origin: 50% 100%; transform: rotateX({dropAngleDeg(p)}deg); opacity: {landingOpacity(p, reduced)}`, updated from `scrollStore` through a ref (no React re-render per scroll).
  - When reduced, no rotation, only the opacity.
  - Once opacity hits 0, set `pointer-events: none` and `visibility: hidden` so it can't be focused.
  - `onEnter` → `scrollTo({ top: dropEnd · (scrollHeight − innerHeight), behavior: reduced ? 'auto' : 'smooth' })`.

- [ ] **Step 4: Build `EntranceMat`.**
  - A quartz plane from d 0 → 3.6, as wide as the road.
  - A `CanvasTexture` rendering the landing title on it, like the renderer's mat:
    - "NUIT DE L'INFO 2026 / 20e ÉDITION" near d 3.25
    - "Musée des Réussites" at 2.72
    - "de l'Humanité" at 2.2
    - "2006 → 2046" in gold at 1.5
  - Draw the text with the loaded display font. Wait on `document.fonts.ready` before drawing.

- [ ] **Step 5: Verify.** Run `npm run lint && npm run typecheck && npm test && npm run build`. Expected: PASS. Then in dev, at 1440×900:
  - scrolling slowly, the page's side edges slide along the lines to the vanishing point
  - the page lands between the gold borders
  - it cross-fades into the mat with no visible jump

  Repeat at 1920×1080 and 390×844. Emulate reduced motion: it should be a plain cross-fade.

- [ ] **Step 6: Commit, push and merge.** Commits: `test(landing): pin landing copy and links`, `feat(landing): add landing page from the artboard`, `feat(museum): drop the landing into the entrance mat`. Rebase, push, PR, rebase-merge.

---

### Task 8: Hover rotation, exhibit panel and click flight

Branch: `feat/exhibit-interaction`.

**Files:**
- Create: `src/lib/exhibit/flight.ts` + test, `src/ui/ExhibitPanel.tsx` + test, `src/ui/useFocusTrap.ts`, `src/museum/FlightLayer.tsx`, `src/museum/HoverOrbit.tsx`
- Modify: `src/museum/ExhibitStand.tsx`, `src/museum/ItemLabel.tsx`, `src/ui/MuseumPage.tsx`

**Interfaces:**
- Consumes: `hoverAngle`, `easeOutCubic`, `screenToWorld`, `projectToScreen`, `itemRefs`, `ItemMesh`, `EXHIBITS`, `SCENE.flight`.
- Produces:
  ```ts
  export type FlightState =
    | { status: 'idle' }
    | { status: 'flyingIn' | 'open' | 'flyingOut'; id: string; startedAt: number };
  export type FlightEvent =
    | { type: 'select'; id: string; now: number } | { type: 'close'; now: number }
    | { type: 'arrived' } | { type: 'returned' };
  export function flightReducer(s: FlightState, e: FlightEvent, reduced: boolean): FlightState;
  export function flightT(elapsedMs: number): number;        // easeOutCubic(clamp(elapsed / 700))
  export function arcPoint(t: number, from: Vec3, to: Vec3, lift: number): Vec3; // quadratic Bézier, control = midpoint + (0, lift, 0)
  export type Vec3 = { x: number; y: number; z: number };
  export const flightStore: Store<FlightState>;              // in src/ui/stores.ts
  export const hoverStore: Store<string | null>;
  ```
  `<ExhibitPanel exhibit onClose vitrineRef />`. `vitrineRef` points at the 300 × 400 vitrine element the flight targets.

- [ ] **Step 1: Write the failing tests** in `flight.test.ts`:
  ```ts
  const idle = { status: 'idle' } as const;
  expect(flightReducer(idle, { type: 'select', id: 'a', now: 0 }, false)).toEqual({ status: 'flyingIn', id: 'a', startedAt: 0 });
  expect(flightReducer(idle, { type: 'select', id: 'a', now: 0 }, true)).toMatchObject({ status: 'open', id: 'a' });
  const flying = { status: 'flyingIn', id: 'a', startedAt: 0 } as const;
  expect(flightReducer(flying, { type: 'select', id: 'b', now: 10 }, false)).toBe(flying);        // no double flight
  expect(flightReducer(flying, { type: 'close', now: 300 }, false)).toMatchObject({ status: 'flyingOut', id: 'a' }); // Esc mid-flight
  expect(flightReducer(flying, { type: 'arrived' }, false)).toMatchObject({ status: 'open', id: 'a' });
  const open = { status: 'open', id: 'a', startedAt: 0 } as const;
  expect(flightReducer(open, { type: 'select', id: 'b', now: 5 }, false)).toBe(open);
  expect(flightReducer(open, { type: 'close', now: 5 }, true)).toEqual(idle);
  expect(flightReducer({ status: 'flyingOut', id: 'a', startedAt: 0 }, { type: 'returned' }, false)).toEqual(idle);
  expect(flightReducer(idle, { type: 'close', now: 0 }, false)).toBe(idle);
  expect(flightT(0)).toBe(0); expect(flightT(350)).toBeCloseTo(0.875); expect(flightT(900)).toBe(1);
  const a = { x: 0, y: 0, z: 0 }, b = { x: 2, y: 0, z: -4 };
  expect(arcPoint(0, a, b, 1.2)).toEqual(a); expect(arcPoint(1, a, b, 1.2)).toEqual(b);
  expect(arcPoint(0.5, a, b, 1.2)).toEqual({ x: 1, y: 0.6, z: -2 });
  ```
  And in `ExhibitPanel.test.tsx`, using the Accord de Paris exhibit:
  - It renders a `dialog` with `aria-modal="true"` and the h2 "Accord de Paris".
  - It shows the labels "Année", "Où", "Qui" with "2015", "Paris, COP21" and "Les 196 parties à la convention climat".
  - It shows "L'histoire" and "Pourquoi ça compte pour 2046".
  - It shows the vitrine caption "VITRINE / GLISSEZ POUR TOURNER".
  - Focus starts on the close button (`aria-label="Fermer"`).
  - Esc calls `onClose`, and so does a click on the backdrop. A click inside the dialog doesn't.
  - Tab from the last focusable element wraps back to the first.
  - An exhibit with an empty `story` shows "Contenu provisoire".

  Run it. Expected: FAIL.

- [ ] **Step 2: Implement `flight.ts`, `useFocusTrap` and `ExhibitPanel`.**
  - Panel layout, sizes and copy from `ExhibitPanel.dc.html`:
    - a 940 px `.glass` dialog
    - left: the vitrine, 300 × 400, translucent with an ice border, gold corner brackets and a gold ring
    - right:
      - the year in display gold
      - the 60 px title with a diamond divider
      - the meta row Année / Où / Qui
      - the sections
      - sources in the footer
      - the hint "Échap ou clic à l'extérieur pour fermer"
    - close button 44 px square
  - Behind the panel: a backdrop with a 45% navy veil, plus `filter: blur(14px)` applied to the main canvas element while the panel is open.
  - On mobile (< 640 px), the panel is a bottom sheet (from `MobilePanel.dc.html`).

  Run the tests. Expected: PASS.

- [ ] **Step 3: Add hover.** In `ExhibitStand`:
  - `onPointerOver` → `hoverStore.set(id)` and `document.body.style.cursor = 'pointer'`; `onPointerOut` clears both
  - while hovered and not reduced, the item's `rotation.y = hoverAngle(t)`, where t counts from the hover start
  - `HoverOrbit`: a gold partial torus (about 300° arc, radius 0.75) around the item, tilted 75°
  - `ItemLabel` grows (scale 1.15) and adds the line "Il tourne sur lui-même · cliquez pour l'attirer"
  - clear the hover when the column sinks (k < 0.97) or the panel opens

- [ ] **Step 4: Add the click flight.**
  - **Click:** `onClick` → `flightStore` `select`. `MuseumPage` renders `ExhibitPanel` once the state isn't idle (its opacity follows `flightT` during flying states).
  - **`FlightLayer`:** a second fixed, full-viewport, transparent `<Canvas>` above the panel, with `pointer-events: none`, `aria-hidden`, and a camera copied each frame from the main camera's fov and position.
    - While `flyingIn`:
      - **from:** the item's world position (`itemRefs.get(id)`)
      - **to:** `screenToWorld` of the vitrine rect's centre at r = 3 m
      - **position:** `arcPoint(flightT(now − startedAt), from, to, SCENE.flight.lift)`
      - **scale:** lerps 1 → (vitrine height px × 0.55 × r / f) / item height
    - At t = 1, dispatch `arrived`.
    - Hide the original item on its column while the copy is out, and show an ice glow on the empty column.
  - **`open`:** the copy floats above the vitrine's gold ring at that same point, turning at `hoverAngle`. Pointer drag on the vitrine element (DOM listeners) adds azimuth.
  - **Close** (Esc, ×, backdrop): `flyingOut` plays the reverse path, then `returned` makes the column item visible again.
  - **Resize while open:** recompute the vitrine target.
  - **Reduced motion:** no copy flight and no turning. The copy sits in the vitrine and the panel fades in.

- [ ] **Step 5: Verify.** Run `npm run lint && npm run typecheck && npm test && npm run coverage && npm run build`. Expected: PASS, with `src/lib` and `src/ui` ≥ 80%. Then in dev:
  - Hovering turns an item once per 6 s.
  - Clicking flies it along an arc into the vitrine in about 0.7 s while the scene blurs.
  - The item stays sharp in the vitrine, turns slowly, and can be dragged.
  - Esc flies it back.
  - Esc mid-flight returns it cleanly.
  - Clicking another exhibit while one is open does nothing.

- [ ] **Step 6: Commit, push and merge.** Commits:
  - `test(exhibit): pin flight state machine and arc`
  - `feat(exhibit): add flight state machine`
  - `test(ui): pin exhibit panel dialog behaviour`
  - `feat(ui): add glass exhibit panel with vitrine`
  - `feat(museum): rotate items on hover`
  - `feat(museum): fly items into the vitrine`

  Rebase, push, PR, rebase-merge.

---

### Task 9: The final item, darkening and spotlight

Branch: `feat/final-spotlight`.

**Files:**
- Create: `src/museum/FinalSpot.tsx`, `src/museum/HintPlaque.tsx`
- Modify: `src/museum/Scene.tsx`, `src/museum/Sky.tsx`

**Interfaces:**
- Consumes: `darknessTarget`, `darknessAt`, `cameraD`, `SCENE.arrival`, `SCENE.exhibits.finalD`, `lightsStore`, the Sky `uDim` uniform.

- [ ] **Step 1: Build `FinalSpot`.** Each frame:
  - `target = darknessTarget(p, finalD − camD)`
  - when `target` changes, record `from` = the current darkness and the start time
  - `darkness = darknessAt(from, target, elapsed, reduced)`

  Then apply it:
  - multiply the hemisphere and directional light intensities by (1 − darkness)
  - set Sky `uDim = darkness`
  - lerp the fog colour toward #03060F by darkness, and pull fog near/far in by up to 40%
  - the lens materials use emissive, so they stay lit

- [ ] **Step 2: Add the spotlight.**
  - A white `SpotLight` above the final column (y +6, angle 0.28, penumbra 0.4, decay 1.5), intensity scaled by darkness, targeting the column.
  - Visible light: an additive, transparent cone mesh (opacity 0.12 · darkness) and a bright floor-pool disc (radial white gradient texture, opacity 0.85 · darkness).

- [ ] **Step 3: Build `HintPlaque`.**
  - drei `Html` beside the lens (X + 1.2), shown when darkness > 0.5.
  - A glass plaque reading "Vérité ou intox ?" (display font, ≥ 22 px), then "Approchez…" and "Cliquez pour examiner" (Inter).
  - Clicking the lens follows the same flight as other exhibits (Task 8). The lens panel's « Ouvrir le détecteur » button comes in the next plan.

- [ ] **Step 4: Verify.** Run `npm run lint && npm run typecheck && npm test && npm run build`. Expected: PASS. Then in dev:
  - Scrolling to the end dims the whole scene to near-black in about 1.2 s.
  - Only the cone, the pool, the column and the lens stay lit.
  - Scrolling back up lifts the dark.
  - With reduced motion, it switches instantly.

- [ ] **Step 5: Commit, push and merge.** Commits: `feat(museum): darken the museum on arrival`, `feat(museum): spotlight the final item with hint plaque`. Rebase, push, PR, rebase-merge. Check the final Sonar gate on main is green, and post the Vercel URL to Akrem.

---

## Self-review notes

- **HANDOFF coverage:**

  | Item | Task |
  |---|---|
  | Camera, perspective, scroll mapping | 2, 3, 5 |
  | Ground and road | 5 |
  | Sky and fog | 5 |
  | Exhibits, column, emergence, floating, future look, placeholders, labels | 6 |
  | Hover and click | 8 |
  | Arrival | 9 |
  | The drop | 7 |
  | Reduced motion | 3, 6, 7, 8, 9 |

  The HUD, the Plan du musée menu, `/visite`, the guard, the detector UI, MCP and Brandak are deliberately deferred to the next plan.
- **Spec P0:** skeleton, Toyota, Sonar, one test and Vercel are in Task 1. Steps 11–12 depend on Akrem's answers.
- **Calls made here** (HANDOFF leaves these open):
  - scroll length 1200 vh
  - damping λ 4
  - flight arc lift 1.2 m
  - road guides fixed at 1.9 m while the borders follow the road half-width
  - a separate overlay `FlightLayer` canvas, so the flying item stays sharp above the blurred scene and the panel's backdrop
  - the camera starts at −hinge for the current viewport (3.12 m only at 60°), so the drop lands on every screen
  - `src/app` instead of `app/` (create-next-app's `--src-dir` layout)
