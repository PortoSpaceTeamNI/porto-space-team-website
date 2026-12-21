import NextLink from "next/link";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/shared/logo";
import { SOCIAL_LINKS } from "@/lib/social";
import { NAV } from "./header";

export async function Footer() {
  const t = await getTranslations("common");
  const year = new Date().getFullYear();
  return (
    <footer className="mt-24 border-t">
      <div className="container-pst grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-4">
          <Logo />
          <p className="max-w-xs text-sm text-muted-foreground">{t("footer.tagline")}</p>
          <p className="max-w-xs font-mono text-xs uppercase tracking-wider text-muted-foreground/80">{t("footer.slogan")}</p>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label={t("footer.follow")}>
            {SOCIAL_LINKS.map((s) => (
              <li key={s.key}>
                <a href={s.href} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground">
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="eyebrow mb-4">{t("footer.explore")}</p>
          <ul className="space-y-2.5 text-sm">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="text-muted-foreground hover:text-foreground">
                  {t(`nav.${n.key}`)}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/newsletter" className="text-muted-foreground hover:text-foreground">
                {t("nav.newsletter")}
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="eyebrow mb-4">{t("footer.legal")}</p>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link href="/privacy" className="text-muted-foreground hover:text-foreground">
                {t("footer.privacy")}
              </Link>
            </li>
            <li>
              <Link href="/terms" className="text-muted-foreground hover:text-foreground">
                {t("footer.terms")}
              </Link>
            </li>
            <li>
              <NextLink href="/admin/sign-in" className="text-muted-foreground hover:text-foreground">
                {t("footer.teamArea")}
              </NextLink>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t">
        <div className="container-pst flex flex-col gap-2 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-xs text-muted-foreground sm:flex-row sm:justify-between">
          <span>© {year} Porto Space Team</span>
          <span className="font-mono">FEUP · Universidade do Porto</span>
        </div>
      </div>
    </footer>
  );
}
