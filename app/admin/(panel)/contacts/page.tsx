import { notFound } from "next/navigation";
import { and, desc, isNotNull, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSession } from "@/lib/session";
import { can } from "@/lib/authz";
import { PageHeader } from "../../_components/page-header";
import { ContactsView, type ContactRow } from "./contacts-view";

export const metadata = { title: "Contactos" };

export default async function ContactsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const session = await getSession();
  if (!session || !can(session.role, "contacts:read")) notFound();
  const archived = (await searchParams).tab === "archive";

  const rows = await db
    .select()
    .from(schema.contact)
    .where(and(archived ? isNotNull(schema.contact.archivedAt) : isNull(schema.contact.archivedAt)))
    .orderBy(desc(schema.contact.createdAt))
    .limit(500);

  const contacts: ContactRow[] = rows.map((c) => ({
    id: c.id,
    ticket: c.ticket,
    name: c.name,
    email: c.email,
    subject: c.subject,
    message: c.message,
    status: c.status,
    createdAt: c.createdAt.toISOString(),
  }));

  return (
    <>
      <PageHeader title="Contactos" description="Mensagens enviadas pelo formulário do site." />
      <ContactsView rows={contacts} tab={archived ? "archive" : "active"} canWrite={can(session.role, "contacts:write")} />
    </>
  );
}
