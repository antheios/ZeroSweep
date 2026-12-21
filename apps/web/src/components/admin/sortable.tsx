"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { cn } from "@/lib/utils";
import { layoutKey, moveItem, normalizeLayout, readLayout, writeLayout, type Layout } from "./layout";

/**
 * A screen's layout as this device keeps it: `spec` is the screen's own order; `layout` is that order changed by what was saved.
 * The screens that use this mount after their data has loaded (never in the server's pass), so storage can be read on the first
 * render and a saved order shows at once. Another tab on the same screen follows a change.
 */
export function useScreenLayout(screen: string, spec: Layout) {
  const [saved, setSaved] = useState<unknown>(() => readLayout(screen));
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === layoutKey(screen)) setSaved(readLayout(screen)); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [screen]);
  const layout = useMemo(() => normalizeLayout(spec, saved), [spec, saved]);
  const change = useCallback((next: Layout) => { setSaved(next); writeLayout(screen, next); }, [screen]);
  return { layout, change };
}

/** What a press must not start a drag from: things that do something when pressed, and the chart's own plot (it reads the pointer). */
const INTERACTIVE = 'a[href],button,input,select,textarea,summary,details,label,table,iframe,[role="button"],[role="tab"],[role="switch"],[role="slider"],[role="dialog"],[aria-expanded],[aria-haspopup],[contenteditable="true"],[data-no-drag],.zs-plot-touch,.zs-plot-scroll';
/** The presses a group has already taken, so the group around it does not take them again. */
const taken = new WeakSet<Event>();
/** One drag at a time, whichever group. */
let busy = false;
const HOLD_MS = 380;
const TOUCH_SLOP = 8;
const MOUSE_SLOP = 5;
const EDGE = 90;
/** Says what happened to a screen reader, through one polite region that is made the first time it is needed. */
function announce(message: string) {
  let el = document.getElementById("zs-sort-live");
  if (!el) {
    el = document.createElement("div");
    el.id = "zs-sort-live";
    el.className = "sr-only";
    el.setAttribute("aria-live", "polite");
    document.body.appendChild(el);
  }
  el.textContent = message;
}
const SETTLE = "transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1), scale 160ms ease";

/**
 * A row (or grid, or column) of cards that can be rearranged by holding one and moving it. With a mouse or a pen, press on a card
 * and drag; with a finger, hold a card for a moment (until it lifts) and then drag, so scrolling still works as it always did.
 * The others make room as the card passes them, the page scrolls when it is held near the top or bottom edge, and letting go puts
 * it where it hovers. Presses on links, buttons, fields, tables and chart plots are left to them. With `handle`, a card is picked up
 * only by the part of it that carries `data-sort-handle` (a section by its label). From the keyboard, Alt+Shift+arrow keys move the
 * card that holds the focus.
 *
 * The order is the parent's (`ids`, `onReorder`). While a card is held the others are placed with CSS `order`, so the browser's own
 * grid or flex layout finds each place and no element moves in the document under the pointer; when it is let go the new order
 * is committed and the `order` styles are dropped in the same step, so nothing moves.
 */
