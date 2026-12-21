"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";

export function MoveButtons({
  onMove,
  disabled,
  first,
  last,
}: {
  onMove: (dir: "up" | "down") => void;
  disabled?: boolean;
  first?: boolean;
  last?: boolean;
}) {
  return (
    <div className="flex">
      <Button type="button" variant="ghost" size="icon-xs" aria-label="Subir" disabled={disabled || first} onClick={() => onMove("up")}>
        <ArrowUp />
      </Button>
      <Button type="button" variant="ghost" size="icon-xs" aria-label="Descer" disabled={disabled || last} onClick={() => onMove("down")}>
        <ArrowDown />
      </Button>
    </div>
  );
}
