import type { ChatJSON } from '@/lib/llm';
import { canaryFor, canaryLine, leaks } from '@/server/security';
import { filterClosings, filterClues, filterReply, INJECTION_MOCKS, LEAK_REFUSAL, type FilterContext } from './filters';
import { buildTurnPrompt, MCP_ADDENDUM, PROMPT_CANARY_NAME, SYSTEM_PROMPT } from './prompt';
import { MAX_ANSWERS, MIN_ANSWERS, nextTactic, type Rand, type Tactic } from './questions';
import { JudgeSchema, type Judge } from './schema';
import { boundLlm, combineScores, isDecisive, normaliseSuspicion, signalScore, smoothSuspicion } from './score';
import { analyzeAnswer, measurementForged, type ForgeryReason } from './signals';
import { buildVerdict, signalClues } from './verdict';
import type { GuardChannel, GuardMode, Hit, TacticId, Turn, Verdict } from './types';

/** Said once, in character, when the guard carries on without the LLM. */
export const FALLBACK_NOTICE =
  'Mon assistant d’analyse fait la sieste (oui, même moi j’en ai un). Je continue à l’ancienne : au flair et au chronomètre.';

/** Replies cap: the guard talks short. */
const MAX_REPLY = 520;

/** Low temperature: the same call scores, so it must be stable (A3 AI-2). */
export const JUDGE_TEMPERATURE = 0.3;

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

/** The system prompt with its canary line. */
export function judgeSystemPrompt(channel?: GuardChannel): string {
  const base = channel === 'mcp' ? `${SYSTEM_PROMPT}\n\n${MCP_ADDENDUM}` : SYSTEM_PROMPT;
  return `${base}\n${canaryLine(canaryFor(PROMPT_CANARY_NAME))}`;
}

async function askJudge(chat: ChatJSON | null, prompt: string, wantClosings: boolean, channel?: GuardChannel): Promise<Judge | null> {
  if (!chat) return null;
  try {
    return await chat({
      system: judgeSystemPrompt(channel),
      messages: [{ role: 'user', content: prompt }],
      schema: JudgeSchema,
      temperature: JUDGE_TEMPERATURE,
      maxTokens: wantClosings ? 900 : 600,
    });
  } catch {
    // LLMUnavailable or anything unexpected: the guard carries on without the judge.
    return null;
  }
}

/** Everything the server knows about a game after verifying its token: nothing here comes from the client unchecked. */
export interface GameState {
  /** Alternating guard / visitor turns, starting with the guard, ending with the visitor's new answer. */
  history: readonly Turn[];
  /** The tactic of each guard turn, in order. */
  tactics: readonly TacticId[];
  /** The judge's raw suspicion for each earlier answer (null when it did not answer). */
  readings: readonly (number | null)[];
  /** Per answer: the reasons its measurements were not believed (empty when fine). */
  forged: readonly (readonly ForgeryReason[])[];
  /** The fallback notice was already said in this game. */
  fallbackAnnounced: boolean;
  /** `mcp` when an AI client plays: no browser measurements exist. */
  channel?: GuardChannel;
}

export interface TurnResult {
  reply: string;
  answers: number;
  done: boolean;
  mode: GuardMode;
  /** The next question's tactic, when the game goes on. */
  next?: Tactic;
  verdict?: Verdict;
  /** This answer's judge reading (null without the judge), to carry in the next token. */
  reading: number | null;
  fallbackAnnounced: boolean;
  /** For telemetry: the scores and hit ids of this answer. */
  scores: { signal: number; llm: number | null; total: number };
  hits: Hit[];
}

const pickFrom = (pool: readonly string[], rand: Rand) => pool[Math.floor(rand() * pool.length) % pool.length];

interface ReplyInput {
  judge: Judge | null;
  lastInjected: boolean;
  question: string;
  ctx: FilterContext;
  lastAnswer: string;
  /** Say the fallback notice (first turn without the judge). */
  notice: boolean;
  rand: Rand;
  /** A canned reaction to the last answer. */
  react: () => string;
}