export function SortGroup({ ids, onReorder, children, className, itemClass, handle = false, labelOf, groupProps }: {
  ids: string[];
  onReorder: (next: string[]) => void;
  children: (id: string) => ReactNode;
  className?: string;
  /** Classes for one item's wrapper (a card that spans two columns says so here). */
  itemClass?: Record<string, string>;
  handle?: boolean;
  labelOf?: (id: string) => string;
  /** Attributes for the group's own element (a row that scrolls sideways is a labelled region). */
  groupProps?: { role?: string; "aria-label"?: string; tabIndex?: number };
}) {
  const box = useRef<HTMLDivElement>(null);
  const live = useRef({ ids, onReorder });
  live.current = { ids, onReorder };
  const name = (id: string) => labelOf?.(id) ?? id;

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const group = box.current;
    const native = e.nativeEvent;
    if (!group || busy || taken.has(native)) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const target = e.target as Element;
    const item = target.closest<HTMLElement>("[data-sort-id]");
    if (!item || item.parentElement !== group) return;
    if (handle && !target.closest("[data-sort-handle]")) return;
    taken.add(native);
    const stop = target.closest(INTERACTIVE);
    if (stop && item.contains(stop)) return;
    const me = item.dataset.sortId;
    if (!me) return;

    const touch = e.pointerType !== "mouse";
    const pointer = e.pointerId;
    const root = document.documentElement;
    let x = e.clientX, y = e.clientY;
    const x0 = x, y0 = y;
    let active = false;
    let raf = 0;
    let timer = 0;
    let lastSwap = 0;
    let order: string[] = [];
    const els = new Map<string, HTMLElement>();
    let grabX = 0, grabY = 0;
    let scroller: HTMLElement | null = null;

    const blockScroll = (ev: TouchEvent) => { if (ev.cancelable) ev.preventDefault(); };
    const blockDefault = (ev: Event) => ev.preventDefault();
    const stopWatching = () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("touchmove", blockScroll);
      document.removeEventListener("contextmenu", blockDefault);
      document.removeEventListener("selectstart", blockDefault);
    };

    /** The card's own place in the grid, then wherever the pointer has taken it from there. */
    const follow = () => {
      const r = group.getBoundingClientRect();
      const px = x - r.left - group.clientLeft + group.scrollLeft, py = y - r.top - group.clientTop + group.scrollTop;
      item.style.transform = `translate(${px - grabX - item.offsetLeft}px, ${py - grabY - item.offsetTop}px)`;
      return { px, py };
    };
    /** Run `change`, and let every other card slide from where it was to where it is now. */
    const flip = (change: () => void) => {
      const before = new Map<HTMLElement, DOMRect>();
      for (const el of els.values()) if (el !== item) before.set(el, el.getBoundingClientRect());
      change();
      for (const el of before.keys()) { el.style.transition = "none"; el.style.transform = ""; }
      for (const [el, b] of before) {
        const a = el.getBoundingClientRect();
        if (b.left !== a.left || b.top !== a.top) el.style.transform = `translate(${b.left - a.left}px, ${b.top - a.top}px)`;
      }
      void group.offsetWidth;
      for (const el of before.keys()) { el.style.transition = SETTLE; el.style.transform = ""; }
    };
    const place = () => order.forEach((id, i) => { const el = els.get(id); if (el) el.style.order = String(i + 1); });

    const frame = () => {
      raf = requestAnimationFrame(frame);
      const { px, py } = follow();
      const now = performance.now();
      if (now - lastSwap > 150) {
        for (const [id, el] of els) {
          if (el === item) continue;
          if (px >= el.offsetLeft && px < el.offsetLeft + el.offsetWidth && py >= el.offsetTop && py < el.offsetTop + el.offsetHeight) {
            flip(() => { order = moveItem(order, order.indexOf(me), order.indexOf(id)); place(); });
            follow();
            lastSwap = now;
            break;
          }
        }
      }
      // near the top or bottom edge of what scrolls, the page follows
      const rect = scroller?.getBoundingClientRect();
      const top = Math.max(0, rect?.top ?? 0), bottom = Math.min(window.innerHeight, rect?.bottom ?? window.innerHeight);
      let v = 0;
      if (y < top + EDGE) v = -Math.min(1, (top + EDGE - y) / EDGE) * 18;
      else if (y > bottom - EDGE) v = Math.min(1, (y - (bottom - EDGE)) / EDGE) * 18;
      if (v !== 0) { if (scroller) scroller.scrollTop += v; else window.scrollBy(0, v); }
    };

    const activate = () => {
      window.clearTimeout(timer);
      for (const c of Array.from(group.children)) { const id = (c as HTMLElement).dataset.sortId; if (id) els.set(id, c as HTMLElement); }
      order = live.current.ids.filter((id) => els.has(id));
      active = true;
      busy = true;
      place();
      for (let p = group.parentElement; p && !scroller; p = p.parentElement) {
        const o = getComputedStyle(p).overflowY;
        if ((o === "auto" || o === "scroll") && p.scrollHeight > p.clientHeight) scroller = p;
      }
      const r = group.getBoundingClientRect();
      grabX = x - r.left - group.clientLeft + group.scrollLeft - item.offsetLeft;
      grabY = y - r.top - group.clientTop + group.scrollTop - item.offsetTop;
      root.classList.add("zs-dragging");
      window.getSelection()?.removeAllRanges();
      item.dataset.dragging = "1";
      item.classList.add("zs-lifted", "zs-held");
      item.style.transition = "scale 160ms ease";
      document.addEventListener("touchmove", blockScroll, { passive: false });
      document.addEventListener("contextmenu", blockDefault);
      document.addEventListener("selectstart", blockDefault);
      try { navigator.vibrate?.(10); } catch { /* not every browser has it */ }
      raf = requestAnimationFrame(frame);
    };

    const finish = (commit: boolean) => {
      cancelAnimationFrame(raf);
      stopWatching();
      // the click that follows letting go of a real drag must not open or close whatever is under the finger
      const swallowClick = (ev: MouseEvent) => { ev.preventDefault(); ev.stopPropagation(); };
      document.addEventListener("click", swallowClick, { capture: true, once: true });
      window.setTimeout(() => document.removeEventListener("click", swallowClick, { capture: true }), 350);
      busy = false;
      root.classList.remove("zs-dragging");
      const original = live.current.ids;
      const changed = commit && order.join("|") !== original.join("|");
      flip(() => {
        // the new order goes into the page and the `order` styles come off in one step, so no card moves
        if (changed) flushSync(() => live.current.onReorder(order));
        for (const el of els.values()) el.style.order = "";
      });
      follow();
      item.classList.remove("zs-held");
      item.style.transition = SETTLE;
      item.style.transform = "";
      if (changed) announce(`${name(me)} moved to position ${order.indexOf(me) + 1} of ${order.length}`);
      delete item.dataset.dragging;
      // once the cards have settled, drop what the move left on them (unless one of them has been picked up again)
      window.setTimeout(() => {
        for (const el of els.values()) { if (el.dataset.dragging !== "1") el.style.transition = ""; }
        if (item.dataset.dragging !== "1") item.classList.remove("zs-lifted");
      }, 260);
    };

    function onMove(ev: PointerEvent) {
      if (ev.pointerId !== pointer) return;
      x = ev.clientX; y = ev.clientY;
      if (active) return;
      const far = Math.hypot(x - x0, y - y0);
      if (touch) { if (far > TOUCH_SLOP) { stopWatching(); root.classList.remove("zs-dragging"); } }
      else if (far > MOUSE_SLOP) activate();
    }
    function onUp(ev: PointerEvent) {
      if (ev.pointerId !== pointer) return;
      if (active) finish(true);
      else { stopWatching(); root.classList.remove("zs-dragging"); }
    }
    function onCancel(ev: PointerEvent) {
      if (ev.pointerId !== pointer) return;
      if (active) finish(false);
      else { stopWatching(); root.classList.remove("zs-dragging"); }
    }
    function onKey(ev: KeyboardEvent) {
      if (ev.key === "Escape" && active) { ev.preventDefault(); ev.stopPropagation(); finish(false); }
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey, true);
    if (touch) {
      // a finger scrolls the page unless it stays down long enough to pick the card up; until then, nothing here changes how the page behaves:
      // no dragging class, no context-menu or selection blockers on a plain tap, so a single tap always opens/closes what it lands on
      timer = window.setTimeout(activate, HOLD_MS);
    }
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!e.altKey || !e.shiftKey) return;
    const delta = e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : 0;
    const item = (e.target as Element).closest<HTMLElement>("[data-sort-id]");
    if (!delta || !item || item.parentElement !== box.current) return;
    e.preventDefault();
    e.stopPropagation();
    const id = item.dataset.sortId ?? "";
    const list = live.current.ids;
    const i = list.indexOf(id), j = i + delta;
    if (i < 0 || j < 0 || j >= list.length) return;
    const focused = document.activeElement as HTMLElement | null;
    flushSync(() => live.current.onReorder(moveItem(list, i, j)));
    focused?.focus?.();
    announce(`${name(id)} moved to position ${j + 1} of ${list.length}`);
  };

  return (
    <div ref={box} {...groupProps} className={cn("relative", className)} onPointerDown={onPointerDown} onKeyDown={onKeyDown}>
      {ids.map((id) => (
        <div key={id} data-sort-id={id} data-sort-handle-only={handle ? "" : undefined} className={cn("min-w-0", !handle && "[&>*]:h-full", itemClass?.[id])}>
          {children(id)}
        </div>
      ))}
    </div>
  );
}

