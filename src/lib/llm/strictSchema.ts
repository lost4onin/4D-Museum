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

/** Rewrites one JSON Schema node (and its children) into the strict subset. Pure. */
export function strictify(node: unknown): JSONSchema {
  if (!isObject(node)) return {};
  const out: JSONSchema = {};
  for (const [k, v] of Object.entries(node)) {
    if (DROPPED.has(k)) continue;
    if (k === 'properties' && isObject(v)) {
      const required = new Set(Array.isArray(node.required) ? (node.required as string[]) : []);
      const props: JSONSchema = {};
      for (const [name, child] of Object.entries(v)) {
        const strict = strictify(child);
        props[name] = required.has(name) ? strict : nullable(strict);
      }
      out.properties = props;
      out.required = Object.keys(props);
      out.additionalProperties = false;
    } else if (k === 'required') {
      continue; // rebuilt with the properties
    } else if (k === 'items') {
      out.items = strictify(v);
    } else if ((k === 'anyOf' || k === 'oneOf') && Array.isArray(v)) {
      out.anyOf = v.map(strictify);
    } else if (k === 'additionalProperties') {
      continue; // always false in strict mode
    } else {
      out[k] = v;
    }
  }
  if (out.type === 'object' && !out.properties) {
    out.properties = {};
    out.required = [];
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

/** Deletes `null` values the strict schema forced onto properties that were optional, so zod sees them as absent. */
export function dropForcedNulls(value: unknown, original: unknown): unknown {
  if (!isObject(original)) return value;
  if (Array.isArray(value)) return original.items ? value.map((v) => dropForcedNulls(v, original.items)) : value;
  if (!isObject(value)) return value;
  const variants = Array.isArray(original.anyOf) ? original.anyOf : null;
  if (variants) return variants.reduce((acc: unknown, s) => dropForcedNulls(acc, s), value);
  const props = isObject(original.properties) ? original.properties : null;
  if (!props) return value;
  const required = new Set(Array.isArray(original.required) ? (original.required as string[]) : []);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    if (v === null && !required.has(k) && k in props) continue;
    out[k] = k in props ? dropForcedNulls(v, props[k]) : v;
  }
  return out;
}
