import Link from "next/link";
import { cn } from "@/lib/utils";
import { requirePage } from "../../../_lib/guard";
import { PageHeader } from "../../../_components/page-header";
import { getCompanies, getPartnerConfig, getProjectCards } from "../data";
import { QuickActions } from "../quick-actions";
import { PipelineBoard } from "./board";
import { ProjectBoard } from "./project-board";

export const metadata = { title: "Dashboard · Pipeline" };

export default async function PipelinePage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  await requirePage("partnerships:read");
  const [{ project }, config] = await Promise.all([searchParams, getPartnerConfig()]);
  const current = config.projects.find((p) => p.id === project) ?? null;
  const tabs = [{ id: null as string | null, nome: "Todas as empresas" }, ...config.projects];
  return (
    <>
      <PageHeader
        title="Pipeline"
        description={current ? `Arrasta para mudar a fase de cada apoio em ${current.nome}. A mudança fica no histórico da empresa.` : "Visão geral: cada empresa aparece na fase do seu apoio mais avançado. Para mudar fases, escolhe um projeto."}
        actions={<QuickActions />}
      />
      <nav aria-label="Projeto" className="mb-4 flex flex-wrap gap-1.5">
        {tabs.map((t) => {
          const active = (current?.id ?? null) === t.id;
          return (
            <Link
              key={t.id ?? "all"}
              href={t.id ? `/admin/partnerships/pipeline?project=${encodeURIComponent(t.id)}` : "/admin/partnerships/pipeline"}
              aria-current={active ? "page" : undefined}
              className={cn("rounded-full border px-3 py-1.5 text-sm transition-colors", active ? "border-primary bg-primary/10 font-medium text-primary" : "text-muted-foreground hover:bg-muted")}
            >
              {t.nome}
            </Link>
          );
        })}
      </nav>
      {current ? <ProjectBoard key={current.id} items={await getProjectCards(current.id)} /> : <PipelineBoard items={await getCompanies()} />}
    </>
  );
}
