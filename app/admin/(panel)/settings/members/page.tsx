import { MEMBER_ACCESS_DEFAULT, MEMBER_MODULES, type MemberAccess } from "@/lib/authz";
import { getMemberAccess } from "@/lib/member-access";
import { PageHeader } from "../../../_components/page-header";
import { requirePage } from "../../../_lib/guard";
import { MemberAccessForm } from "./form";

export const dynamic = "force-dynamic";

export default async function MemberAccessPage() {
  await requirePage("users:manage");
  const saved = await getMemberAccess();
  const initial = Object.fromEntries(MEMBER_MODULES.map((m) => [m.key, saved[m.key] ?? MEMBER_ACCESS_DEFAULT[m.key]])) as MemberAccess;
  return (
    <>
      <PageHeader title="Acesso dos membros" description="Escolhe, por módulo, o que o role Membro vê: escondido, só ver (sem editar) ou ver e editar. Aplica-se a todos os membros de imediato." />
      <MemberAccessForm initial={initial} modules={MEMBER_MODULES.map((m) => ({ key: m.key, label: m.label, description: m.description, levels: m.levels }))} />
    </>
  );
}
