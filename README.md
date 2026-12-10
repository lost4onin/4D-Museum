# Musée 2046 · Nuit de l'Info 2026

Le musée des réussites de l'Humanité, de 2006 à 2046, en un seul site web. La page d'accueil bascule et devient le sol d'une esplanade de quartz à ciel ouvert. On y avance dans le temps, le long d'une allée cramoisie, entre des œuvres en 3D posées sur des colonnes. Au bout de l'allée, seule sous un projecteur, la dernière œuvre est **Prisme-26**, le détecteur de vérité conçu par l'équipe.

Le même site porte les cinq défis partenaires : **Deliwrapp**, **A2TS**, **Cyberg**, **Brandak** et **Toyota**.

**Site en ligne :** https://4-d-museum.vercel.app

## Sommaire

- [La visite](#la-visite)
- [La collection](#la-collection)
- [Les défis](#les-défis)
- [Lancer le projet](#lancer-le-projet)
- [Architecture](#architecture)
- [API](#api)
- [Qualité et CI](#qualité-et-ci)
- [Accessibilité](#accessibilité)
- [Documentation](#documentation)
- [Équipe](#équipe)

## La visite

1. **Accueil.** Une page classique : logo, présentation, carte « Sur votre téléphone » avec un QR code. En défilant, la page bascule à plat et devient le sol du musée.
2. **L'allée.** Chaque cran de molette fait avancer dans le temps. Le bandeau du haut (HUD) affiche l'année. Les colonnes sortent du sol à l'approche et le brouillard cache le lointain. Les œuvres flottent et oscillent doucement.
3. **Les œuvres.** Elles alternent : la première à droite, la suivante un peu plus loin à gauche, et ainsi de suite. Au survol, l'œuvre tourne sur elle-même. Au clic, elle vole jusqu'à une vitrine, avec son cartel (année, histoire, pourquoi elle compte pour 2046). On la fait tourner en la glissant.
4. **Souvenirs du futur.** Les œuvres après 2026 sont imaginées, pas des faits. Elles sont légèrement transparentes et portent l'étiquette « SOUVENIR DU FUTUR ».
5. **L'arrivée.** À 48 m, le musée s'éteint en 1,2 s. Prisme-26 reste seul sous un projecteur blanc. Son cartel ouvre le **Détecteur de vérité**.

À tout moment, on peut aussi :

- ouvrir le **plan du musée** pour sauter à une œuvre ;
- relire l'aide « Comment visiter » (trois étapes, montrée à la première visite) ;
- passer à la **Visite accessible** (`/visite`), la version sans 3D.

## La collection

Les 16 œuvres sont des illustrations 3D procédurales en Three.js, dans `src/models/`, chacune sous 1 500 triangles. Leurs textes viennent de `src/models/index.js` (`MUSEUM_MILESTONES`), et le site les lit directement (`src/content/exhibits.ts`).

| Année | Œuvre | Période |
|---|---|---|
| 2007 | L'ordinateur de poche tactile | 2006 → 2015 |
| 2012 | Le Boson de Higgs et l'éveil du Deep Learning | 2006 → 2015 |
| 2012 | CRISPR-Cas9 : Les ciseaux génétiques | 2006 → 2015 |
| 2015 | L'Accord de Paris et les 17 ODD | 2006 → 2015 |
| 2019 | La première photographie d'un trou noir | 2016 → 2025 |
| 2020 | Les vaccins à ARN messager | 2016 → 2025 |
| 2022 | Le télescope James Webb & l'IA générative | 2016 → 2025 |
| 2024 | Les fusées orbitales réutilisables rattrapées en vol | 2016 → 2025 |
| 2026 | **Prisme-26 : L'Investigateur IA** (œuvre de l'équipe, au bout de l'allée) | 2026 → 2035 |
| 2029 | Les premiers corridors de voitures volantes (eVTOL) · *futur* | 2026 → 2035 |
| 2030 | Le Bilan des ODD et les Villes-Éponges · *futur* | 2026 → 2035 |
| 2033 | L'ordinateur quantique et le stockage sur ADN · *futur* | 2026 → 2035 |
| 2036 | Le traducteur neuronal universel instantané · *futur* | 2036 → 2046 |
| 2039 | Le premier réacteur à fusion nucléaire commercial · *futur* | 2036 → 2046 |
| 2042 | La bio-impression d'organes sur mesure · *futur* | 2036 → 2046 |
| 2045 | Le textile thermo-cinétique (Concours Lépine du Siècle) · *futur* | 2036 → 2046 |

**Placement** (`src/lib/layout/exhibits.ts`) : les 15 œuvres latérales sont espacées régulièrement de 4,6 m à 43,6 m (environ 2,8 m entre deux œuvres), en alternant droite et gauche. Prisme-26 ferme l'allée à 48 m, au centre.

**Ajouter une œuvre :** créer un modèle dans `src/models/` en respectant ces règles :

- importer uniquement `three` ;
- exporter `createModel()`, qui renvoie un `THREE.Group` ;
- moins de 1 500 triangles, dans un volume d'environ 2 × 2 × 2 ;
- base à Y = 0, face avant vers +Z.

Puis l'ajouter à `MUSEUM_MILESTONES` dans `src/models/index.js`. Le test `src/museum/modelItem.test.ts` vérifie ces contraintes pour chaque modèle.

## Les défis

### To IA or not to BE (Deliwrapp) : le Gardien

À l'entrée du musée, le Gardien interroge le visiteur en 5 à 8 réponses pour décider s'il est humain ou IA. Il rend ensuite un verdict argumenté : *Humain certifié*, *Machine suspectée* ou *Indéterminé*. Ce verdict devient le **pass visiteur**. On peut quitter le Gardien à tout moment. Il se joue aussi sans 3D, sur `/gardien`.

- **Questions variées :** les questions, leur formulation et leur ordre changent à chaque partie.
- **Détection hybride et explicable**, sur quatre sources :
  - les mesures du navigateur : temps de réponse, rythme de frappe, collage, corrections ;
  - des signaux de texte calculés en TypeScript (`src/modules/guard/signals.ts`) ;
  - des questions-pièges ;
  - un juge LLM (Groq).
- **Score final :** une formule documentée et testée (`score.ts`), qui pèse 45 % pour les signaux et 55 % pour le juge.
- **Sans LLM :** si Groq est absent ou limité, le Gardien le dit en restant dans son personnage. Il pose alors les questions préparées et conclut sur les seuls signaux.
- **Évaluation réelle** (4 parties contre Groq, environ 8 min) :
  `LIVE=1 npx vitest run src/modules/guard/guard.eval.test.ts --silent=false`

Code : `src/modules/guard/`, `src/ui/guard/`, `src/app/api/guard/`, `src/app/gardien/`.

### Info ou intox ? (A2TS) : le Détecteur de vérité

On l'ouvre depuis le cartel de Prisme-26 ou sur `/detecteur`. On y colle un texte (article, post, message) et le détecteur rend :

- un **score de fiabilité de 0 à 100** et une bande : *Fiable*, *Douteux*, *Trompeur* ou *Incertain*, toujours avec une icône et un mot ;
- les affirmations du texte, chacune avec son verdict ;
- six critères de forme : sources, ton alarmiste, affirmations absolues, chiffres sans source, dates, cohérence ;
- les passages cités, les incertitudes et des conseils pour vérifier soi-même.

La méthode est celle d'un fact-checker :

1. relever les affirmations ;
2. donner un verdict pour chacune ;
3. combiner règles fixes et IA ;
4. appliquer des règles de décision avec plafonds (une affirmation fausse plafonne le score à 30, par exemple).

Si l'IA est indisponible, le détecteur passe en mode « RÈGLES SEULES » et le dit. Un texte collé est toujours traité comme une donnée : une tentative d'injection est signalée et ignorée.

**Précision mesurée :** 16/20 (80 %) sur le jeu étiqueté, et 7/8 sur des textes mis de côté pendant les réglages. Méthode complète, tableau des mesures et limites : [`docs/truth-lens.md`](docs/truth-lens.md).

Code : `src/modules/truth-lens/`, `src/ui/detector/`, `src/app/api/truth/analyze/`, `src/app/detecteur/`.

### IA qu'à demander (Cyberg) : le serveur MCP

Le musée sert aussi les IA : un serveur MCP (Streamable HTTP) sur **`/api/mcp`**, avec les mêmes données que le site. La page **`/mcp`** donne l'adresse, la configuration pour chaque client et des exemples de demandes.

| Outil | Rôle |
|---|---|
| `list_exhibits` | Liste les œuvres dans l'ordre du temps, avec un filtre par années (`fromYear`, `toYear`) ou les seuls souvenirs du futur (`futureOnly`) |
| `get_exhibit` | Renvoie le cartel complet d'une œuvre : année, lieu, personnes, histoire, pourquoi elle compte, sources |
| `analyze_text` | Passe un texte au Détecteur de vérité |
| `guard_start`, `guard_answer` | L'interrogatoire du Gardien pour une IA : question, jeton, puis verdict avec indices |

- Les descriptions des outils sont bilingues (français et anglais).
- Les entrées sont validées par zod.
- `analyze_text` est limité en débit.
- Les citations renvoyées sont marquées comme données non fiables.

Configuration des clients, à adapter avec l'adresse du site :

```jsonc
// Cursor : .cursor/mcp.json
{ "mcpServers": { "musee-2046": { "url": "http://localhost:3000/api/mcp" } } }

// VS Code : .vscode/mcp.json
{ "servers": { "musee-2046": { "type": "http", "url": "http://localhost:3000/api/mcp" } } }

// Claude Desktop : claude_desktop_config.json, via le pont mcp-remote
{ "mcpServers": { "musee-2046": { "command": "npx", "args": ["-y", "mcp-remote", "http://localhost:3000/api/mcp"] } } }
```

À essayer :

- « Fais-moi visiter le Musée 2046 : quelles sont les œuvres entre 2016 et 2025 ? »
- « Lis le cartel de l'Accord de Paris et explique-moi pourquoi il compte pour 2046. »

Code : `src/mcp/`, `src/app/api/mcp/`, `src/app/mcp/`.

### Brandak

La marque **Musée 2046** a été créée dans Brandak, aux couleurs du site : bleu nuit `#0B1433`, or `#FFA51F` et glace `#9ED8EE`. Une vingtaine de designs sont redessinés à ces couleurs et utilisés chacun à un endroit précis du parcours, dans `public/brandak/` :

- l'écran de lancement, les favicons et les images Open Graph ;
- les illustrations de l'aide ;
- les états vides et hors ligne ;
- les pages 404 et 500 ;
- le QR code ;
- la médaille, détournée en sceau du pass visiteur.

Le choix et la place de chaque design sont expliqués dans [`docs/brandak/note.md`](docs/brandak/note.md).

### Développez façon TPS (Toyota)

Le dépôt est suivi par la chaîne CI Toyota :

- branches courtes `feat/…` ;
- Conventional Commits ;
- merge par rebase ;
- tests Vitest avec couverture LCOV ;
- Quality Gate SonarCloud, sans aucune exclusion de fichiers.

Le workflow `.github/workflows/appeler-tps-challenge.yml` reste tel que généré. Voir [Qualité et CI](#qualité-et-ci).

## Lancer le projet

Prérequis : Node.js 24 et npm.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # tests Vitest
npm run coverage   # couverture LCOV dans coverage/lcov.info
npm run lint       # ESLint (avec eslint-plugin-sonarjs)
npm run typecheck  # tsc --noEmit
npm run build      # build de production Next.js
```

### Variables d'environnement

À mettre dans `.env.local`, qui n'est jamais commité. Sans clé Groq, le site marche entièrement, avec les replis sans IA.

| Variable | Rôle |
|---|---|
| `GROQ_API_KEY` | Clé Groq, utilisée côté serveur uniquement (Gardien et Détecteur) |
| `GROQ_MODEL` | Facultatif : modèle Groq, par défaut `openai/gpt-oss-120b` |
| `VERCEL_PROJECT_PRODUCTION_URL` | Fournie par Vercel : sert à construire l'adresse publique du serveur MCP |

Les évaluations en conditions réelles utilisent aussi `LIVE=1`, `EVAL_OUT`, `RULES_ONLY`, `HOLDOUT` et `PACE_MS`. Voir [`docs/truth-lens.md`](docs/truth-lens.md).

## Architecture

**Pile technique :**

- Next.js 16 (App Router), React 19 ;
- React Three Fiber, drei et Three.js pour la scène ;
- zod pour la validation, mcp-handler pour le serveur MCP ;
- Groq (API compatible OpenAI, mode JSON) pour l'IA, appelé uniquement côté serveur ;
- Vitest, Testing Library et jsdom pour les tests.

```
src/
├── app/                 Pages et routes (App Router)
│   ├── page.tsx         Accueil + musée 3D
│   ├── visite/          Visite accessible (liste) et cartels (/visite/[id])
│   ├── gardien/         Le Gardien en 2D
│   ├── detecteur/       Le Détecteur de vérité
│   ├── mcp/             Page de connexion pour les IA
│   └── api/             guard, truth/analyze, mcp
├── content/             Collection (exhibits.ts), types, textes Brandak
├── models/              Les 16 illustrations 3D procédurales + index.js
├── museum/              Composants R3F : scène, colonnes, sol, ciel, projecteur final
├── lib/                 Logique pure et testée : scène, scroll, layout, LLM, limite de débit
├── modules/
│   ├── guard/           Gardien : signaux, score, verdict, prompt, tour de jeu
│   └── truth-lens/      Détecteur : règles, juge IA, combinaison, évaluation
├── mcp/                 Outils MCP (list_exhibits, get_exhibit, analyze_text)
├── ui/                  Interface : HUD, panneau d'œuvre, plan, aide, Gardien, Détecteur
└── styles/              Tokens de design (couleurs, polices, verre, boutons)
```

**Principes :**

- **Logique pure à part.** Elle vit dans `src/lib` et `src/modules`, avec ses tests : phases de défilement, projection, émergence des colonnes, brouillard, placement, signaux et score du Gardien, règles du Détecteur. Les composants WebGL restent minces.
- **Constantes de la scène** dans un seul fichier typé, `src/lib/scene/config.ts` : caméra, hauteur des yeux 1,8 m, colonnes à X ±4,6, brouillard 15 → 42 m, émergence 13 → 30 m, objet final à 48 m.
- **Toutes les couleurs** viennent de `src/styles/tokens.css`.
- **Interface en français.** Titres en Grenze Gotisch, en attendant Highcrest ; texte en Inter.

## API

Toutes les routes valident leur entrée avec zod et sont limitées en débit par client.

| Route | Entrée | Sortie |
|---|---|---|
| `POST /api/guard` | Toute la conversation (le serveur ne garde aucun état) et les mesures du navigateur | Le tour suivant du Gardien : réplique, score, verdict final éventuel |
| `POST /api/truth/analyze` | `{ "text": "…" }`, de 1 à 4 000 caractères | Score, bande, critères, affirmations, incertitudes, conseils, `llmUsed` |
| `GET/POST /api/mcp` | Protocole MCP (Streamable HTTP) | Outils `list_exhibits`, `get_exhibit`, `analyze_text` |

En cas d'excès, les routes répondent `429` avec un message en personnage, par exemple « Le Gardien reprend son souffle ».

## Qualité et CI

- **Hook `pre-push`** (Husky) : `npm run lint && npm run typecheck && npm test`. Rien ne part si l'un échoue.
- **CI des pull requests** (`.github/workflows/ci.yml`) : lint, typecheck, tests avec couverture et `npm audit --audit-level=high`.
- **Workflow Toyota** (`appeler-tps-challenge.yml`) sur `main` : Quality Gate SonarCloud. `main` est protégée, donc un Quality Gate rouge bloque le merge.
- **Tests :** environ 470 tests Vitest dans 55 fichiers. Objectif de couverture : au moins 80 % sur le nouveau code. Les tests qui appellent vraiment Groq ne tournent qu'avec `LIVE=1`.
- **Git :**
  - branches courtes `feat/…` ou `fix/…` ;
  - Conventional Commits (`feat(museum): …`, `fix(layout): …`) ;
  - rebase plutôt que merge de `main` ;
  - jamais de force-push sur `main`.

## Accessibilité

- Vrais boutons, liens et libellés, avec `aria-label` sur les boutons qui n'ont qu'une icône.
- Les dialogues gardent le focus et se ferment avec Échap.
- Contraste du texte d'au moins 4,5:1.
- Les verdicts et les bandes de score montrent toujours une icône et un mot, jamais la couleur seule.
- `prefers-reduced-motion` est respecté :
  - un fondu remplace la bascule de l'accueil ;
  - les colonnes sont debout dès le départ ;
  - pas de flottement, de rotation au survol ni de vol vers la vitrine ;
  - l'extinction finale est instantanée.
- Sans WebGL, le musée reste visitable par la **Visite accessible** (`/visite`). Chaque œuvre a sa page de cartel (`/visite/[id]`), prérendue.
- Pas de barre de défilement visible, mais le défilement reste natif.

## Documentation

- [`docs/superpowers/specs/2026-12-03-musee-2046-design.md`](docs/superpowers/specs/2026-12-03-musee-2046-design.md) : conception (comportement, architecture, API, MCP, tests, git, plan de la nuit).
- [`docs/design/HANDOFF.md`](docs/design/HANDOFF.md) : direction visuelle et constantes de la scène 3D. Ce document prime sur la conception pour l'apparence.
- [`docs/design/tokens.css`](docs/design/tokens.css) : couleurs, polices, rayons, verre, boutons.
- [`docs/truth-lens.md`](docs/truth-lens.md) : méthode et précision du Détecteur de vérité.
- [`docs/brandak/note.md`](docs/brandak/note.md) : designs Brandak retenus et leur place.
- [`CLAUDE.md`](CLAUDE.md) : règles du dépôt pour les agents de code.

## Équipe

_Akrem Medimagh et Mohamed Maaloul_
