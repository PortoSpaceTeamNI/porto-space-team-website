"use client";

import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type SortableCtx = {
  index: number;
  count: number;
  dragging: boolean;
  /** Pega de arrastar (rato/toque) + setas do teclado */
  handle: ReactNode;
  /** Botões subir/descer (alternativa ao arrastar) */
  buttons: ReactNode;
  move: (dir: "up" | "down") => void;
};

type Drag = { id: string; from: number; to: number; dy: number; step: number; rects: { top: number; height: number }[] };

/**
 * Lista ordenável acessível: arrastar com rato/toque pela pega, setas do teclado na pega
 * (Alt não é preciso) e botões subir/descer. `onReorder` recebe a lista completa na nova ordem.
 */
export function SortableList<T>({
  items,
  getId,
  onReorder,
  renderItem,
  className,
  itemClassName,
  disabled,
  label = "item",
  onOutside,
}: {
  items: T[];
  getId: (item: T) => string;
  onReorder: (next: T[]) => void;
  renderItem: (item: T, ctx: SortableCtx) => ReactNode;
  className?: string;
  itemClassName?: string;
  disabled?: boolean;
  label?: string;
  /**
   * Para largar noutra lista. Chamado a cada movimento ("move"), ao largar ("drop") e no fim ("end", para limpar destaques).
   * Devolve true quando o ponteiro está sobre outro destino: aí a lista não reordena.
   */
  onOutside?: (item: T, point: { x: number; y: number }, phase: "move" | "drop" | "end") => boolean;
}) {
  const listRef = useRef<HTMLUListElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const reorderRef = useRef(onReorder);
  reorderRef.current = onReorder;

  const outsideRef = useRef(onOutside);
  outsideRef.current = onOutside;

  const commitMove = useCallback((from: number, to: number) => {
    const cur = itemsRef.current;
    if (from === to || to < 0 || to >= cur.length) return;
    const next = cur.slice();
    next.splice(to, 0, next.splice(from, 1)[0]);
    reorderRef.current(next);
  }, []);

  function setD(d: Drag | null) {
    dragRef.current = d;
    setDrag(d);
  }

  function start(e: React.PointerEvent, id: string, from: number) {
    if (disabled || e.button > 0) return;
    const ul = listRef.current;
    if (!ul) return;
    const els = Array.from(ul.children).filter((c) => (c as HTMLElement).dataset.sortId) as HTMLElement[];
    const rects = els.map((el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, height: r.height };
    });
    const gap = rects.length > 1 ? Math.max(0, rects[1].top - (rects[0].top + rects[0].height)) : 0;
    const startY = e.clientY;
    const item = itemsRef.current[from];
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    setD({ id, from, to: from, dy: 0, step: rects[from].height + gap, rects });

    function move(ev: PointerEvent) {
      const d = dragRef.current;
      if (!d) return;
      const dy = ev.clientY - startY;
      const center = d.rects[d.from].top + d.rects[d.from].height / 2 + dy;
      let to = 0;
      d.rects.forEach((r, j) => {
        if (j !== d.from && r.top + r.height / 2 < center) to++;
      });
      const outside = outsideRef.current?.(item, { x: ev.clientX, y: ev.clientY }, "move") ?? false;
      setD({ ...d, dy, to: outside ? d.from : to });
    }
    function end(ev: PointerEvent) {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      const d = dragRef.current;
      setD(null);
      const point = { x: ev.clientX, y: ev.clientY };
      const dropped = !!d && ev.type === "pointerup" && (outsideRef.current?.(item, point, "drop") ?? false);
      outsideRef.current?.(item, point, "end");
      if (d && ev.type === "pointerup" && !dropped) commitMove(d.from, d.to);
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  }

  // Esc cancela o arrasto
  useEffect(() => {
    if (!drag) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setD(null);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [drag]);

  const focusAfter = useRef<string | null>(null);
  useEffect(() => {
    if (!focusAfter.current) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-sort-id="${focusAfter.current}"] [data-sort-handle]`);
    el?.focus();
    focusAfter.current = null;
  });

  return (
    <ul ref={listRef} className={className}>
      {items.map((item, index) => {
        const id = getId(item);
        const isDrag = drag?.id === id;
        let style: CSSProperties | undefined;
        if (drag) {
          let ty = 0;
          if (isDrag) ty = drag.dy;
          else if (drag.to > drag.from && index > drag.from && index <= drag.to) ty = -drag.step;
          else if (drag.to < drag.from && index < drag.from && index >= drag.to) ty = drag.step;
          style = {
            transform: ty ? `translateY(${ty}px)` : undefined,
            transition: isDrag ? "none" : "transform 180ms ease",
            zIndex: isDrag ? 20 : undefined,
            position: "relative",
          };
        }
        const move = (dir: "up" | "down") => {
          focusAfter.current = id;
          commitMove(index, dir === "up" ? index - 1 : index + 1);
        };
        const handle = (
          <button
            type="button"
            data-sort-handle
            disabled={disabled}
            aria-label={`Reordenar ${label}: arrasta, ou usa as setas para cima e para baixo`}
            title="Arrastar para reordenar"
            onPointerDown={(e) => start(e, id, index)}
            onKeyDown={(e) => {
              if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                e.preventDefault();
                move(e.key === "ArrowUp" ? "up" : "down");
              }
            }}
            style={{ touchAction: "none" }}
            className={cn(
              "flex size-8 shrink-0 cursor-grab items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none active:cursor-grabbing disabled:opacity-40",
              isDrag && "cursor-grabbing bg-muted text-foreground",
            )}
          >
            <GripVertical className="size-4" />
          </button>
        );
        const buttons = (
          <div className="flex">
            <Button type="button" variant="ghost" size="icon-xs" aria-label={`Subir ${label}`} disabled={disabled || index === 0} onClick={() => move("up")}>
              <ArrowUp />
            </Button>
            <Button type="button" variant="ghost" size="icon-xs" aria-label={`Descer ${label}`} disabled={disabled || index === items.length - 1} onClick={() => move("down")}>
              <ArrowDown />
            </Button>
          </div>
        );
        return (
          <li
            key={id}
            data-sort-id={id}
            style={style}
            className={cn(itemClassName, isDrag && "rounded-xl shadow-xl ring-2 ring-primary/40")}
          >
            {renderItem(item, { index, count: items.length, dragging: isDrag, handle, buttons, move })}
          </li>
        );
      })}
    </ul>
  );
}
