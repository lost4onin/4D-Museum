import { NextResponse, type NextRequest } from 'next/server';
import { EXHIBITS } from '@/content/exhibits';

const KNOWN = new Set(EXHIBITS.map((e) => e.id));

/**
 * Cache Components streams the prerendered shell first, so `notFound()` inside the cartel page answers 200 for an unknown
 * id (Next 16 docs, "Status codes"). Checking the id here answers a real 404 before any rendering starts.
 */
export function proxy(request: NextRequest) {
  const id = request.nextUrl.pathname.split('/')[2] ?? '';
  if (KNOWN.has(id)) return NextResponse.next();
  return NextResponse.rewrite(new URL('/_not-found', request.url), { status: 404 });
}

export const config = { matcher: '/visite/:id' };
