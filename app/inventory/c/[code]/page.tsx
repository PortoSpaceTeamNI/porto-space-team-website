import { ScanLine, Search } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { resolveCode } from "@/lib/inventory/queries";
import { pageGuard } from "../../_components/part-b/guard";

export const dynamic = "force-dynamic";

/**
 * /inventory/c/<código>: destino dos QR e do leitor. Cada código tem a sua página
 * completa (com as ações rápidas), por isso salta para lá; se o código não existir
 * (etiqueta antiga, algo apagado) explica e oferece alternativas.
 */
export default async function CodePage({ params }: { params: Promise<{ code: string }> }) {
  await pageGuard("inventory:read");
  const raw = decodeURIComponent((await params).code);
  const target = await resolveCode(raw);
  if (target) redirect(target.path);
  return (
    <Empty className="surface mx-auto max-w-md">
      <EmptyHeader>
        <EmptyTitle>Código «{raw.slice(0, 30)}» não encontrado</EmptyTitle>
        <EmptyDescription>Pode ter sido apagado, ou a etiqueta ser de outro sistema. Tenta ler outra etiqueta ou procura pelo nome.</EmptyDescription>
      </EmptyHeader>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild className="h-11">
          <Link href="/inventory/scan">
            <ScanLine /> Ler outra etiqueta
          </Link>
        </Button>
        <Button asChild variant="outline" className="h-11">
          <Link href="/inventory/items">
            <Search /> Ver artigos
          </Link>
        </Button>
      </div>
    </Empty>
  );
}
