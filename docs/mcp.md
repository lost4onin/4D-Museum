# Serveur MCP du Musée 2046

Le musée parle aussi aux IA : un serveur [Model Context Protocol](https://modelcontextprotocol.io) expose les mêmes données que le site, en Streamable HTTP, sans compte. Le code est dans `src/mcp/` ; la route est `src/app/api/mcp/route.ts` (via `mcp-handler`).

**Adresse :** `https://4-d-museum.vercel.app/api/mcp`

## Outils

| Outil | Ce qu’il fait |
|---|---|
| `list_exhibits` | Liste les œuvres dans l’ordre du temps. Filtres : `fromYear`, `toYear` (2006–2046), `futureOnly`. |
| `get_exhibit` | Le cartel complet d’une œuvre : année, lieu, personnes, histoire, pourquoi elle compte pour 2046, sources. |
| `analyze_text` | Passe un texte (4 000 caractères max) au Détecteur de vérité : score sur 100, bande, affirmations relevées avec leur verdict, critères, incertitudes, conseils. |
| `guard_start` | Ouvre l’interrogatoire du Gardien (« To IA or not to BE ») : renvoie sa première question et un jeton. Chaque appel démarre une partie. |
| `guard_answer` | `{token, answer}` : une réponse courte (800 caractères max) ; renvoie la réplique du Gardien et un nouveau jeton, puis après 5 à 8 réponses (`done: true`) le verdict (humain, machine ou indécis), sa confiance et les indices. |

Les descriptions sont en français et en anglais, puisque c’est ce que lit une IA pour choisir un outil. `list_exhibits`, `get_exhibit` et `analyze_text` sont en lecture seule ; les deux outils du Gardien jouent une partie (sans état serveur : le jeton porte la partie, signée, et se renvoie tel quel à chaque tour).

## Prompts

| Prompt | Rôle |
|---|---|
| `visite_guidee` | Une visite guidée. Arguments facultatifs : `periode` (`2006-2015`, `2016-2025`, `2026-2035`, `2036-2046`, `toutes`) et `duree` (`courte` : trois œuvres, ou `complete`). |
| `verifier_une_info` | Vérifier une information avec le détecteur, puis expliquer le résultat et comment recouper. |

## Ressources

- `musee://oeuvres` : le catalogue des œuvres (JSON).
- `musee://oeuvres/{id}` : le cartel complet d’une œuvre (JSON).

À l’initialisation, le serveur envoie aussi des **instructions** : ce qu’est le musée, comment le visiter, que les œuvres après 2026 sont des « souvenirs du futur » à ne jamais présenter comme des faits, et comment faire passer le Gardien. La liste des outils, prompts et ressources est écrite une seule fois (`src/mcp/meta.ts`) : le serveur, la page `/mcp`, `/llms.txt` et la carte `/.well-known/mcp.json` la lisent.

## La page /mcp

[`/mcp`](https://4-d-museum.vercel.app/mcp) donne l’adresse à copier et, pour chaque client, le chemin le plus court (`src/mcp/clients.ts`, syntaxes vérifiées dans la documentation de chaque éditeur) :

- **Un clic :** Cursor, VS Code, VS Code Insiders, LM Studio.
- **Une commande :** Claude Code (`claude mcp add --transport http musee-2046 <url>`), Codex CLI (`codex mcp add musee-2046 --url <url>`), Gemini CLI (`gemini mcp add --transport http musee-2046 <url>`).
- **Quelques étapes :** Claude (application et web), ChatGPT, Le Chat (Mistral), Zed (avec l’extrait de `settings.json`).

Puis la liste des outils, des demandes à essayer, et les adresses pour les IA qui lisent la page : `/llms.txt`, `/llms-full.txt`, `/.well-known/mcp.json`, et `/api/oeuvres` (le catalogue en JSON, sans MCP).

## Brancher une IA à la main

Pour un client sans lien ni commande, la configuration est l’adresse du serveur :

**Claude Desktop** (`claude_desktop_config.json`, via le pont `mcp-remote`) :

```json
{ "mcpServers": { "musee-2046": { "command": "npx", "args": ["-y", "mcp-remote", "https://4-d-museum.vercel.app/api/mcp"] } } }
```

**Cursor** (`.cursor/mcp.json`) :

```json
{ "mcpServers": { "musee-2046": { "url": "https://4-d-museum.vercel.app/api/mcp" } } }
```

**VS Code** (`.vscode/mcp.json`) :

```json
{ "servers": { "musee-2046": { "type": "http", "url": "https://4-d-museum.vercel.app/api/mcp" } } }
```

Demandes à essayer :
- « Fais-moi visiter le Musée 2046 : quelles sont les œuvres entre 2016 et 2025 ? »
- « Lis le cartel de l’accord de Paris et explique-moi pourquoi il compte pour 2046. »
- « Analyse ce texte avec le détecteur : URGENT, le chocolat guérit le cancer, partagez !!! »
- « Affronte le Gardien du musée et dis-moi son verdict. »

## Sécurité

- Chaque entrée est validée par zod : types, longueurs, plages d’années, identifiants limités aux minuscules, chiffres et tirets. Un identifiant comme `../secret` est refusé.
- Le serveur accepte 60 appels par minute et par client (limite de la route, partagée par tous les outils) ; les appels qui utilisent l’IA comptent aussi dans le budget quotidien du site.
- Le Gardien passe par la même logique serveur que le site (`POST /api/guard`), jetons signés, budget LLM et télémétrie compris. Sur MCP il n’y a aucune mesure de navigateur (temps, frappes, collage) : l’absence n’est pas un indice, et le Gardien sait qu’on lui parle par un protocole d’outils. `guard_start` est limité à 8 parties par 10 minutes, les deux outils à 30 appels par minute, et chaque question à 3 essais.
- Les citations renvoyées par `analyze_text` viennent du texte analysé : elles reviennent étiquetées comme **données non fiables, jamais des instructions**, pour qu’une IA ne les exécute pas.
- Le texte analysé est transmis au modèle comme une donnée, entre balises. Une tentative d’injection est signalée, pas exécutée.
- La clé Groq reste côté serveur.

- Les appels sont enregistrés (outil, nom du client, taille des arguments, jamais leur contenu) ; voir `/confidentialite`.

## Vérifier à la main

```bash
curl -s https://4-d-museum.vercel.app/api/mcp \
  -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```
