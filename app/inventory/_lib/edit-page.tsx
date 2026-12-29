import "server-only";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inventoryDenied } from "@/lib/inventory/gate";
import { EmptyState } from "../_components/states";
import { requireInventory } from "./guard";

/** Páginas de criar/editar: quem leu o QR vai entrar primeiro; quem não pode editar vê porquê (`blocked`). */
export async function editPage(path: string) {
  const { who, actor } = await requireInventory("inventory:read");
  const next = `/inventory/sign-in?next=${encodeURIComponent(path)}`;
  if (who === "viewer") redirect(next);
  const why = inventoryDenied(who, "inventory:edit");
  const blocked = why ? (
    <EmptyState
      icon={<Lock />}
      title="Não podes editar o inventário"
      description={why}
      action={
        who === "google" ? (
          <Button asChild className="h-11">
            <Link href={`${next}&switch=1`}>Entrar com conta do site</Link>
          </Button>
        ) : undefined
      }
    />
  ) : null;
  return { actor, blocked };
}
