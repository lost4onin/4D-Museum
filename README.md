# Musée 2046 · Nuit de l'Info 2026

Le musée des réussites de l'Humanité, de 2006 à 2046, en un seul site web. La page d'accueil bascule et devient le sol d'une esplanade de quartz à ciel ouvert. On y avance dans le temps le long d'une allée cramoisie, entre des œuvres en 3D posées sur des colonnes. Au bout de l'allée, seule sous un projecteur, la dernière œuvre est **Prisme, le détecteur de vérité**, conçu par l'équipe.

Le même site porte les cinq défis partenaires : **Deliwrapp** (le Gardien), **A2TS** (le Détecteur), **Cyberg** (le serveur MCP), **Brandak** et **Toyota**.

**Site en ligne :** https://4-d-museum.vercel.app

## Sommaire

- [La visite](#la-visite)
- [La collection](#la-collection)
- [Le Gardien](#le-gardien-deliwrapp)
- [Le Détecteur de vérité](#le-détecteur-de-vérité-a2ts)
- [Le serveur MCP](#le-serveur-mcp-cyberg)
- [Référencement et découverte par les IA](#référencement-et-découverte-par-les-ia)
- [Données et vie privée](#données-et-vie-privée)
- [Brandak et Toyota](#brandak)
- [Lancer le projet](#lancer-le-projet)
- [Architecture](#architecture)
- [API](#api)
- [Qualité et CI](#qualité-et-ci)
- [Accessibilité](#accessibilité)
- [Documentation](#documentation)
- [Équipe](#équipe)

## La visite

1. **L'accueil et la bascule.** Une page classique : logo, présentation, carte « Sur votre téléphone » avec un QR code. En défilant, la page bascule à plat et devient le sol du musée ; le tapis d'entrée s'efface sur les premiers mètres de marche.
2. **La marche.** Chaque cran de molette fait avancer dans le temps, sur une allée cramoisie. Le bandeau du haut (HUD) affiche l'année et un repère par œuvre (visitée ou non, cliquable pour y aller). Le brouillard cache le lointain.
3. **Les colonnes qui sortent du sol.** À l'approche, chaque colonne ionique monte du sol, puis son œuvre vient se poser au-dessus et flotte en oscillant doucement. Au survol, l'œuvre tourne sur elle-même.
4. **Les œuvres.** Elles alternent droite et gauche. Chacune a une étiquette cliquable (bouton réel, accessible au clavier) ; les étiquettes ne se recouvrent pas, et deux au plus sont affichées sur téléphone.
5. **Les cartels.** Au clic, l'œuvre vole jusqu'à une vitrine et son cartel s'ouvre : où, qui, l'histoire, « Pourquoi ça compte pour 2046 », les sources, œuvre précédente et suivante. On fait tourner l'œuvre en la glissant.
6. **Souvenirs du futur.** Les œuvres après 2026 sont imaginées, pas des faits : en verre de glace, avec l'étiquette « SOUVENIR DU FUTUR ».
7. **Le voyage.** Le plan du musée et la frise du HUD permettent de sauter à une œuvre. Un saut court glisse ; un saut long devient un « voyage » d'environ 2 s à travers une lumière blanche, l'année défile, les colonnes se redressent à l'arrivée. Toute entrée le saute.
8. **Les succès.** 25 succès (bronze, argent, or, secrets), annoncés par un toast en haut à gauche, listés dans un panneau (indices, « ??? » pour les cachés). Ils sont gardés dans le navigateur.
9. **Des clins d'œil cachés.** Quelques détails discrets attendent ceux qui regardent bien, ou qui parlent au Gardien. Ils ne bloquent jamais rien et on ne les révèle pas ici.
10. **L'arrivée et la fin.** À 48 m, le musée s'éteint. Prisme reste seul sous un projecteur ; son cartel ouvre le Détecteur. Une carte de fin résume la visite (temps passé, œuvres vues, succès), propose de rejouer le Gardien et de partager.

À tout moment, on peut aussi ouvrir le plan, relire les repères d'aide (donnés au fil de la visite), ou passer à la **Visite accessible** (`/visite`), la version sans 3D.

## La collection

Les 16 œuvres sont des illustrations 3D procédurales en Three.js, dans `src/models/`, chacune sous 1 500 triangles. Les années et les modèles viennent de `src/models/index.js` (`MUSEUM_MILESTONES`) ; les cartels complets (où, qui, histoire, pourquoi ça compte pour 2046, sources) sont dans `src/content/cartels.ts`, assemblés par `src/content/exhibits.ts`.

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
| 2026 → 2046 | **Prisme, le détecteur de vérité** (œuvre de l’équipe, au bout de l’allée) | 2026 → 2035 |
| 2029 | Les premiers corridors de voitures volantes (eVTOL) · *futur* | 2026 → 2035 |
| 2030 | Le Bilan des ODD et les Villes-Éponges · *futur* | 2026 → 2035 |
| 2033 | L'ordinateur quantique et le stockage sur ADN · *futur* | 2026 → 2035 |
| 2036 | Le traducteur neuronal universel instantané · *futur* | 2036 → 2046 |
| 2039 | Le premier réacteur à fusion nucléaire commercial · *futur* | 2036 → 2046 |
| 2042 | La bio-impression d'organes sur mesure · *futur* | 2036 → 2046 |
| 2045 | Le textile thermo-cinétique (Concours Lépine du Siècle) · *futur* | 2036 → 2046 |

**Placement** (`src/lib/layout/exhibits.ts`) : les 15 œuvres latérales sont espacées régulièrement de 4,6 m à 43,6 m (environ 2,8 m entre deux œuvres), en alternant droite et gauche. Prisme ferme l'allée à 48 m, au centre.

**Ajouter une œuvre :** créer un modèle dans `src/models/` en respectant ces règles :

- importer uniquement `three` ;
- exporter `createModel()`, qui renvoie un `THREE.Group` ;
- moins de 1 500 triangles, dans un volume d'environ 2 × 2 × 2 ;
- base à Y = 0, face avant vers +Z.

Puis l'ajouter à `MUSEUM_MILESTONES` dans `src/models/index.js`. Le test `src/museum/modelItem.test.ts` vérifie ces contraintes pour chaque modèle.


## Le Gardien (Deliwrapp)

*To IA or not to BE.* Le Gardien interroge le visiteur en 5 à 8 réponses pour décider s'il est humain ou IA, puis rend un verdict argumenté : *Humain certifié*, *Machine suspectée* ou *Indéterminé*. Ce verdict devient le **pass visiteur**. On peut le quitter à tout moment. Il se joue aussi sans 3D, sur `/gardien`.

- **Tours signés par le serveur.** `POST /api/guard {start:true}` renvoie un jeton signé (HMAC) ; chaque réponse le renvoie avec l'historique. Le serveur mesure lui-même le temps, vérifie que les mesures du navigateur (temps, frappes, collage, longueur) sont plausibles, et refuse (400) un historique falsifié, réordonné, un tour en trop ou une réponse hors délai (30 min). Un verdict ne se forge donc pas depuis le client.
- **Résistance à l'injection.** La conversation part au modèle comme une donnée structurée et balisée ; l'influence du juge est bornée (la formule reste celle des signaux) ; les répliques, clôtures et indices écrits par le modèle passent un filtre (consignes, mots de « note interne », slogans en capitales, texte de l'invite) et sont remplacés par des lignes préparées en cas de doute ; un marqueur secret (canari) détecte une fuite de l'invite. Donner des ordres au Gardien compte comme un indice contre soi.
- **Détection explicable** : mesures du navigateur, signaux de texte calculés en TypeScript, questions-pièges, juge LLM (Groq, basse température). Score = 45 % signaux + 55 % juge (`score.ts`) ; un seul tour ne pèse jamais plus de ±30 points et un signal répété compte de moins en moins.
- **Confiance honnête.** Verdict machine à 62 et plus, humain à 38 et moins (68 / 32 sans juge). La confiance affichée est plafonnée : 95 % si juge et signaux concordent après 6 réponses, 80 % si l'accord est partiel, 65 % s'ils divergent, 60 % sans juge ou si les mesures n'ont pas été crues.
- **Sans LLM**, le Gardien le dit en restant dans son personnage, pose les questions préparées et conclut sur les seuls signaux.

Code : `src/modules/guard/`, `src/ui/guard/`, `src/app/api/guard/`, `src/app/gardien/`.

## Le Détecteur de vérité (A2TS)

On l'ouvre depuis le cartel de Prisme ou sur `/detecteur`. On y colle un texte et il rend un score de fiabilité de 0 à 100 avec une bande (*Fiable*, *Douteux*, *Trompeur* ou *Incertain*, toujours avec une icône et un mot), les affirmations relevées avec leur verdict, six critères de forme (sources, ton alarmiste, affirmations absolues, chiffres sans source, dates, cohérence), les passages cités, les incertitudes et des conseils pour vérifier soi-même.

**Méthode honnête.** Il juge la **plausibilité** et la **vérifiabilité**, pas la vérité. Il ne consulte ni internet ni base de données, et ne prétend jamais l'avoir fait : toute raison qui prétend à une recherche est réécrite et le verdict descend d'un cran. Un verdict n'est « établi » ou « faux » que s'il s'appuie sur un consensus, et la confiance est plafonnée à 75 %. Règles fixes (40 %) et IA (60 %) sont combinées, puis des règles de décision plafonnent le score (une affirmation fausse, 30 ; douteuse, 55). Sans IA, la page affiche « Règles seules » et le dit. Le texte collé est toujours une donnée (encodé en JSON) ; une injection est signalée, ignorée, et plafonne le score. Les exemples de la page passent par le vrai moteur.

**Précision mesurée** (modèle `openai/gpt-oss-120b` sur Groq, textes français étiquetés à la main ; exact = bande attendue) :

| Mode | Jeu | Exact |
|---|---|---|
| Règles + IA | réglage (20 textes) | 16/20 (80 %) |
| Règles + IA | mis de côté (8 textes, jamais vus pendant les réglages) | 7/8 |
| Règles + IA | adversarial (13 textes : injections, faux remède, anglais…) | 12/13 (mesure v1, non refaite : quota Groq) |
| Règles seules | réglage / mis de côté / adversarial | 17/20 · 7/8 · 6/13 |

**Limites.** 41 textes sont un petit échantillon : une tendance, pas une garantie. L'IA juge d'après ses connaissances, sans recherche : les faits récents ou très locaux restent « invérifiables ». La frontière « douteux » / « trompeur » est la plus fragile. Méthode complète : [`docs/truth-lens.md`](docs/truth-lens.md).

Code : `src/modules/truth-lens/`, `src/ui/detector/`, `src/app/api/truth/analyze/`, `src/app/detecteur/`.

## Le serveur MCP (Cyberg)

Un serveur MCP (Streamable HTTP, sans compte) sur **`/api/mcp`**, avec les mêmes données que le site. Détail : [`docs/mcp.md`](docs/mcp.md).

| Outil | Rôle |
|---|---|
| `list_exhibits` | Les œuvres dans l'ordre du temps ; filtres `fromYear`, `toYear`, `futureOnly` |
| `get_exhibit` | Le cartel complet d'une œuvre |
| `analyze_text` | Passe un texte au Détecteur de vérité |
| `guard_start`, `guard_answer` | Une IA affronte le Gardien : première question et jeton, puis réponses, puis verdict avec indices |

- **Prompts :** `visite_guidee` (période, durée) et `verifier_une_info`.
- **Ressources :** `musee://oeuvres` (catalogue) et `musee://oeuvres/{id}` (cartel).
- **Instructions** envoyées à l'initialisation : ce qu'est le musée, comment le visiter, les « souvenirs du futur » à ne jamais présenter comme des faits.
- **Connexion en une étape par client**, sur la page **`/mcp`** : un clic (Cursor, VS Code, VS Code Insiders, LM Studio), une commande (Claude Code, Codex CLI, Gemini CLI) ou trois étapes (Claude, ChatGPT, Le Chat, Zed).
- Entrées validées par zod, limites de débit (60 appels par minute, 30 pour le Gardien), citations renvoyées marquées comme données non fiables. Découverte : [`/llms.txt`](https://4-d-museum.vercel.app/llms.txt) et [`/.well-known/mcp.json`](https://4-d-museum.vercel.app/.well-known/mcp.json).

Code : `src/mcp/`, `src/app/api/mcp/`, `src/app/mcp/`.

## Référencement et découverte par les IA

- Titre et description français par page, canonical, `sitemap.xml`, `robots.txt` (moteurs et crawlers d'IA autorisés ; `/admin` exclu), JSON-LD (WebSite, Museum, ItemList, BreadcrumbList), image Open Graph, texte lisible par les robots sur l'accueil (le musée est un canvas), 404 en `noindex`.
- Pour les IA : `/llms.txt` (résumé), `/llms-full.txt` (tous les cartels), `/.well-known/mcp.json` (carte du serveur), `/api/oeuvres` et `/api/oeuvres/[id]` (JSON sans MCP) et un bloc `#pour-les-ia`, masqué, qui reprend les faits du site, sans consigne.

Code : `src/lib/seo/`, `src/app/sitemap.ts`, `src/app/robots.ts`.

## Données et vie privée

Tout ce qu'un visiteur fait ou écrit est conservé pour améliorer le Gardien et le Détecteur ; la page **`/confidentialite`** l'explique en clair.

- **Conservé :** un identifiant anonyme tiré au hasard dans le navigateur (`localStorage`, aucun cookie) ; le parcours (œuvres ouvertes, voyages, pages, succès) ; les réponses au Gardien avec leurs signaux, scores et verdict ; les textes du Détecteur avec une empreinte SHA-256 et le résultat ; les appels MCP (outil, client, taille des arguments, jamais leur contenu).
- **IP :** jamais en clair, seulement un HMAC de la partie réseau, à clé changée chaque jour.
- **Nettoyage :** adresses e-mail, téléphones, IBAN et paramètres d'URL sont masqués avant stockage.
- **Durées :** textes 90 jours, empreintes d'IP 7 jours, le reste 13 mois ; purge automatique.
- **Refus :** un interrupteur sur `/confidentialite`, ou le signal Global Privacy Control (`Sec-GPC: 1`) : plus de texte conservé. « Supprimer mes données » efface tout ce qui se rattache à l'identifiant.
- **Stockage :** Postgres si `DATABASE_URL` ou `POSTGRES_URL` est défini (production) ; SQLite local (`.data/musee.db`) en développement ; sinon mémoire, par instance.
- **Admin :** `/admin` (404 sans `ADMIN_TOKEN`) : comptes, répartitions, derniers textes, export CSV/JSON.
- Les textes sont envoyés à Groq (États-Unis) pour l'analyse.

Détail technique : `src/server/telemetry/README.md`.

## Brandak

La marque **Musée 2046** a été créée dans Brandak, aux couleurs du site : bleu nuit `#0B1433`, or `#FFA51F` et glace `#9ED8EE`. Une vingtaine de designs redessinés à ces couleurs sont utilisés chacun à un endroit précis (`public/brandak/`) : écran de lancement, favicons et images Open Graph, illustrations d'aide, états vides et hors ligne, pages 404 et 500, QR code, et la médaille détournée en sceau du pass visiteur. Le choix de chacun : [`docs/brandak/note.md`](docs/brandak/note.md).

## Toyota (TPS)

Le dépôt suit la chaîne CI Toyota : branches courtes `feat/…`, Conventional Commits, rebase, tests Vitest avec couverture LCOV, Quality Gate SonarCloud sans aucune exclusion de fichiers. Le workflow `.github/workflows/appeler-tps-challenge.yml` reste tel que généré.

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

À mettre dans `.env.local`, qui n'est jamais commité. Rien n'est obligatoire : sans clé Groq, le site marche avec les replis sans IA ; sans base, il garde les données en SQLite ou en mémoire.

| Variable | Rôle |
|---|---|
| `GROQ_API_KEY` | Clé Groq, côté serveur uniquement (Gardien, Détecteur) |
| `GROQ_MODEL` | Facultatif : modèle en premier de la chaîne de repli (`GROQ_MODELS`, liste séparée par des virgules) ; par défaut `openai/gpt-oss-120b` puis `openai/gpt-oss-20b` |
| `DATABASE_URL` ou `POSTGRES_URL` | Base Postgres (production). `MUSEE_DB=memory\|sqlite\|postgres` force un choix |
| `SESSION_SECRET` | Clé des jetons du Gardien, des HMAC d'IP et de la session admin. À défaut, dérivée de `GROQ_API_KEY` ; à définir en production |
| `ADMIN_TOKEN` | Active `/admin`, l'export et la purge (404 sans lui) |
| `LLM_DAILY_REQUESTS`, `LLM_DAILY_TOKENS` | Budget quotidien de l'IA pour tout le site (défauts 1 800 appels, 360 000 jetons) ; au-delà, replis sans IA |
| `CSP_ENFORCE` | `1` pour que la politique de sécurité de contenu soit appliquée ; sinon elle est en mode rapport (`Report-Only`) |
| `TRUST_PROXY_HEADERS` | `1` quand un proxy de confiance fixe `x-forwarded-for` hors Vercel ; sinon tous les clients partagent une même clé de limite |
| `MUSEE_TURBOPACK_ROOT` | Chemin absolu, seulement pour un worktree git dont `node_modules` est une jonction vers un autre dossier |
| `VERCEL_PROJECT_PRODUCTION_URL` | Fournie par Vercel : adresse publique du serveur MCP |

Les évaluations réelles utilisent aussi `LIVE`, `EVAL_OUT`, `RULES_ONLY`, `HOLDOUT`, `SET` et `PACE_MS` (voir [`docs/truth-lens.md`](docs/truth-lens.md)).

## Architecture

**Pile :** Next.js 16 (App Router), React 19 ; React Three Fiber, drei et Three.js ; zod ; mcp-handler ; Groq côté serveur uniquement ; Postgres (`postgres`) ; Vitest, Testing Library et jsdom.

```
src/
├── app/            Pages et routes : accueil, visite/, gardien/, detecteur/, mcp/, confidentialite/,
│                   admin/, llms.txt, .well-known/mcp.json, sitemap, robots, api/
├── content/        Collection, cartels riches (cartels.ts), exemples du Détecteur, textes Brandak
├── models/         Les 16 illustrations 3D procédurales + index.js
├── museum/         Composants R3F : scène, colonnes ioniques, sol, ciel, étiquettes (labels/), projecteur final
├── lib/            Logique pure testée : scene/, scroll/, layout/, travel/, exhibit/, landing/, achievements/,
│                   easter/, events/ (bus), seo/, telemetry/ (côté navigateur), llm/, fr.ts (typographie)
├── modules/
│   ├── guard/      Gardien : signaux, score, verdict, jetons, filtres, intégrité
│   └── truth-lens/ Détecteur : règles, juge IA, combinaison, évaluation
├── server/
│   ├── security/   IP de confiance, origine, nettoyage Unicode, signature, limites, budget LLM, canari, en-têtes
│   ├── db/         Dépôt unique : Postgres, SQLite, mémoire ; migrations
│   └── telemetry/  Écriture après réponse, vie privée, admin
├── mcp/            Outils, prompts, ressources, instructions, clients
├── ui/             HUD, cartel, plan, flow/ (dialogues, repères), travel/, achievements/, ending/, easter/,
│                   guard/, detector/, chrome/ (en-tête, pied de page), visite/
└── styles/         Tokens de design et CSS découpé par zone
```

**Principes :** la logique pure vit dans `src/lib`, `src/modules` et `src/server`, avec ses tests, et les composants WebGL restent minces ; les constantes de la scène sont dans `src/lib/scene/config.ts` ; toutes les couleurs viennent de `src/styles/tokens.css` ; l'interface est en français (Grenze Gotisch pour les titres en attendant Highcrest, Inter pour le reste) ; une seule boîte de dialogue à la fois (`src/ui/flow/dialogs.ts`) ; les longs sauts passent par `startTravel`.

## API

Toutes les routes valident leur entrée avec zod, refusent les requêtes d'une autre origine, et sont limitées en débit par client (réponse `429` avec un message en personnage).

| Route | Rôle |
|---|---|
| `POST /api/guard` | Démarre (`{start:true}`) ou fait avancer une partie du Gardien avec un jeton signé |
| `POST /api/truth/analyze` | `{ text, example? }` (1 à 4 000 caractères) : score, bande, critères, affirmations, `llmUsed` |
| `GET/POST /api/mcp` | Protocole MCP (Streamable HTTP) |
| `GET /api/oeuvres`, `/api/oeuvres/[id]` | Catalogue et cartels en JSON |
| `POST /api/events`, `/api/events/forget` | Événements de visite (rien si refus) ; effacement des données |
| `/api/admin/*` | Session, export, purge (jeton requis) |

## Qualité et CI

- **Hook `pre-push`** (Husky) : lint, typecheck, tests.
- **CI des pull requests** (`ci.yml`) : lint, typecheck, tests avec couverture, `npm audit --audit-level=high`.
- **Workflow Toyota** sur `main` : Quality Gate SonarCloud ; `main` est protégée, un Quality Gate rouge bloque le merge.
- **Tests :** plus de 1 000 tests Vitest dans environ 135 fichiers ; objectif d'au moins 80 % de couverture sur le nouveau code. Les tests qui appellent vraiment Groq ne tournent qu'avec `LIVE=1`.
- **Git :** branches courtes `feat/…` ou `fix/…`, Conventional Commits, rebase plutôt que merge, jamais de force-push sur `main`.

## Accessibilité

- Vrais boutons, liens et libellés ; `aria-label` sur les boutons à icône seule.
- Les dialogues gardent le focus et se ferment avec Échap.
- Contraste du texte d'au moins 4,5:1 ; verdicts et bandes toujours avec icône et mot.
- `prefers-reduced-motion` : fondu au lieu de la bascule, colonnes déjà debout, pas de flottement, de rotation au survol ni de vol vers la vitrine, voyage remplacé par un fondu de 200 ms, extinction finale instantanée.
- Le voyage reste sous le seuil de flash de WCAG 2.3.1 (lumière à 85 % au plus, montée de 600 ms au moins).
- Sans WebGL, la **Visite accessible** (`/visite`, `/visite/[id]`, prérendues) couvre toute la collection.
- Pas de barre de défilement visible, défilement natif.

## Documentation

- [`docs/v2.md`](docs/v2.md) : ce que la v2 change, et ce qu'il reste à faire avant d'ouvrir au public.
- [`docs/mcp.md`](docs/mcp.md) : le serveur MCP.
- [`docs/truth-lens.md`](docs/truth-lens.md) : méthode et précision du Détecteur.
- [`docs/brandak/note.md`](docs/brandak/note.md) : designs Brandak retenus.
- [`docs/superpowers/specs/2026-12-08-musee-2046-v2-design.md`](docs/superpowers/specs/2026-12-08-musee-2046-v2-design.md) : conception de la v2 ; [`2026-12-03-musee-2046-design.md`](docs/superpowers/specs/2026-12-03-musee-2046-design.md) : la version de la nuit.
- [`docs/design/HANDOFF.md`](docs/design/HANDOFF.md) : direction visuelle et constantes de la scène 3D.
- [`src/server/telemetry/README.md`](src/server/telemetry/README.md) : données conservées et vie privée.

## Équipe

Akrem Medimagh et Mohamed Maaloul
