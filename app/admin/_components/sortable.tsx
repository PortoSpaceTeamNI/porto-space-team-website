"use client";

import { GripVertical } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = list.slice();
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
}

/** Drag-and-drop nativo (rato) com alternativa de teclado (setas no manípulo). */
export function useSortable(ids: string[], onReorder: (ids: string[]) => void) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  function drop(targetId: string) {
    if (dragId && dragId !== targetId) onReorder(moveItem(ids, ids.indexOf(dragId), ids.indexOf(targetId)));
    setDragId(null);
    setOverId(null);
  }

  /** Props para o elemento arrastável. */
  const itemProps = (id: string) => ({
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", id);
      setDragId(id);
    },
    onDragOver: (e: React.DragEvent) => {
      if (!dragId) return;
      e.preventDefault();
      if (overId !== id) setOverId(id);
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      drop(id);
    },
    onDragEnd: () => {
      setDragId(null);
      setOverId(null);
    },
    "data-dragging": dragId === id ? "" : undefined,
    "data-over": overId === id && dragId !== id ? "" : undefined,
  });

  return { dragId, overId, itemProps, move: (id: string, delta: number) => onReorder(moveItem(ids, ids.indexOf(id), ids.indexOf(id) + delta)) };
}

/** Manípulo: arrastar com o rato, ou setas ↑/↓ (←/→) com o foco. */
export function DragHandle({ onMove, label = "Reordenar", className }: { onMove: (delta: number) => void; label?: string; className?: string }) {
  return (
    <button
      type="button"
      aria-label={`${label} (arrastar, ou usar as setas)`}
      onKeyDown={(e) => {
        if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
          e.preventDefault();
          onMove(-1);
        } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
          e.preventDefault();
          onMove(1);
        }
      }}
      className={cn("cursor-grab touch-none rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary active:cursor-grabbing", className)}
    >
      <GripVertical className="size-4" />
    </button>
  );
}
