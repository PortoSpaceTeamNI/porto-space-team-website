"use client";

import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "./_components/states";

export default function InventoryError({ reset }: { error: Error; reset: () => void }) {
  return (
    <EmptyState
      icon={<AlertCircle />}
      title="Algo correu mal"
      description="Não foi possível carregar esta página. Verifica a ligação e tenta novamente."
      action={<Button onClick={reset} className="h-11">Tentar de novo</Button>}
    />
  );
}
