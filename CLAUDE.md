# Musée 2046 (Nuit de l'Info 2026)

A museum of humanity's achievements from 2006 to 2046, as one website. It also carries the partner challenges: Deliwrapp, A2TS, Cyberg, Brandak and Toyota.

## Read these first

- `docs/superpowers/specs/2026-12-03-musee-2046-design.md` covers what to build: behaviour, architecture, API, MCP, tests, git rules and the night plan.
- `docs/design/HANDOFF.md` covers how it looks, and the 3D scene numbers. **It overrides the design doc on the look**: an open-air quartz esplanade instead of a hall, no themes, nothing on the floor, a crimson road, columns that rise out of the ground, floating items, hover rotation, the click flight into the vitrine, and the final item under a spotlight. Its section 1 lists every override.
- `docs/design/tokens.css` holds every colour, font, radius, glass and button value. Import it once in `app/layout.tsx` and use the variables; don't hard-code colours.
- The artboards (`artboards/*.dc.html`) and the projection maths that drew the mockups (`reference/mockup_renderer.py`) are in `../musee-design-reference/` (outside the repo) and the live canvas https://claude.ai/artifact/4uroN81QhJgkwEUFsN8udc. Read the artboards for exact French copy, sizes and inline styles; copy the renderer's constants, not its code. They're kept out of the repo because SonarCloud would analyse them as code.
- Live design canvas: https://claude.ai/artifact/4uroN81QhJgkwEUFsN8udc

## Stack

Next.js (App Router), React Three Fiber, drei, zod, mcp-handler, Vitest with LCOV coverage. Deploy on Vercel. The LLM is Groq, called server-side only, through `src/lib/llm/`.

## Rules

- **UI language:** the UI is in French; take copy from the artboards.
- **Scene constants:** they live in one typed config file (camera, FOV, eye height 1.8, road half-width, pillar X ±4.6, fog 15 → 42 m, emergence 13 → 30 m, float 0.32 m, bob ±6 cm / 3 s, final item at Z 48).
- **Logic and tests:** pure logic goes in `src/lib` and `src/modules`, with Vitest tests. That covers scroll phases, projection, `emerge(r)`, fog, road width from the viewport, layout, and the guard's signals, score and verdict. The aim is ≥ 80% coverage on new code.
- **Toyota challenge eligibility (overrides the design doc §10):**
  - No file exclusions in SonarCloud: no `sonar.exclusions`, no `sonar.coverage.exclusions`, and no `sonar-project.properties`, since the Toyota workflow derives the project key and settings itself.
  - Keep WebGL components thin and cover what you can.
  - The workflow file must stay byte-for-byte as generated, at `.github/workflows/appeler-tps-challenge.yml`.
  - At least 20 commits over the night.
  - `main` protected, so a red Quality Gate blocks merging.
- **Ownership:** `src/modules/truth-lens/` belongs to the A2TS session. Don't edit it, apart from `contract.ts` by agreement.
- **Accessibility:**
  - Use real buttons, links and labels, and add `aria-label` on icon-only buttons.
  - Dialogs trap focus and close on Esc.
  - Text contrast is at least 4.5:1.
  - Verdicts and score bands always show icon + label, never colour alone.
  - Respect `prefers-reduced-motion`; HANDOFF section 2 lists what changes.
  - The museum must work without WebGL: use the "Visite accessible" fallback.
- **No visible scroll bar.** Keep native scrolling.
- **Fonts:** Highcrest is the display font, but its file isn't in the repo yet, so Grenze Gotisch is the fallback. Use it for titles only: never all caps, never under 22 px. Use Inter for everything else.
- **Git:** follow the design doc. Use short `feat/…` branches, Conventional Commits, rebase rather than merge main, and keep `main` green for SonarCloud. Never force-push to main.
- **Ask first:** ask Akrem before anything that needs an account, a secret (GROQ_API_KEY, SONAR_TOKEN), Vercel or GitHub settings, or deleting files.

## v2 (branch `v2`)

- The v2 design is `docs/superpowers/specs/2026-12-08-musee-2046-v2-design.md`; it overrides the rules above where they differ.
- `src/modules/truth-lens/` is no longer locked: the A2TS night session is over.
- Tokens live in `src/styles/tokens.css`; global CSS is split by area in `src/styles/`, imported in order from `src/app/globals.css`.
- Never credit an AI as author or co-author anywhere (commits, PRs, docs, the site).
