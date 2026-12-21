import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "./_components/states";

export default function NotFound() {
  return (
    <EmptyState
      icon={<SearchX />}
      title="Não encontrado"
      description="Este item, sítio ou unidade não existe (ou foi apagado)."
      action={
        <Button asChild className="h-11">
          <Link href="/inventory">Ir para o início</Link>
        </Button>
      }
    />
  );
}
