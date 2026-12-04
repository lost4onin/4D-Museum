import type { ChatJSON } from '@/lib/llm';
import { buildTurnPrompt, SYSTEM_PROMPT } from './prompt';
import { answeredTactics, MAX_ANSWERS, MIN_ANSWERS, nextTactic } from './questions';
import { JudgeSchema, type GuardRequest, type Judge } from './schema';
import { combineScores, isDecisive, normaliseSuspicion, signalScore } from './score';
import { analyzeAnswer } from './signals';
import { buildVerdict, signalClues } from './verdict';
import type { GuardResponse, Hit } from './types';

/** Said once, in character, when the guard carries on without the LLM. */
export const FALLBACK_NOTICE =
  'Mon assistant d’analyse fait la sieste (oui, même moi j’en ai un). Je continue à l’ancienne : au flair et au chronomètre.';

/** Replies cap: the guard talks short. */
const MAX_REPLY = 520;

function trimReply(text: string): string {
  const t = text.trim();
  return t.length <= MAX_REPLY ? t : `${t.slice(0, MAX_REPLY - 1).trimEnd()}…`;
}

/** Canned reactions by strongest signal, several each so two games don't sound the same (no LLM needed). */
const REACTIONS: Record<string, readonly string[]> = {
  pasted: ['Collé, sans une seule frappe. Vous voulez vraiment que je note ça ?', 'Copier-coller. Audacieux, devant un douanier.', 'Zéro frappe pour tout ça ? Je fais semblant de n’avoir rien vu.'],
  'no-keys': ['Pas une seule frappe. Vous tapez avec la pensée ?', 'Le clavier n’a rien senti passer. Moi si.'],
  'too-fast': ['Vous tapez plus vite que mon ombre.', 'Déjà ? Vous aviez la réponse avant la question ?'],
  'ai-phrase': ['Cette tournure sent la notice de grille-pain connecté.', 'On dirait un mode d’emploi. Ça ne vous ressemble pas… ou si ?'],
  markdown: ['Une liste à puces, ici ? Vous me prépariez une présentation ?', 'Des puces dans un interrogatoire. Original.'],
  'ignored-length': ['J’avais demandé court. J’ai eu une dissertation.', 'C’était censé tenir en quelques mots, ça.'],
  'near-miss': ['Presque le bon compte. Très humain… ou très bien imité.', 'À un mot près. Je laisse passer, pour cette fois.'],
  slang: ['De l’argot. Une machine aurait évité. Ou pas : elles apprennent vite.', 'Ça, c’est du vécu. Ou du très bien appris.'],
  typos: ['Des fautes. Je range ça du côté humain, au crayon.', 'Une coquille. C’est presque rassurant.'],
  edits: ['Vous avez hésité, puis corrigé. Les machines hésitent rarement.', 'Ça a gommé, là. Je l’ai vu.'],
};

const NEUTRAL = [
  'Hmm. Je ne sais pas encore quoi en penser.',
  'D’accord.',
  'Bon.',
  'Je garde ça pour plus tard.',
  'Pas mal. Voyons la suite.',
  'Mouais.',
  'Ça se tient.',
  'On continue.',
];

/**
 * A canned reaction to the last answer, chosen from its strongest signal (no LLM needed). Lines already said in this
 * game (`said`) are skipped, so the guard never repeats itself.
 */
export function fallbackReaction(hits: readonly Hit[], answers: number, rand: () => number = Math.random, said: readonly string[] = []): string {
  const top = [...hits].sort((a, b) => b.weight - a.weight)[0];
  const fresh = (pool: readonly string[]) => pool.filter((line) => !said.some((s) => s.includes(line)));
  let pool = fresh((top && REACTIONS[top.id]) || NEUTRAL);
  if (pool.length === 0) pool = fresh(NEUTRAL);
  if (pool.length === 0) pool = NEUTRAL;
  return pool[Math.floor(rand() * pool.length) % pool.length] ?? NEUTRAL[answers % NEUTRAL.length];
}

