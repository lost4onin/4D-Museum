import { z } from 'zod';

/**
 * Turns a zod schema into a JSON Schema that Groq's strict Structured Outputs accept (constrained decoding):
 * every object lists all its properties in `required` and sets `additionalProperties: false`; a property that was
 * optional becomes nullable instead. Size and range keywords are dropped (zod still checks them afterwards), so the
 * provider never rejects the schema for a keyword it does not support.
 */

type JSONSchema = Record<string, unknown>;

const DROPPED = new Set([
  '$schema',
  'default',
  'minLength',
  'maxLength',
  'pattern',
  'format',
  'minimum',
  'maximum',
  'exclusiveMinimum',
  'exclusiveMaximum',
  'multipleOf',
  'minItems',
  'maxItems',
  'uniqueItems',
  'minProperties',
  'maxProperties',
]);

const isObject = (v: unknown): v is JSONSchema => typeof v === 'object' && v !== null && !Array.isArray(v);

function nullable(schema: JSONSchema): JSONSchema {
  const t = schema.type;
  if (typeof t === 'string' && !schema.enum && !schema.anyOf) return { ...schema, type: [t, 'null'] };
  if (Array.isArray(t) && !schema.enum && !schema.anyOf) return t.includes('null') ? schema : { ...schema, type: [...t, 'null'] };
  return { anyOf: [schema, { type: 'null' }] };
}

function strictProperties(node: JSONSchema, props: JSONSchema): JSONSchema {
  const required = new Set(Array.isArray(node.required) ? (node.required as string[]) : []);
  const out: JSONSchema = {};
  for (const [name, child] of Object.entries(props)) {
    const strict = strictify(child);
    out[name] = required.has(name) ? strict : nullable(strict);
  }
  return out;
}

/** Rewrites one JSON Schema node (and its children) into the strict subset. Pure. */
export function strictify(node: unknown): JSONSchema {
  if (!isObject(node)) return {};
  const out: JSONSchema = {};
  for (const [k, v] of Object.entries(node)) {
    // `required` and `additionalProperties` are rebuilt below; size and range keywords are dropped.
    if (DROPPED.has(k) || k === 'required' || k === 'additionalProperties' || k === 'properties') continue;
    if (k === 'items') out.items = strictify(v);
    else if ((k === 'anyOf' || k === 'oneOf') && Array.isArray(v)) out.anyOf = v.map(strictify);
    else out[k] = v;
  }
  let props: JSONSchema | null = null;
  if (isObject(node.properties)) props = strictProperties(node, node.properties);
  else if (out.type === 'object') props = {};
  if (props) {
    out.properties = props;
    out.required = Object.keys(props);
    out.additionalProperties = false;
  }
  return out;
}

/**
 * The strict JSON Schema for a zod schema, plus the original (input-side) schema used to undo the null-for-optional
 * rewrite. Null when the zod schema can't be expressed (transforms, custom types): callers then use JSON mode.
 */
export function toStrictJSONSchema(schema: z.ZodType): { strict: JSONSchema; original: JSONSchema } | null {
  try {
    const original = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'throw' }) as JSONSchema;
    if (original.type !== 'object') return null; // the API wants an object at the root
    return { strict: strictify(original), original };
  } catch {
    return null;
  }
}

function dropInObject(value: Record<string, unknown>, original: JSONSchema): Record<string, unknown> {
  const props = isObject(original.properties) ? original.properties : null;
  if (!props) return value;
  const required = new Set(Array.isArray(original.required) ? (original.required as string[]) : []);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    const known = k in props;
    if (v === null && known && !required.has(k)) continue;
    out[k] = known ? dropForcedNulls(v, props[k]) : v;
  }
  return out;
}

/** Deletes `null` values the strict schema forced onto properties that were optional, so zod sees them as absent. */
export function dropForcedNulls(value: unknown, original: unknown): unknown {
  if (!isObject(original)) return value;
  if (Array.isArray(value)) return original.items ? value.map((v) => dropForcedNulls(v, original.items)) : value;
  if (!isObject(value)) return value;
  if (Array.isArray(original.anyOf)) return original.anyOf.reduce((acc: unknown, s) => dropForcedNulls(acc, s), value);
  return dropInObject(value, original);
}
