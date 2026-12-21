import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db, schema } from "@/db";
import { getSession } from "@/lib/session";
import { can } from "@/lib/authz";
import { Badge } from "@/components/ui/badge";
import { ApplicationDetail, type DetailData } from "./application-detail";

export const metadata = { title: "Candidatura" };

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || !can(session.role, "applications:read")) notFound();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [app] = await db.select().from(schema.application).where(eq(schema.application.id, id)).limit(1);
  if (!app) notFound();

  const [choices, slots, emails, cycle, answers] = await Promise.all([
    db
      .select({ c: schema.applicationChoice, d: schema.department })
      .from(schema.applicationChoice)
      .innerJoin(schema.department, eq(schema.department.id, schema.applicationChoice.departmentId))
      .where(eq(schema.applicationChoice.applicationId, id))
      .orderBy(asc(schema.applicationChoice.preference)),
    db.select().from(schema.interviewSlot).where(eq(schema.interviewSlot.applicationId, id)),
    can(session.role, "emails:read")
      ? db.select().from(schema.emailLog).where(eq(schema.emailLog.applicationId, id)).orderBy(desc(schema.emailLog.createdAt))
      : Promise.resolve([]),
    app.cycleId
      ? db.select().from(schema.recruitmentCycle).where(eq(schema.recruitmentCycle.id, app.cycleId)).limit(1)
      : Promise.resolve([]),
    db.select().from(schema.applicationAnswer).where(eq(schema.applicationAnswer.applicationId, id)).orderBy(asc(schema.applicationAnswer.createdAt)),
  ]);

  const enc = (p: string) => `/admin/file/${p.split("/").map(encodeURIComponent).join("/")}`;
  const data: DetailData = {
    id: app.id,
    ref: app.ref,
    name: app.name,
    email: app.email,
    course: app.course,
    yearOfStudy: app.yearOfStudy,
    linkedin: app.linkedin,
    github: app.github,
    experience: app.experience,
    locale: app.locale,
    notes: app.notes ?? "",
    archived: !!app.archivedAt,
    createdAt: app.createdAt.toISOString(),
    cycle: cycle[0]?.name ?? null,
    cvUrl: app.cvPath ? enc(app.cvPath) : null,
    letterUrl: app.letterPath ? enc(app.letterPath) : null,
    answers: answers.map((a) => ({
      key: a.fieldKey,
      type: a.type,
      label: a.label.pt,
      value: a.value,
      fileName: a.fileName,
      fileSize: a.fileSize,
      fileUrl: a.filePath ? enc(a.filePath) : null,
    })),
    choices: choices.map(({ c, d }) => ({
      departmentId: d.id,
      name: d.name.pt,
      code: d.code,
      preference: c.preference,
      status: c.status,
      slot: slots.find((s) => s.departmentId === d.id)
        ? {
            startsAt: slots.find((s) => s.departmentId === d.id)!.startsAt.toISOString(),
            meetUrl: slots.find((s) => s.departmentId === d.id)!.meetUrl,
          }
        : null,
    })),
    emails: emails.map((e) => ({
      id: e.id,
      subject: e.subject,
      template: e.template,
      status: e.status,
      error: e.error,
      createdAt: e.createdAt.toISOString(),
    })),
  };

  return (
    <>
      <Link href="/admin/applications" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Candidaturas
      </Link>
      {data.archived && (
        <Badge variant="secondary" className="mb-3 block w-fit">
          Arquivada
        </Badge>
      )}
      <ApplicationDetail
        data={data}
        canWrite={can(session.role, "applications:write")}
        canDelete={can(session.role, "applications:delete")}
        canResend={can(session.role, "emails:read") && can(session.role, "applications:write")}
      />
    </>
  );
}