const STOPWORDS = new Set(['les', 'des', 'une', 'est', 'pas', 'que', 'qui', 'mon', 'mes', 'vos', 'votre', 'pour', 'avec', 'dans', 'sur', 'mais', 'oui', 'non', 'bon', 'bien', 'tout', 'plus', 'très', 'vous', 'moi', 'suis', 'ça', 'cette', 'elle', 'ils']);

const words = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));

/**
 * Safety net for the judge: when its first sentence parrots the visitor's answer (shares its words), that sentence goes
 * and the guard speaks with its own words. Kept when nothing else would remain.
 */
export function dropEcho(reply: string, answer: string): string {
  const said = new Set(words(answer));
  if (said.size === 0) return reply;
  const match = /^[^.!?…]*[.!?…]+\s+/.exec(reply);
  if (!match) return reply;
  const echoes = words(match[0]).some((w) => said.has(w)) || match[0].includes('«');
  const rest = reply.slice(match[0].length).trim();
  return echoes && rest.length > 0 ? rest : reply;
}

function countPasted(req: GuardRequest): number {
  return req.history.filter((t) => t.role === 'visitor' && t.signals?.pasted).length;
}

async function askJudge(chat: ChatJSON | null, prompt: string, wantClosings: boolean): Promise<Judge | null> {
  if (!chat) return null;
  try {
    return await chat({
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: prompt }],
      schema: JudgeSchema,
      maxTokens: wantClosings ? 900 : 600,
    });
  } catch {
    // LLMUnavailable or anything unexpected: the guard carries on without the judge.
    return null;
  }
}

/**
 * One guard turn. Stateless: the client sends the whole conversation each time.
 * `chat` is null when no LLM is configured; the guard then uses canned questions and the signals alone.
 */
export async function runGuardTurn(req: GuardRequest, chat: ChatJSON | null): Promise<GuardResponse> {
  const visitors = req.history.filter((t) => t.role === 'visitor');
  const tactics = answeredTactics(req.history);
  const hitsPerAnswer = visitors.map((v, i) => analyzeAnswer(v.text, v.signals, tactics[i]));
  const answers = visitors.length;
  const next = nextTactic(answers, req.history);
  const wantClosings = answers >= MIN_ANSWERS;

  const judge = await askJudge(chat, buildTurnPrompt({ history: req.history, hitsPerAnswer, next, wantClosings }), wantClosings);
  const mode = judge ? 'llm' : 'fallback';
  const sig = signalScore(hitsPerAnswer);
  const llm = judge ? normaliseSuspicion(judge.suspicion) : null;
  const score = combineScores(sig, llm);

  // Early end (5–7 answers) only on clear evidence; the judge's "done" alone needs at least 6 answers.
  const early = isDecisive(score) || (answers > MIN_ANSWERS && Boolean(judge?.done));
  const done = answers >= MAX_ANSWERS || (answers >= MIN_ANSWERS && early);

  if (done) {
    const verdict = buildVerdict({
      score,
      signalScore: sig,
      llmScore: llm,
      answers,
      pastedAnswers: countPasted(req),
      signalClues: signalClues(hitsPerAnswer),
      judgeClues: judge?.clues ?? [],
      closings: judge?.closings,
      mode,
    });
    return { reply: trimReply(verdict.closing), answers, done, mode, verdict };
  }

  // `next` always exists here: done is forced at MAX_ANSWERS.
  const question = next?.question ?? '';
  let reply: string;
  if (judge) {
    reply = dropEcho(judge.reply, visitors.at(-1)?.text ?? '');
  } else {
    const notice = req.fallbackAnnounced ? '' : `${FALLBACK_NOTICE} `;
    const said = req.history.filter((t) => t.role === 'guard').map((t) => t.text);
    reply = `${notice}${fallbackReaction(hitsPerAnswer.at(-1) ?? [], answers, Math.random, said)} ${question}`;
  }
  return { reply: trimReply(reply), answers, done, mode, tactic: next?.id };
}
