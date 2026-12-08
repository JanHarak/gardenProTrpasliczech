/**
 * Tiny global store for the top navigation progress bar. Any client code that
 * starts an in-app navigation (a Link click is caught automatically; a
 * router.push inside a transition calls startNav() itself) flips it on; the
 * NavProgress component turns it off once the URL has changed.
 */
let active = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export function subscribeNav(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function isNavActive(): boolean {
  return active;
}

export function startNav(): void {
  if (active) return;
  active = true;
  emit();
}

export function doneNav(): void {
  if (!active) return;
  active = false;
  emit();
}
