/**
 * The order a person has put a screen's parts in, kept per screen on this device. A screen describes itself with a spec: the
 * order of its sections and, for each row of cards that can be reordered, that row's ids in the screen's own order. A saved layout
 * is read against the spec as it is now: ids the screen no longer has are dropped and ids it gained are added where the screen
 * puts them, so an old layout never breaks a newer screen, and anything unreadable is the screen's own order.
 */
export interface Layout { sections: string[]; lists: Record<string, string[]> }

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** `wanted` as far as it names `known` ids (each once), then the known ids it left out, in their own order. */
function merge(known: string[], wanted: string[]): string[] {
  const out: string[] = [];
  for (const id of wanted) if (known.includes(id) && !out.includes(id)) out.push(id);
  for (const id of known) if (!out.includes(id)) out.push(id);
  return out;
}

/** A saved layout (anything read from storage) made to fit the spec. */
export function normalizeLayout(spec: Layout, saved: unknown): Layout {
  const s = (saved !== null && typeof saved === "object" ? saved : {}) as Record<string, unknown>;
  const savedLists = s.lists !== null && typeof s.lists === "object" ? (s.lists as Record<string, unknown>) : {};
  const lists: Record<string, string[]> = {};
  for (const id of Object.keys(spec.lists)) lists[id] = merge(spec.lists[id], strings(savedLists[id]));
  return { sections: merge(spec.sections, strings(s.sections)), lists };
}

/** `items` with the one at `from` moved to `to`. */
export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items;
  const next = items.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export const layoutKey = (screen: string) => `zs-admin-layout:${screen}:v1`;

/** What this device has kept for a screen (null when nothing, or when storage is not available). */
export function readLayout(screen: string): unknown {
  try {
    const raw = window.localStorage.getItem(layoutKey(screen));
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

export function writeLayout(screen: string, layout: Layout): void {
  try { window.localStorage.setItem(layoutKey(screen), JSON.stringify(layout)); } catch { /* storage full or blocked: the order lasts until the page is closed */ }
}
