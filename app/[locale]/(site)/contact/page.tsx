import type { Metadata } from "next";
import { Clock, Mail, MapPin } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { Reveal } from "@/components/shared/reveal";
import { PageHero } from "@/components/site/page-hero";
import { pageMetadata } from "@/lib/seo";
import { SocialIcons } from "@/components/site/social-icons";
import { getBrand } from "@/lib/data";
import { ContactForm } from "./contact-form";

type Props = { params: Promise<{ locale: Locale }> };


export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "contact" });
  return pageMetadata({ locale, path: "/contact", title: t("meta.title"), description: t("meta.description") });
}

export default async function ContactPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("contact");
  const brand = await getBrand();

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
                  <a href={`mailto:${brand.email}`} className="break-all font-medium hover:text-primary">
                    {brand.email}
                  </a>
                </div>
              </li>
              <li className="surface flex items-start gap-4 p-5">
                <MapPin className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                <div>
                  <p className="text-sm text-muted-foreground">{t("side.location")}</p>
                  <a href={brand.maps} target="_blank" rel="noopener noreferrer" className="font-medium hover:text-primary">
                    {t("side.locationValue")}
                  </a>
                  <p className="text-xs text-muted-foreground">FEUP · Universidade do Porto</p>
                </div>
              </li>
              <li className="surface p-5">
                <p className="text-sm text-muted-foreground">{t("side.follow")}</p>
                <SocialIcons className="mt-3" size="lg" />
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
