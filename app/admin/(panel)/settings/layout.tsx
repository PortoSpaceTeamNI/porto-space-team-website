import { CONTENT_PAGES } from "@/lib/site-content-pages";
import { SettingsNav } from "./settings-nav";

const ITEMS = [
  { href: "/admin/settings", label: "Geral e acessos" },
  { href: "/admin/settings/brand", label: "Marca e contactos" },
  { href: "/admin/timeline", label: "História (cronologia)" },
  ...CONTENT_PAGES.map((p) => ({ href: `/admin/settings/texts/${p.slug}`, label: p.title })),
];

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SettingsNav items={ITEMS} />
      {children}
    </>
  );
}
