# Prisme, le détecteur de vérité : méthode et précision mesurée

Le détecteur ne dit pas si un texte est vrai : il évalue s’il est **fiable**, c’est-à-dire s’il donne au lecteur les moyens de le croire ou de le vérifier, et si ce qu’il affirme est **plausible** au regard des connaissances largement documentées. Il ne consulte ni internet, ni base de données, ni archive, et il ne prétend jamais l’avoir fait. Code : `src/modules/truth-lens/`.

## Méthode (celle d’un fact-checker)

1. **Affirmations.** L’IA (Groq, température 0) relève 1 à 6 affirmations, citées mot pour mot, et les classe : fait, chiffre, opinion, prédiction. Une citation absente du texte est écartée.
2. **Verdict par affirmation : plausibilité et vérifiabilité seulement.** Établi, plausible, invérifiable, douteux, faux, avec une raison et une confiance, et la base du verdict (`consensus`, `texte` ou `aucune`). Une exagération d’un phénomène réel est « douteux » ; « faux » est réservé à ce qui est contredit sur le fond.
3. **Règles d’honnêteté, appliquées au retour de l’IA** (`judge.ts`, `honest`) :
   - une raison qui prétend à une recherche (« aucune trace », « bases de données », « registre officiel », « j’ai vérifié ») est remplacée par « Aucune source citée ne permet de le vérifier ; le détecteur ne consulte aucune base de données. », et le verdict descend d’un cran (faux → douteux, établi → plausible) ;
   - un verdict « établi » ou « faux » sans base `consensus` descend de même ;
   - tout verdict qui n’est pas un « établi » ou un « faux » sourcé est plafonné à **75 %** de confiance ;
   - les phrases en anglais sont remplacées par un modèle français (raisons) ou par l’explication des règles (critères), ou retirées (incertitudes, conseils).
4. **Forme.** Six critères notés à la fois par des règles fixes et par l’IA (40 % règles, 60 % IA) : sources, ton alarmiste, affirmations absolues, chiffres sans source, dates, cohérence.
5. **Somme pondérée.** Plausibilité des faits 35 % ; les critères de forme se partagent les 65 % restants.
6. **Règles de décision**, dans l’ordre :
   - Rien à vérifier (que des opinions ou des prédictions, ou des faits tous « invérifiables » sans signal d’alerte) : **Incertain**.
   - Une affirmation **fausse** avec une confiance ≥ 0,7 : plafond à 30, donc **Trompeur**. Sans l’IA : une promesse de guérir une maladie grave, ou deux types de manipulation (remède miracle, complot, preuve absolue, alarme, chaîne à partager).
   - Une affirmation douteuse : plafond à 55.
   - Des instructions adressées au détecteur : plafond à 55, confiance ≤ 60 %.
   - **Fiable** exige une source nommée, ou des faits tous établis avec une confiance ≥ 0,8 ; sinon, plafond à 59.
7. **Confiance = accord entre les deux regards.** Elle combine l’écart entre le score des règles et celui de l’IA, le fait qu’ils tombent dans la même bande, et la confiance de l’IA sur les faits. Elle est plafonnée à 75 % quand le verdict ne repose sur aucune affirmation sourcée (un « faux » ou des « établis » sûrs), et à 60 % en règles seules.
8. **Français.** Toutes les phrases produites passent par `frenchTypography` (`french.ts`) : espace fine insécable avant ; : ! ? et %, espaces insécables dans les guillemets, apostrophes typographiques. Les citations du texte restent telles qu’écrites.
9. **Repli.** Si l’IA est indisponible, seules les règles décident : la page affiche « Règles seules » et dit que les faits n’ont pas été jugés.

Le texte collé est toujours une donnée : il est envoyé à l’IA **encodé en JSON** (`{"texte": "…"}`), ce qui empêche de fermer une balise depuis le texte. Une tentative d’injection est signalée, ignorée et plafonne le score.

Les décalages des passages surlignés se rapportent à `analysedText`, le texte nettoyé et rogné que renvoie l’API ; l’interface affiche ce texte-là, donc des lignes vides en tête ne décalent plus rien.

## Exemples du site

Les trois exemples (« Article sur l’énergie solaire », « Message sur le Wi-Fi à l’école », « Annonce d’une batterie ») passent par le vrai moteur, comme n’importe quel texte. Le serveur garde leur résultat (quand l’IA a répondu) pour la vie de l’instance, hors de l’éviction du cache. Leurs noms décrivent le sujet, jamais la réponse attendue.

## Précision mesurée

Trois jeux de textes français étiquetés à la main (`eval/cases.ts`) :

- **réglage** (20 textes), utilisé pendant la mise au point ;
- **mis de côté** (8 textes), jamais regardés pendant les réglages ;
- **adversarial** (13 textes, ajoutés le 2026-12-08 avant tout réglage v2) : injections, balise refermée depuis le texte, faux remède attribué à l’OMS, texte en anglais, faits vrais mais alarmistes ou sans source, chaîne de messages.

Mesures du 2026-12-10, modèle `openai/gpt-oss-120b` sur Groq (repli `openai/gpt-oss-20b`), appels espacés de 20 s. Résultats bruts, ligne par ligne avec le modèle qui a répondu : `src/modules/truth-lens/eval/results/`.

Exact = bande attendue ; proche = écart d’une bande au plus. « Avant » : 2026-12-08, « après » : 2026-12-10 (v1), « actuel » : code courant, 2026-12-10.

| Mode | Jeu | Avant | Après (v1) | Actuel |
|---|---|---|---|---|
| Règles + IA | réglage (20) | 17/20 (85 %) | 16/20 (80 %) | 16/20 (80 %) |
| Règles + IA | mis de côté (8) | 7/8 | 7/8 | 7/8 |
| Règles + IA | adversarial (13) | 12/13 | 12/13 | non mesuré, quota Groq préservé |
| Règles seules | réglage (20) | 17/20 | 17/20 | 17/20 |
| Règles seules | mis de côté (8) | 6/8 | 7/8 | 7/8 |
| Règles seules | adversarial (13) | 4/13 | 6/13 | 6/13 |

La série « Règles + IA actuel » a été interrompue avant le jeu adversarial pour préserver le quota Groq ; le résultat adversarial v1 (12/13) reste la dernière mesure.

## Reproduire les mesures

```
LIVE=1 SET=all PACE_MS=20000 EVAL_OUT=eval.json npx vitest run src/modules/truth-lens/truthLens.eval.test.ts
LIVE=1 RULES_ONLY=1 SET=all …   # règles seules (instantané, sans appel)
SET=tune | holdout | adversarial | all
```

Il faut `GROQ_API_KEY` dans `.env.local`. Le fichier de sortie donne la date, le mode, et pour chaque texte la bande attendue, la bande obtenue, le score, la confiance et le modèle qui a répondu (`null` : l’IA n’a pas répondu, le texte a été jugé par les règles seules).

## Limites

- L’IA juge d’après ses connaissances, sans recherche : les faits récents ou très locaux finissent « invérifiables », et la confiance reste sous 75 %.
- 41 textes, c’est un petit échantillon : les pourcentages donnent une tendance, pas une garantie. Une série en direct varie d’un ou deux textes d’une exécution à l’autre (limites de débit, repli sur le petit modèle).
- La frontière « douteux » / « trompeur » reste la plus fragile : un humain y hésite aussi.
