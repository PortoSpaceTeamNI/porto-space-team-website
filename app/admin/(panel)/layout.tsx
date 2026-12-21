import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, count, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { auth } from "@/lib/auth";
import { can, canUseAdminPanel, ROLE_PERMISSIONS } from "@/lib/authz";
import { loadMemberAccess } from "@/lib/member-access";
import type { Role } from "@/db/schema";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AdminSidebar } from "../_components/sidebar";
import { AdminHeader } from "../_components/header";

export const metadata = { title: "Painel", robots: { index: false, follow: false } };

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/admin/sign-in");
  if (session.user.approvalStatus !== "APPROVED") redirect("/admin/pending");

  await loadMemberAccess();
  const role = session.user.role as Role;
  // quem só tem acesso ao inventário nunca vê o painel
  if (!canUseAdminPanel(role)) redirect("/inventory");
  const defaultOpen = (await cookies()).get("sidebar_state")?.value !== "false";

  const [apps, contacts] = await Promise.all([
    can(role, "applications:read")
      ? db
          .selectDistinct({ id: schema.applicationChoice.applicationId })
          .from(schema.applicationChoice)
          .innerJoin(schema.application, eq(schema.application.id, schema.applicationChoice.applicationId))
          .where(and(eq(schema.applicationChoice.status, "new"), isNull(schema.application.archivedAt)))
      : Promise.resolve([]),
    can(role, "contacts:read")
      ? db
          .select({ n: count() })
          .from(schema.contact)
          .where(and(eq(schema.contact.status, "new"), isNull(schema.contact.archivedAt)))
      : Promise.resolve([{ n: 0 }]),
  ]);

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <AdminSidebar role={role} permissions={ROLE_PERMISSIONS[role]} counts={{ applications: apps.length, contacts: contacts[0]?.n ?? 0 }} />
      <SidebarInset>
        <AdminHeader name={session.user.name} email={session.user.email} role={role} />
        <div className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
