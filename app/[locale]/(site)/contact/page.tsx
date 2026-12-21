import type { Metadata } from "next";
import { Clock, Mail, MapPin } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { Reveal } from "@/components/shared/reveal";
import { PageHero } from "@/components/site/page-hero";
import { pageMetadata } from "@/lib/seo";
import { SOCIAL, SOCIAL_LINKS } from "@/lib/social";
import { ContactForm } from "./contact-form";

type Props = { params: Promise<{ locale: Locale }> };

const CONTACT_EMAIL = "geral@portospaceteam.pt";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "contact" });
  return pageMetadata({ locale, path: "/contact", title: t("meta.title"), description: t("meta.description") });
}

export default async function ContactPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("contact");

  return (
    <>
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} description={t("hero.description")} />
      <section className="container-pst py-16 sm:py-20">
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
          <Reveal>
            <ul className="space-y-4">
              <li className="surface flex items-start gap-4 p-5">
                <Mail className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                <div className="min-w-0">
                  <p className="text-sm text-muted-foreground">{t("side.email")}</p>
                  <a href={`mailto:${CONTACT_EMAIL}`} className="break-all font-medium hover:text-primary">
                    {CONTACT_EMAIL}
                  </a>
                </div>
              </li>
              <li className="surface flex items-start gap-4 p-5">
                <MapPin className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                <div>
                  <p className="text-sm text-muted-foreground">{t("side.location")}</p>
                  <a href={SOCIAL.maps} target="_blank" rel="noopener noreferrer" className="font-medium hover:text-primary">
                    {t("side.locationValue")}
                  </a>
                  <p className="text-xs text-muted-foreground">FEUP · Universidade do Porto</p>
                </div>
              </li>
              <li className="surface p-5">
                <p className="text-sm text-muted-foreground">{t("side.follow")}</p>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 font-medium">
                  {SOCIAL_LINKS.map((s) => (
                    <a key={s.key} href={s.href} target="_blank" rel="noopener noreferrer" className="hover:text-primary">
                      {s.label}
                    </a>
                  ))}
                </div>
              </li>
              <li className="surface flex items-start gap-4 p-5">
                <Clock className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                <p className="text-sm text-muted-foreground">{t("side.response")}</p>
              </li>
            </ul>
          </Reveal>
          <Reveal delay={0.08}>
            <ContactForm />
          </Reveal>
        </div>
      </section>
    </>
  );
}
