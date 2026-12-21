import { can } from "@/lib/authz";
import { CONTENT_PAGES } from "@/lib/site-content-pages";
import { getSession } from "@/lib/session";
import { SettingsNav } from "./settings-nav";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  const items = [
    { href: "/admin/settings", label: "Geral e acessos" },
    ...(can(session?.role, "users:manage") ? [{ href: "/admin/settings/members", label: "Acesso dos membros" }] : []),
    { href: "/admin/settings/brand", label: "Marca e contactos" },
    ...CONTENT_PAGES.map((p) => ({ href: `/admin/settings/texts/${p.slug}`, label: p.title })),
  ];
  return (
    <>
      <SettingsNav items={items} />
      {children}
    </>
  );
}
