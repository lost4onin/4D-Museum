import { z } from 'zod';
import { VERDICT_LABEL } from './verdict';
import type { VerdictKind } from './types';

/** The visitor pass: the guard's verdict, kept in localStorage for the whole visit (Brandak card, repurposed). */

export type PassKind = VerdictKind | 'none';

export interface VisitorPass {
  kind: PassKind;
  /** Null for a visitor who skipped the guard. */
  confidence: number | null;
  number: string;
  /** ISO date. */
  issuedAt: string;
}

export const PASS_KEY = 'musee2046.pass';
/** Set once the guard has opened by itself, so it never pops up again on its own. */
export const GUARD_SEEN_KEY = 'musee2046.guard-seen';

export const PASS_LABEL: Record<PassKind, string> = { ...VERDICT_LABEL, none: 'Visiteur non contrôlé' };

const PassSchema = z.object({
  kind: z.enum(['human', 'machine', 'unknown', 'none']),
  confidence: z.number().min(0).max(100).nullable(),
  number: z.string().regex(/^2046-\d{4}$/),
  issuedAt: z.string().min(1),
});

export function createPass(kind: PassKind, confidence: number | null, now = new Date(), rand = Math.random): VisitorPass {
  const n = Math.floor(rand() * 10_000);
  return {
    kind,
    confidence: kind === 'none' ? null : confidence,
    number: `2046-${String(n).padStart(4, '0')}`,
    issuedAt: now.toISOString(),
  };
}

/** A pass read back from storage, or null when missing or tampered with. */
export function parsePass(raw: string | null): VisitorPass | null {
  if (!raw) return null;
  try {
    const parsed = PassSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** "03.12.2026", as printed on the pass. */
export function formatPassDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
}

/** The small line under the verdict on the pass. */
export function passDetail(pass: VisitorPass): string {
  return pass.confidence === null ? 'Contrôle non effectué' : `Confiance ${pass.confidence} %`;
}

/** Bar widths of the decorative barcode, derived from the pass number so each pass looks different. */
export function barcodeBars(number: string, count = 28): number[] {
  const digits = number.replaceAll(/\D/g, '');
  return Array.from({ length: count }, (_, i) => 1 + ((Number(digits[i % digits.length]) + i * 7) % 3));
}

/** Bars of the barcode laid out left to right, 2 px apart. */
export function barcodeLayout(number: string): { bars: { x: number; w: number }[]; width: number } {
  const bars: { x: number; w: number }[] = [];
  let x = 0;
  for (const w of barcodeBars(number)) {
    bars.push({ x, w });
    x += w + 2;
  }
  return { bars, width: x };
}
