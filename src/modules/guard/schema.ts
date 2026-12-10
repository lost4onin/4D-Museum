import { z } from 'zod';
import { MAX_ANSWERS } from './questions';

export const SignalsSchema = z.object({
  ms: z.number().int().min(0).max(3_600_000),
  keystrokes: z.number().int().min(0).max(100_000),
  pasted: z.boolean(),
  edits: z.number().int().min(0).max(100_000),
  length: z.number().int().min(0).max(10_000),
});

/** A turn the server already wrote or accepted, sent back as it was received (checked against the token's digest). */
export const WireTurnSchema = z.object({
  role: z.enum(['guard', 'visitor']),
  text: z.string().min(1).max(1500),
  signals: SignalsSchema.optional(),
});

/** POST /api/guard to open a game: the server draws and signs the first question. */
export const StartRequestSchema = z.object({ start: z.literal(true) });

/** POST /api/guard with one answer: the last token, the transcript it covers, and only the new answer. */
export const AnswerRequestSchema = z.object({
  token: z.string().min(10).max(16_384),
  history: z.array(WireTurnSchema).min(1).max(MAX_ANSWERS * 2 - 1),
  answer: z.object({
    text: z.string().min(1).max(4000),
    signals: SignalsSchema.optional(),
  }),
});

export const GuardRequestSchema = z.union([StartRequestSchema, AnswerRequestSchema]);

export type AnswerRequest = z.infer<typeof AnswerRequestSchema>;
export type GuardRequest = z.infer<typeof GuardRequestSchema>;

const ClueSchema = z.object({
  side: z.enum(['human', 'machine']),
  text: z.string().trim().min(1).max(240),
});

/** What the LLM judge must answer. Lenient where it costs nothing, strict where the UI depends on it. */
export const JudgeSchema = z.object({
  suspicion: z.number().min(0).max(100),
  reply: z.string().trim().min(1).max(800),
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
