import { EXHIBITS } from '@/content/exhibits';
import { workDetail } from '@/lib/seo/catalogue';

const HEADERS = { 'Cache-Control': 'public, max-age=3600, s-maxage=3600', 'Access-Control-Allow-Origin': '*' };

export function generateStaticParams() {
  return EXHIBITS.map((e) => ({ id: e.id }));
}

/** `GET /api/oeuvres/{id}`: one work's full cartel as JSON. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const exhibit = EXHIBITS.find((e) => e.id === id);
  if (!exhibit) return Response.json({ error: 'Œuvre inconnue / unknown work', code: 'not-found' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return Response.json(workDetail(exhibit), { headers: HEADERS });
}
