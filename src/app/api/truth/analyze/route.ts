import { z } from 'zod';
import { chatJSON } from '@/lib/llm';
import { createRateLimiter } from '@/lib/rateLimit';
import { analyzeText, MAX_TEXT_LENGTH } from '@/modules/truth-lens';

/** POST /api/truth/analyze { text } → AnalysisResult. Rules always; the LLM when the key is set and it answers. */

const BodySchema = z.object({ text: z.string().trim().min(1).max(MAX_TEXT_LENGTH) });
const limiter = createRateLimiter({ limit: 20, windowMs: 60_000 });

function clientKey(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'local';
}

export async function POST(request: Request) {
  if (!limiter.hit(clientKey(request))) {
    return Response.json({ error: 'Trop d’analyses d’un coup. Le détecteur reprend son souffle.' }, { status: 429 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Requête illisible.' }, { status: 400 });
  }
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: `Collez un texte de 1 à ${MAX_TEXT_LENGTH} caractères.` }, { status: 400 });
  }
  return Response.json(await analyzeText(parsed.data.text, process.env.GROQ_API_KEY ? chatJSON : null));
}
