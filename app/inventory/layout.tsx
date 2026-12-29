import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { loadMemberAccess } from "@/lib/member-access";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import type { Role } from "@/db/schema";
import { getInventoryAccess } from "@/lib/inventory/access";
import { inventoryCan, type InventoryWho } from "@/lib/inventory/gate";
import { loadActor, loadRefs } from "@/lib/inventory/context";
import { listCategories, listLocations } from "@/lib/inventory/queries";
import { pathLabel } from "@/lib/inventory/tree";
import { InventoryProvider } from "./_components/inventory-context";
import { InventoryShell } from "./_components/shell/shell";

const PUBLIC_PATHS = ["/inventory/sign-in", "/inventory/register", "/inventory/verify-email"];

export const metadata: Metadata = {
  title: { default: "INVENTARIUS · Porto Space Team", template: "%s · INVENTARIUS" },
  description: "Inventário da Porto Space Team",
  manifest: "/inventory/manifest.webmanifest",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "INVENTARIUS", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#8C2D19",
};

/**
 * Área autónoma /inventory (independente do painel /admin). Sem sessão → /inventory/sign-in, a não ser
 * que tenha entrado pelo QR da sala (só para ver);
 * a página de entrada passa sem moldura. O caminho pedido vem do header `x-pathname` (proxy.ts).
 */
export default async function InventoryLayout({ children }: { children: React.ReactNode }) {
  const h = await headers();
  const path = h.get("x-pathname") ?? "/inventory";
  if (PUBLIC_PATHS.some((x) => path === x || path.startsWith(`${x}?`)) || path.startsWith("/inventory/g/")) return children;

  const session = await auth.api.getSession({ headers: h });
  if (!session && (await getInventoryAccess())?.kind !== "viewer") redirect(`/inventory/sign-in?next=${encodeURIComponent(path)}`);
  if (session && session.user.approvalStatus !== "APPROVED") redirect("/admin/pending");
  await loadMemberAccess();
  const who: InventoryWho = session ? (session.user.role as Role) : "viewer";
  if (!inventoryCan(who, "inventory:read")) redirect("/admin");

  const refs = await loadRefs();
  const [actor, locs, cats] = await Promise.all([session ? loadActor(session.user.id, inventoryCan(who, "inventory:admin"), refs) : { userId: "", isAdmin: false, departmentIds: [], projectIds: [] }, listLocations(), listCategories()]);
  const opt = (n: { id: number; parentId: number | null; name: string }[]) =>
    n.map((x) => ({ id: x.id, parentId: x.parentId, name: x.name, path: pathLabel(n, x.id) })).sort((a, b) => a.path.localeCompare(b.path, "pt"));

  return (
    <InventoryProvider
      value={{
        user: { id: session?.user.id ?? "", name: session?.user.name ?? "", email: session?.user.email ?? "" },
        who,
        actor,
        projects: refs.projects,
        departments: refs.departments,
        locations: opt(locs),
        categories: opt(cats),
      }}
    >
      <InventoryShell>{children}</InventoryShell>
    </InventoryProvider>
  );
}
