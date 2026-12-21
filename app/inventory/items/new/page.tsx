import { requireInventory } from "../../_lib/guard";
import { ItemForm } from "../../_components/items/item-form";
import { PageHeader } from "../../_components/states";

export const metadata = { title: "Novo item" };

export default async function NewItemPage() {
  await requireInventory("inventory:write");
  return (
    <>
      <PageHeader title="Novo item" back={{ href: "/inventory/items", label: "Itens" }} description="Depois de criar, recebe o stock ou adiciona unidades na página do item." />
      <ItemForm />
    </>
  );
}
