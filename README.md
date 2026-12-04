# Musée 2046 · Nuit de l'Info 2026

Le musée des réussites de l'Humanité, de 2006 à 2046 : une page d'accueil qui bascule et devient le sol d'une esplanade de quartz, où l'on avance dans le temps entre des œuvres posées sur des colonnes.

**Site en ligne :** _à venir (Vercel)_

## Lancer le projet

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # tests Vitest
npm run coverage   # couverture LCOV dans coverage/lcov.info
npm run lint
npm run typecheck
```

## Défis

### To IA or not to BE (Deliwrapp)
Le Gardien, à l'entrée du musée, mène un interrogatoire de 5 à 8 réponses pour décider si le visiteur est humain ou IA, puis rend un verdict argumenté (*Humain certifié*, *Machine suspectée* ou *Indéterminé*) qui devient le pass visiteur. On peut le quitter à tout moment ; il est aussi jouable sans 3D sur `/gardien`.

- **Détection hybride et explicable :** mesures du navigateur (temps, frappes, collage, corrections), signaux de texte calculés en TypeScript (`src/modules/guard/signals.ts`), questions-pièges, et un juge LLM (Groq). Le score final est une formule documentée et testée (`score.ts`) : 45 % signaux, 55 % juge.
- **Sans LLM :** si Groq est absent ou limité, le Gardien le dit en personnage, pose les questions préparées et conclut sur les seuls signaux.
- **Configuration** (`.env.local`, jamais commité) :

  ```bash
  GROQ_API_KEY=gsk_...
  GROQ_MODEL=openai/gpt-oss-120b   # facultatif, valeur par défaut
  ```

- **Évaluation en conditions réelles** (4 parties contre Groq, ~8 min) : `LIVE=1 npx vitest run src/modules/guard/guard.eval.test.ts --silent=false`

### Info ou intox ? (A2TS)
_À venir : le Détecteur de vérité, dernière œuvre du musée._

### IA qu'à demander (Cyberg)
_À venir : serveur MCP et instructions de connexion._

### Brandak
_À venir : designs intégrés et note de choix._

### Développez façon TPS (Toyota)
Dépôt suivi par la chaîne CI Toyota : branches courtes, Conventional Commits, merge par rebase, tests Vitest avec couverture LCOV, Quality Gate SonarCloud.

## Documentation

- `docs/superpowers/specs/2026-12-03-musee-2046-design.md` : conception (comportement, architecture, tests, git).
- `docs/design/HANDOFF.md` : direction visuelle et constantes de la scène 3D.

## Équipe

_Akrem Medimagh et Mohamed Maaloul_
