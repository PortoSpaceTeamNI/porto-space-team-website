import { editPage } from "../../_lib/edit-page";
import { ItemForm } from "../../_components/items/item-form";
import { PageHeader } from "../../_components/states";

export const metadata = { title: "Novo item" };

export default async function NewItemPage() {
  const { blocked } = await editPage("/inventory/items/new");
  if (blocked) return blocked;
  return (
    <>
      <PageHeader title="Novo item" back={{ href: "/inventory/items", label: "Itens" }} description="Depois de criar, recebe o stock ou adiciona unidades na página do item." />
      <ItemForm />
    </>
  );
}
