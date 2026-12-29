import { redirect } from "next/navigation";
import { ROLE_LABELS } from "@/lib/authz";
import { projectCodeOfSlug } from "@/lib/inventory/ownership";
import { getMeta, getMyDepartmentIds } from "@/lib/inventory/queries";
import { inventoryCan } from "@/lib/inventory/gate";
import { pageGuard } from "../_components/part-b/guard";
import { PageHead } from "../_components/part-b/page-head";
import { ProfileForm, type DeptGroup } from "../_components/part-b/profile-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "O meu perfil · Inventário" };

export default async function ProfilePage() {
  const { who, userId, name, email } = await pageGuard("inventory:read");
  if (who === "viewer") redirect("/inventory/sign-in?next=/inventory/profile");
  const mayEdit = inventoryCan(who, "inventory:edit");
  const [meta, mine] = await Promise.all([getMeta(), getMyDepartmentIds(userId)]);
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
  const roleLabel = ROLE_LABELS[who].label;
  return (
    <>
      <PageHead eyebrow="Inventário" title="O meu perfil" description={mayEdit ? "Os departamentos a que pertences definem o que podes editar: o que é de um departamento só os seus membros (e os admins) alteram; o que é da equipa, qualquer pessoa." : ROLE_LABELS[who].description} />
      <dl className="surface mb-6 grid gap-3 p-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted-foreground">Nome</dt>
          <dd className="text-sm font-medium">{name}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Função</dt>
          <dd className="text-sm font-medium">{roleLabel}</dd>
        </div>
        {email && (
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted-foreground">Email</dt>
            <dd className="text-sm font-medium">{email}</dd>
          </div>
        )}
      </dl>
      {mayEdit && <ProfileForm groups={groups.filter((g) => g.departments.length > 0)} initial={mine} />}
    </>
  );
}
