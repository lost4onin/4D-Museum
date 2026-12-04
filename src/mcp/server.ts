import type { McpServer } from '@modelcontextprotocol/server';
import { getExhibit, getExhibitInput, listExhibits, listExhibitsInput } from './exhibits';
import { analyzeTextInput, analyzeTextTool } from './truth';

/** Registers the museum's tools. The descriptions are bilingual: they are what an AI reads to choose a tool. */
export function registerMuseumTools(server: McpServer) {
  server.registerTool(
    'list_exhibits',
    {
      title: 'Lister les œuvres / List exhibits',
      description:
        'Liste les œuvres du Musée 2046 (réussites de l’humanité de 2006 à 2046) dans l’ordre du temps, avec un filtre optionnel par années. ' +
        'Lists the Musée 2046 exhibits (humanity’s achievements, 2006–2046) in timeline order, optionally within a year range. ' +
        'Exhibits after 2026 are imagined “souvenirs du futur”, not facts.',
      inputSchema: listExhibitsInput,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (args) => listExhibits(args),
  );

  server.registerTool(
    'get_exhibit',
    {
      title: 'Lire un cartel / Read an exhibit label',
      description:
        'Renvoie le cartel complet d’une œuvre : année, lieu, personnes, histoire, pourquoi elle compte pour 2046, sources. ' +
        'Returns one exhibit’s full label: year, place, people, story, why it matters for 2046, sources. Use an id from list_exhibits.',
      inputSchema: getExhibitInput,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (args) => getExhibit(args),
  );

  server.registerTool(
    'analyze_text',
    {
      title: 'Détecteur de vérité / Truth detector',
      description:
        'Évalue la fiabilité d’un texte de 0 à 100 sur six critères pondérés (sources, ton, affirmations absolues, chiffres, dates, cohérence), avec les passages cités, les incertitudes et des conseils de vérification. ' +
        'Scores a text’s reliability 0–100 on six weighted criteria, with quoted evidence, uncertainties and tips to check it yourself. It rates how checkable the text is, not whether it is true.',
      inputSchema: analyzeTextInput,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async (args) => analyzeTextTool(args),
  );
}
