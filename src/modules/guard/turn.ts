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

/** A canned reaction to the last answer, chosen from its strongest signal (no LLM needed). */
export function fallbackReaction(hits: readonly Hit[], answers: number): string {
  const top = [...hits].sort((a, b) => b.weight - a.weight)[0];
  switch (top?.id) {
    case 'pasted':
      return 'Collé, sans une seule frappe. Vous voulez vraiment que je note ça ?';
    case 'no-keys':
      return 'Pas une seule frappe. Soit vous tapez avec la pensée, soit vous n’avez pas de doigts.';
    case 'too-fast':
      return 'Vous tapez plus vite que mon ombre. Suspect.';
    case 'ai-phrase':
      return 'Cette tournure sent la notice de grille-pain connecté.';
    case 'markdown':
      return 'Une liste à puces dans un interrogatoire. Vous me prépariez une présentation ?';
    case 'ignored-length':
      return 'J’avais demandé court. Vous m’avez rendu une dissertation.';
    case 'near-miss':
      return 'Presque le bon nombre de mots. Une erreur très humaine… ou très bien imitée.';
    case 'slang':
      return 'De l’argot. Une machine aurait évité. Ou pas : elles apprennent vite.';
    case 'typos':
      return 'Des fautes. Je note ça dans la colonne « humain », au crayon.';
    case 'edits':
      return 'Vous avez hésité et corrigé. Les machines hésitent rarement.';
    default:
      return ['Noté.', 'Hmm. Je ne sais pas encore quoi en penser.', 'Intéressant. Continuons.', 'Je garde ça pour plus tard.'][answers % 4];
  }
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
  const next = nextTactic(answers);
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
    reply = judge.reply;
  } else {
    const notice = req.fallbackAnnounced ? '' : `${FALLBACK_NOTICE} `;
    reply = `${notice}${fallbackReaction(hitsPerAnswer.at(-1) ?? [], answers)} ${question}`;
  }
  return { reply: trimReply(reply), answers, done, mode, tactic: next?.id };
}