/** One moveable card (or section) for CardList: a stable id, its spoken name, and what to draw. */
export interface CardItem { id: string; label: string; node: ReactNode; itemClass?: string }

/**
 * A list of cards (or, with `handle`, whole sections moved by their label) that can be rearranged by holding one,
 * with the order kept on this device under `screen`. This is the one-line way every admin screen gets the same
 * hold-to-drag behaviour Overview and Revenue already had. The saved order is applied after mount, so the server
 * pass and the first client pass always agree.
 */
export function CardList({ screen, items, className, handle = false }: {
  screen: string;
  items: CardItem[];
  className?: string;
  handle?: boolean;
}) {
  const ids = items.map((i) => i.id);
  const spec = useMemo<Layout>(() => ({ sections: [], lists: { cards: ids } }), [ids.join("|")]);
  const { layout, change } = useScreenLayout(screen, spec);
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const byId = new Map(items.map((i) => [i.id, i]));
  return (
    <SortGroup
      ids={mounted ? layout.lists.cards : ids}
      onReorder={(next) => change({ sections: [], lists: { cards: next } })}
      handle={handle}
      labelOf={(id) => byId.get(id)?.label ?? id}
      className={className}
      itemClass={Object.fromEntries(items.filter((i) => i.itemClass).map((i) => [i.id, i.itemClass as string]))}
    >
      {(id) => byId.get(id)?.node ?? null}
    </SortGroup>
  );
}
