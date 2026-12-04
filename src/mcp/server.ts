import type { McpServer } from '@modelcontextprotocol/server';
import { getExhibit, getExhibitInput, listExhibits, listExhibitsInput } from './exhibits';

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
}
