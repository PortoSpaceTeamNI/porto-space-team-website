import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Reveal } from "@/components/shared/reveal";
import { getDepartments, getFormFields, getRecruitmentOpen } from "@/lib/data";
import { MAX_CHOICES } from "@/lib/applications-shared";
import type { Locale } from "@/i18n/routing";
import { ApplyShell } from "./apply-shell";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "apply.meta" });
  return { title: t("title"), description: t("description") };
}

export default async function ApplyPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ ref?: string | string[] }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("apply");
  const sp = await searchParams;
  const ref = (Array.isArray(sp.ref) ? sp.ref[0] : sp.ref)?.slice(0, 40);

  const recruitmentOpen = await getRecruitmentOpen();
  const fields = (await getFormFields()).filter((f) => f.enabled);
  const departments = (await getDepartments())
    .filter((d) => d.open && d.visible)
    .map((d) => ({
      id: d.id,
      slug: d.slug,
      code: d.code,
      name: d.name[locale] ?? d.name.pt,
      description: d.description[locale] ?? d.description.pt,
      details: (d.applyDescription?.[locale] || d.applyDescription?.pt || "").trim(),
      requirements: d.applyRequirements.map((r) => (r[locale] || r.pt || "").trim()).filter(Boolean),
    }));

  return (
    <section className="relative overflow-hidden">
      <div className="bg-grid pointer-events-none absolute inset-0 -z-10" />
      <div className="bg-glow pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px]" />
      <div className="container-pst pb-24 pt-14 sm:pt-20">
        <Reveal className="mx-auto mb-10 max-w-2xl text-center">
          <p className="eyebrow">{t("hero.eyebrow")}</p>
          <h1 className="text-balance mt-3 text-4xl font-semibold tracking-tighter sm:text-5xl">{t("hero.title")}</h1>
          <p className="text-pretty mt-4 text-muted-foreground">{t("hero.subtitle", { max: MAX_CHOICES })}</p>
        </Reveal>
        {!recruitmentOpen && !ref ? (
          <div className="surface mx-auto max-w-xl p-8 text-center">
            <h2 className="text-xl font-semibold tracking-tight">{t("errors.closed")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{t("closedHint")}</p>
          </div>
        ) : (
        <ApplyShell locale={locale} fields={fields} departments={departments} initialRef={ref} />
        )}
      </div>
    </section>
  );
}
