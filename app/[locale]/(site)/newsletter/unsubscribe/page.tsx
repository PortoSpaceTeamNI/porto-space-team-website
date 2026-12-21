import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";
import { UnsubscribeCard } from "./unsubscribe-card";

type Props = {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ token?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "newsletter" });
  return pageMetadata({ locale, path: "/newsletter/unsubscribe", title: t("meta.unsubscribeTitle"), description: t("meta.description"), noindex: true });
}

export default async function UnsubscribePage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { token } = await searchParams;
  const value = Array.isArray(token) ? token[0] : token;

  return (
    <section className="container-pst py-24 sm:py-32">
      <UnsubscribeCard token={value || null} />
    </section>
  );
}
