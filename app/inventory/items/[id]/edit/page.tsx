import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { db, schema } from "@/db";
import { eq } from "drizzle-orm";
import { canEdit } from "@/lib/inventory/ownership";
import { editPage } from "../../../_lib/edit-page";
import { ItemForm } from "../../../_components/items/item-form";
import { EmptyState, PageHeader } from "../../../_components/states";

export const dynamic = "force-dynamic";
export const metadata = { title: "Editar item" };

export default async function EditItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const itemId = Number(id);
  if (!Number.isInteger(itemId)) notFound();
  const { actor, blocked } = await editPage(`/inventory/items/${itemId}/edit`);
  if (blocked) return blocked;
  const [item] = await db.select().from(schema.invItem).where(eq(schema.invItem.id, itemId));
  if (!item) notFound();
  const mayEdit = canEdit(actor, { projectId: item.ownerProjectId, departmentId: item.ownerDepartmentId });
  return (
    <>
      <PageHeader title={`Editar: ${item.name}`} back={{ href: `/inventory/items/${item.id}`, label: item.name }} />
      {mayEdit ? (
        <ItemForm item={item} />
      ) : (
        <EmptyState icon={<Lock />} title="Não podes editar este item" description="Só o dono (o projeto ou departamento a que pertence) ou um admin do inventário o pode editar. Podes na mesma tirar, devolver e mover o stock." />
      )}
    </>
  );
}
