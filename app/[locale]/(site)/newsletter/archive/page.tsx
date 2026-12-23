import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

/** O arquivo foi integrado na página da newsletter (todas as edições, por ano letivo). */
export default async function NewsletterArchiveRedirect({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  redirect({ href: "/newsletter", locale });
}
