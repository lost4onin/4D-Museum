import { chatJSON } from '@/lib/llm';
import { createRateLimiter } from '@/lib/rateLimit';
import { GuardRequestSchema } from '@/modules/guard/schema';
import { runGuardTurn } from '@/modules/guard/turn';

/** One guard turn (Deliwrapp, "To IA or not to BE"). Stateless: the client sends the whole conversation. */

const limiter = createRateLimiter({ limit: 40, windowMs: 60_000 });

function clientKey(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'local';
}

export async function POST(request: Request) {
  if (!limiter.hit(clientKey(request))) {
    return Response.json({ error: 'Trop de questions d’un coup. Le Gardien reprend son souffle.' }, { status: 429 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Requête illisible.' }, { status: 400 });
  }
  const parsed = GuardRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: 'Requête invalide.' }, { status: 400 });
  }
  const chat = process.env.GROQ_API_KEY ? chatJSON : null;
  return Response.json(await runGuardTurn(parsed.data, chat));
}
