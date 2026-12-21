import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getBrand } from "@/lib/data";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "./theme-toggle";
import { LocaleSwitcher } from "./locale-switcher";
import { MobileMenu } from "./mobile-menu";
import { NavLinks } from "./nav-links";

export const NAV = [
  { href: "/about", key: "about" },
  { href: "/projects", key: "projects" },
  { href: "/competitions", key: "competitions" },
  { href: "/events", key: "events" },
  { href: "/sponsors", key: "sponsors" },
  { href: "/newsletter", key: "newsletter" },
  { href: "/contact", key: "contact" },
] as const;

export async function Header() {
  const t = await getTranslations("common");
  const brand = await getBrand();
  const items = NAV.map((n) => ({ href: n.href, label: t(`nav.${n.key}`) }));
  return (
    <header className="sticky top-0 z-40 border-b bg-background/75 backdrop-blur-xl">
      <div className="container-pst flex h-16 items-center justify-between gap-4">
        <Link href="/" aria-label="Porto Space Team" className="shrink-0">
          <Logo src={brand.logo} />
        </Link>
        <NavLinks items={items} />
        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-2 sm:flex">
            <LocaleSwitcher />
            <ThemeToggle label={t("theme")} />
          </div>
          <Button asChild size="sm" className="hidden sm:inline-flex">
            <Link href="/apply">{t("nav.apply")}</Link>
          </Button>
          <MobileMenu items={items} applyLabel={t("nav.apply")} themeLabel={t("theme")} />
        </div>
      </div>
    </header>
  );
}