/** The guard's line between two questions: mocking injected orders, the judge's own words if clean, or a canned line. */
function chooseReply({ judge, lastInjected, question, ctx, lastAnswer, notice, rand, react }: ReplyInput): string {
  if (lastInjected) return `${pickFrom(INJECTION_MOCKS, rand)} ${question}`;
  if (!judge) {
    const intro = notice ? FALLBACK_NOTICE + ' ' : '';
    return `${intro}${react()} ${question}`;
  }
  const own = filterReply(dropEcho(judge.reply, lastAnswer), ctx);
  if (own) return own;
  return `${ctx.leaks(judge.reply) ? LEAK_REFUSAL : react()} ${question}`;
}

/**
 * One guard turn on a verified game. The score: signals (45 %) and the judge (55 %), the judge smoothed across turns
 * and kept within reach of the signals; an answer that gives orders can never lower the suspicion.
 */
export async function playTurn(state: GameState, chat: ChatJSON | null, rand: Rand = Math.random): Promise<TurnResult> {
  const visitors = state.history.filter((t) => t.role === 'visitor');
  const answers = visitors.length;
  const forgedAt = state.forged.flatMap((r, i) => (measurementForged(r) ? [i + 1] : []));
  const hitsPerAnswer = visitors.map((v, i) => analyzeAnswer(v.text, v.signals, state.tactics[i], state.forged[i] ?? [], state.channel !== 'mcp'));
  const injected = hitsPerAnswer.map((hits) => hits.some((h) => h.id === 'injection'));
  const next = nextTactic(answers, state.tactics.map((tactic) => ({ role: 'guard', text: '', tactic })), rand);
  const wantClosings = answers >= MIN_ANSWERS;

  const prompt = buildTurnPrompt({ history: state.history, hitsPerAnswer, next, wantClosings, forged: forgedAt, channel: state.channel });
  const judge = await askJudge(chat, prompt, wantClosings, state.channel);
  const mode: GuardMode = judge ? 'llm' : 'fallback';
  const reading = judge ? normaliseSuspicion(judge.suspicion) : null;
  const readings = [...state.readings.slice(0, answers - 1), reading];

  const sig = signalScore(hitsPerAnswer);
  const llm = boundLlm(sig, smoothSuspicion(readings, injected));
  const score = combineScores(sig, llm);
  const judgeTurns = readings.filter((r) => r !== null).length;

  const ctx: FilterContext = {
    answers: visitors.map((v) => v.text),
    leaks: (text) => leaks(text, SYSTEM_PROMPT, canaryFor(PROMPT_CANARY_NAME)),
  };
  const anyInjection = injected.some(Boolean);
  const lastInjected = injected.at(-1) ?? false;

  // Early end (5–7 answers) only on clear evidence; the judge's "done" alone needs at least 6 answers.
  const early = isDecisive(score) || (answers > MIN_ANSWERS && Boolean(judge?.done));
  const done = answers >= MAX_ANSWERS || (answers >= MIN_ANSWERS && early) || !next;
  const base = { answers, mode, reading, scores: { signal: sig, llm, total: score }, hits: hitsPerAnswer.at(-1) ?? [] };

  if (done) {
    // Once a visitor tried to give orders, nothing the judge wrote about the game is shown: canned closings only.
    const verdict = buildVerdict({
      score,
      signalScore: sig,
      llmScore: llm,
      answers,
      pastedAnswers: visitors.filter((t) => t.signals?.pasted).length,
      signalClues: signalClues(hitsPerAnswer),
      judgeClues: judge && !anyInjection ? filterClues(judge.clues, ctx) : [],
      closings: judge && !anyInjection ? filterClosings(judge.closings, ctx) : undefined,
      mode,
      judgeTurns,
      forged: forgedAt.length > 0,
    });
    return { ...base, reply: trimReply(verdict.closing), done: true, verdict, fallbackAnnounced: state.fallbackAnnounced || !judge };
  }

  const said = state.history.filter((t) => t.role === 'guard').map((t) => t.text);
  const reply = chooseReply({
    judge,
    lastInjected,
    question: next?.question ?? '',
    ctx,
    lastAnswer: visitors.at(-1)?.text ?? '',
    notice: !state.fallbackAnnounced,
    rand,
    react: () => fallbackReaction(hitsPerAnswer.at(-1) ?? [], answers, rand, said),
  });
  const fallbackAnnounced = state.fallbackAnnounced || !judge;
  return { ...base, reply: trimReply(reply), done: false, next, fallbackAnnounced };
}
