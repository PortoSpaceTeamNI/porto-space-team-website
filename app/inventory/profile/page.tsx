import { ROLE_LABELS } from "@/lib/authz";
import { projectCodeOfSlug } from "@/lib/inventory/ownership";
import { getMeta, getMyDepartmentIds } from "@/lib/inventory/queries";
import { getSession } from "@/lib/session";
import { pageGuard } from "../_components/part-b/guard";
import { PageHead } from "../_components/part-b/page-head";
import { ProfileForm, type DeptGroup } from "../_components/part-b/profile-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "O meu perfil · Inventário" };

export default async function ProfilePage() {
  const { userId, name, role } = await pageGuard("inventory:read");
  const [meta, mine, session] = await Promise.all([getMeta(), getMyDepartmentIds(userId), getSession()]);
  const groups: DeptGroup[] = [
    { title: "INVICTUS", departments: [] },
    { title: "ICARUS", departments: [] },
    { title: "Outros departamentos", departments: [] },
  ];
  for (const d of meta.departments) {
    const code = projectCodeOfSlug(d.slug);
    const g = code === "INVICTUS" ? groups[0] : code === "ICARUS" ? groups[1] : groups[2];
    // dentro de um projeto o prefixo "INVICTUS - " é redundante
    g.departments.push({ id: d.id, name: code ? d.name.replace(new RegExp(`^${code}\\s*[-–/:]\\s*`, "i"), "") : d.name });
  }
  const roleLabel = role ? (ROLE_LABELS[role]?.label ?? role) : "—";
  return (
    <>
      <PageHead eyebrow="Inventário" title="O meu perfil" description="Os departamentos a que pertences definem o que podes editar: o que é de um departamento só os seus membros (e os admins) alteram; o que é da equipa, qualquer pessoa." />
      <dl className="surface mb-6 grid gap-3 p-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted-foreground">Nome</dt>
          <dd className="text-sm font-medium">{name}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Função</dt>
          <dd className="text-sm font-medium">{roleLabel}</dd>
        </div>
        {session?.user.email && (
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted-foreground">Email</dt>
            <dd className="text-sm font-medium">{session.user.email}</dd>
          </div>
        )}
      </dl>
      <ProfileForm groups={groups.filter((g) => g.departments.length > 0)} initial={mine} />
    </>
  );
}
