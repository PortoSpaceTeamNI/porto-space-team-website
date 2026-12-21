"use client";

import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OPEN_SEARCH_EVENT } from "./search-dialog";

/** Botão que abre a pesquisa global (a mesma da barra de topo). */
export function OpenSearchButton({ label = "Pesquisar", variant = "outline", className }: { label?: string; variant?: "default" | "outline"; className?: string }) {
  return (
    <Button type="button" variant={variant} className={className ?? "h-11 gap-2"} onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH_EVENT))}>
      <Search /> {label}
    </Button>
  );
}
