// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { dropForcedNulls, strictify, toStrictJSONSchema } from './strictSchema';

const Clue = z.object({ side: z.enum(['human', 'machine']), text: z.string().trim().min(1).max(240) });
const Judge = z.object({
  reply: z.string().min(1).max(800),
  suspicion: z.number().min(0).max(100),
  clues: z.array(Clue).max(6).default([]),
  closings: z.object({ human: z.string().max(500).optional() }).optional(),
  tag: z.string().nullable(),
  mood: z.enum(['calm', 'cross']).optional(),
});

describe('toStrictJSONSchema', () => {
  it('requires every property, forbids extra ones and makes optional ones nullable', () => {
    const s = toStrictJSONSchema(Judge)!;
    expect(s.strict).toMatchObject({ type: 'object', additionalProperties: false, required: ['reply', 'suspicion', 'clues', 'closings', 'tag', 'mood'] });
    const props = s.strict.properties as Record<string, Record<string, unknown>>;
    expect(props.reply).toEqual({ type: 'string' });
    expect(props.suspicion).toEqual({ type: 'number' });
    expect(props.clues.type).toEqual(['array', 'null']);
    expect(props.clues.items).toMatchObject({ additionalProperties: false, required: ['side', 'text'] });
    expect(props.closings.type).toEqual(['object', 'null']);
    expect(props.mood).toEqual({ anyOf: [{ type: 'string', enum: ['calm', 'cross'] }, { type: 'null' }] });
    expect(JSON.stringify(s.strict)).not.toMatch(/maxLength|minimum|maxItems|default|\$schema/);
  });

  it('gives up on schemas JSON Schema cannot express, or that are not objects', () => {
    expect(toStrictJSONSchema(z.string())).toBeNull();
    expect(toStrictJSONSchema(z.object({ d: z.date() }))).toBeNull();
  });

  it('strictifies anyOf, empty objects and odd nodes', () => {
    expect(strictify(null)).toEqual({});
    expect(strictify({ type: 'object' })).toEqual({ type: 'object', properties: {}, required: [], additionalProperties: false });
    expect(strictify({ oneOf: [{ type: 'string', maxLength: 3 }] })).toEqual({ anyOf: [{ type: 'string' }] });
    expect(strictify({ type: 'object', properties: { a: { type: ['string', 'null'] } } }).properties).toEqual({ a: { type: ['string', 'null'] } });
    expect(strictify({ type: 'object', properties: { a: { type: ['string', 'number'] } } }).properties).toEqual({ a: { type: ['string', 'number', 'null'] } });
  });
});

describe('dropForcedNulls', () => {
  it('removes nulls only where the original property was optional, so zod defaults apply', () => {
    const { original } = toStrictJSONSchema(Judge)!;
    const raw = { reply: 'x', suspicion: 3, clues: null, closings: { human: null }, tag: null, mood: null, extra: null };
    const cleaned = dropForcedNulls(raw, original);
    expect(cleaned).toEqual({ reply: 'x', suspicion: 3, closings: {}, tag: null, extra: null });
    expect(Judge.parse(cleaned)).toMatchObject({ clues: [], tag: null });
  });

  it('walks arrays and anyOf, and leaves non-objects alone', () => {
    const items = { type: 'array', items: { type: 'object', properties: { a: { type: 'string' } }, required: [] } };
    expect(dropForcedNulls([{ a: null }, 'x'], items)).toEqual([{}, 'x']);
    expect(dropForcedNulls([1], { type: 'array' })).toEqual([1]);
    expect(dropForcedNulls({ a: null }, { anyOf: [{ type: 'object', properties: { a: {} } }] })).toEqual({});
    expect(dropForcedNulls('s', { type: 'object' })).toBe('s');
    expect(dropForcedNulls({ a: 1 }, null)).toEqual({ a: 1 });
    expect(dropForcedNulls({ a: 1 }, { type: 'object' })).toEqual({ a: 1 });
  });
});
