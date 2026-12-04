/** The guard opens by itself once, when the visitor reaches the hall, and never over another dialog. */
export function shouldAutoOpenGuard(p: number, dropEnd: number, seen: boolean, busy: boolean): boolean {
  return !seen && !busy && p >= dropEnd - 0.005;
}
