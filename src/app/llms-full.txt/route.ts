import { llmsFullTxt } from '@/lib/seo/llms';
import { SITE_URL } from '@/lib/site';

/** `/llms-full.txt`: everything in one file, every cartel included. */
export function GET() {
  return new Response(llmsFullTxt(SITE_URL), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600, s-maxage=3600' },
  });
}
