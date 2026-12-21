import { Eye } from "lucide-react";

/**
 * Modo "só ver": mostra o conteúdo mas não deixa interagir (inert).
 * As ações do servidor continuam protegidas por permissão; isto é só a camada visual.
 * Uso: <ReadOnly enabled={!can(role, "content:write")}>…</ReadOnly>
 */
export function ReadOnly({ enabled, children }: { enabled: boolean; children: React.ReactNode }) {
  if (!enabled) return <>{children}</>;
  return (
    <>
      <div role="note" className="mb-4 flex items-center gap-2 rounded-xl border bg-muted/50 px-4 py-2.5 text-sm text-muted-foreground">
        <Eye className="size-4 shrink-0" /> Só podes ver esta página. Para alterar, pede a um Admin.
      </div>
      <div inert className="select-text opacity-90">
        {children}
      </div>
    </>
  );
}
