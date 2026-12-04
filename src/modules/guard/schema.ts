import { z } from 'zod';
import { MAX_ANSWERS } from './questions';
import type { TacticId } from './types';

const TACTIC_IDS = ['three-words', 'here-now', 'fast', 'absurd', 'trap', 'callback', 'sensory', 'memory', 'opinion', 'object'] as const satisfies readonly TacticId[];

export const SignalsSchema = z.object({
  ms: z.number().int().min(0).max(3_600_000),
  keystrokes: z.number().int().min(0).max(100_000),
  pasted: z.boolean(),
  edits: z.number().int().min(0).max(100_000),
  length: z.number().int().min(0).max(10_000),
});

export const TurnSchema = z.object({
  role: z.enum(['guard', 'visitor']),
  text: z.string().trim().min(1).max(1500),
  signals: SignalsSchema.optional(),
  tactic: z.enum(TACTIC_IDS).optional(),
});

/** One POST /api/guard: the whole conversation so far, ending on the visitor's answer. */
export const GuardRequestSchema = z
  .object({
    history: z.array(TurnSchema).min(2).max(MAX_ANSWERS * 2 + 2),
    /** The client already showed the "no LLM" notice. */
    fallbackAnnounced: z.boolean().optional(),
  })
  .refine((r) => r.history.at(-1)?.role === 'visitor', { message: 'the history must end with a visitor answer' })
  .refine((r) => r.history.filter((t) => t.role === 'visitor').length <= MAX_ANSWERS, {
    message: `at most ${MAX_ANSWERS} answers`,
  });

export type GuardRequest = z.infer<typeof GuardRequestSchema>;

const ClueSchema = z.object({
  side: z.enum(['human', 'machine']),
  text: z.string().trim().min(1).max(240),
});

/** What the LLM judge must answer. Lenient where it costs nothing, strict where the UI depends on it. */
export const JudgeSchema = z.object({
  reply: z.string().trim().min(1).max(800),
  suspicion: z.number().min(0).max(100),
  clues: z.array(ClueSchema).max(6).default([]),
  done: z.boolean().default(false),
  closings: z
    .object({
      human: z.string().trim().max(500).optional(),
      machine: z.string().trim().max(500).optional(),
      unknown: z.string().trim().max(500).optional(),
    })
    .optional(),
});

export type Judge = z.infer<typeof JudgeSchema>;
