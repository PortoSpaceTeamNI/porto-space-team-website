import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { can } from "@/lib/authz";
import { PageHeader, EmptyState } from "../../../_components/page-header";
import { requirePage } from "../../../_lib/guard";
import { KIND_LABEL, eur } from "../constants";
import { getCompanies, getUsers } from "../data";

export const metadata = { title: "Dashboard · Marketing" };

export default async function MarketingPage() {
  const session = await requirePage("partnerships:read");
  const [companies, users] = await Promise.all([getCompanies(), getUsers()]);
  const list = companies.filter((c) => c.stage === "confirmed");
  const total = list.reduce((a, c) => a + (c.valueCents ?? 0), 0);
  const name = (id: string | null) => users.find((u) => u.id === id)?.name ?? "—";
  return (
    <>
      <PageHeader
        title="Marketing"
        description="Parceiros confirmados, para preparar comunicação e publicar no site."
        actions={
          can(session.role, "content:write") ? (
            <Button asChild size="sm"><Link href="/admin/sponsors"><ExternalLink /> Publicar no site (Patrocinadores)</Link></Button>
          ) : undefined
        }
      />
      <div className="mb-4 flex gap-6 text-sm">
        <span><b className="tabular-nums">{list.length}</b> parceiros confirmados</span>
        <span>Valor total: <b className="tabular-nums">{eur(total)}</b></span>
      </div>
      {list.length === 0 ? (
        <EmptyState title="Ainda não há parceiros confirmados" description="Quando uma empresa passar a “Confirmado” no pipeline, aparece aqui." />
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow><TableHead>Parceiro</TableHead><TableHead>Contacto</TableHead><TableHead>Website</TableHead><TableHead>Responsável</TableHead><TableHead>Época</TableHead><TableHead className="text-right">Valor</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {list.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <Link href={`/admin/partnerships/companies/${c.id}`} className="font-medium hover:text-primary hover:underline">{c.name}</Link>
                    <p className="text-xs text-muted-foreground">{KIND_LABEL[c.kind as keyof typeof KIND_LABEL] ?? c.kind}</p>
                  </TableCell>
                  <TableCell className="text-sm">{c.contactName ?? "—"}{c.contactEmail && <p className="text-xs text-muted-foreground">{c.contactEmail}</p>}</TableCell>
                  <TableCell className="text-sm">{c.website ? <a href={c.website} target="_blank" rel="noreferrer" className="hover:underline">{c.website.replace(/^https?:\/\//, "")}</a> : "—"}</TableCell>
                  <TableCell className="text-sm">{c.ownerId ? name(c.ownerId) : (c.ownerName ?? (Array.from(new Set((c.supports ?? []).map((x) => x.ownerName).filter(Boolean))).join(", ") || "—"))}</TableCell>
                  <TableCell className="text-sm">{c.season ?? "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{eur(c.valueCents)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
