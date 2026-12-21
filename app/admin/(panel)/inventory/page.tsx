import { redirect } from "next/navigation";

/** O inventário vive agora numa área autónoma: /inventory. */
export default function OldInventoryPage() {
  redirect("/inventory");
}
