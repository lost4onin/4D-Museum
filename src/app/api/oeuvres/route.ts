import { EXHIBITS } from '@/content/exhibits';
import { orderedWorks, workEntry } from '@/lib/seo/catalogue';

const HEADERS = { 'Cache-Control': 'public, max-age=3600, s-maxage=3600', 'Access-Control-Allow-Origin': '*' };

/** `GET /api/oeuvres`: the catalogue as JSON, for agents without MCP. */
export function GET() {
  return Response.json(
    {
      count: EXHIBITS.length,
      note: 'Les œuvres après 2026 sont des souvenirs du futur : imaginées, pas des faits. / Works after 2026 are imagined, not facts.',
      oeuvres: orderedWorks().map(workEntry),
    },
    { headers: HEADERS },
  );
}
