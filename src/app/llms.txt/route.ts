import { llmsTxt } from '@/lib/seo/llms';
import { SITE_URL } from '@/lib/site';

const TEXT_HEADERS = { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600, s-maxage=3600' } as const;

/** `/llms.txt`: the short index for language models, generated from the museum's content. */
export function GET() {
  return new Response(llmsTxt(SITE_URL), { headers: TEXT_HEADERS });
}
