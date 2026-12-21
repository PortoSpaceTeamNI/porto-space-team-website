import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db, schema } from "@/db";
import { getSession } from "@/lib/session";
import { can } from "@/lib/authz";
import { ContactDetail } from "./contact-detail";

export const metadata = { title: "Contacto" };

export default async function ContactPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || !can(session.role, "contacts:read")) notFound();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [c] = await db.select().from(schema.contact).where(eq(schema.contact.id, id)).limit(1);
  if (!c) notFound();

  return (
    <>
      <Link href="/admin/contacts" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Contactos
      </Link>
      <ContactDetail
        canWrite={can(session.role, "contacts:write")}
        c={{
          id: c.id,
          ticket: c.ticket,
          name: c.name,
          email: c.email,
          subject: c.subject,
          message: c.message,
          status: c.status,
          archived: !!c.archivedAt,
          createdAt: c.createdAt.toISOString(),
        }}
      />
    </>
  );
}
