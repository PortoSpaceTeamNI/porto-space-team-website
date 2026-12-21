import Image from "next/image";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/shared/reveal";
import { getProject, getProjects } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale; slug: string }> };

export const revalidate = 3600;
export const dynamicParams = true;

export async function generateStaticParams() {
  try {
    const projects = await getProjects();
    return routing.locales.flatMap((locale) => projects.map((p) => ({ locale, slug: p.slug })));
  } catch {
    // sem BD no build: as páginas são geradas on-demand
    return [];
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const [project, t] = await Promise.all([getProject(slug), getTranslations({ locale, namespace: "projects" })]);
  if (!project) return { title: t("meta.notFoundTitle") };
  return pageMetadata({
    locale,
    path: `/projects/${slug}`,
    title: project.name,
    description: project.tagline[locale],
    image: project.coverUrl,
  });
}

const isVideo = (u: string) => /\.(mp4|webm|mov)(\?|$)/i.test(u);

export default async function ProjectPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const [project, t, all] = await Promise.all([getProject(slug), getTranslations("projects"), getProjects()]);
  if (!project) notFound();
  const others = all.filter((p) => p.id !== project.id).slice(0, 2);

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden border-b">
        <div className="bg-grid pointer-events-none absolute inset-0 -z-10" />
        <div className="bg-glow pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px]" />
        <div className="container-pst pb-12 pt-10 sm:pb-16 sm:pt-14">
          <Reveal>
            <Link href="/projects" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
              <ArrowLeft className="size-4" aria-hidden /> {t("detail.back")}
            </Link>
          </Reveal>
          <Reveal delay={0.05}>
            <h1 className="text-balance mt-6 text-4xl font-semibold leading-[1.05] tracking-tighter sm:text-6xl">{project.name}</h1>
            <p className="text-pretty mt-4 max-w-2xl text-lg text-muted-foreground">{project.tagline[locale]}</p>
          </Reveal>
          {project.coverUrl && (
            <Reveal delay={0.1} className="mt-10">
              <div className="relative aspect-[16/9] overflow-hidden rounded-[2rem] border bg-muted">
                <Image src={project.coverUrl} alt={project.name} fill priority sizes="(min-width:1152px) 1088px, 94vw" className="object-cover" />
              </div>
            </Reveal>
          )}
        </div>
      </section>

      {/* DESCRIÇÃO + STATS */}
      <section className="container-pst py-16 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:gap-20">
          <Reveal>
            <p className="eyebrow">{t("detail.about")}</p>
            <div className="mt-4 space-y-5 text-lg text-muted-foreground">
              {project.description[locale]
                .split(/\n{2,}/)
                .filter(Boolean)
                .map((para, i) => (
                  <p key={i} className={i === 0 ? "text-foreground" : undefined}>
                    {para}
                  </p>
                ))}
            </div>
          </Reveal>
          {project.stats.length > 0 && (
            <Reveal delay={0.08}>
              <p className="eyebrow">{t("detail.stats")}</p>
              <dl className="mt-4 grid grid-cols-2 gap-3">
                {project.stats.map((s, i) => (
                  <div key={i} className="surface p-5">
                    <dd className="text-3xl font-semibold tracking-tight">{s.value}</dd>
                    <dt className="mt-1 text-sm text-muted-foreground">{s.label[locale]}</dt>
                  </div>
                ))}
              </dl>
            </Reveal>
          )}
        </div>
      </section>

      {/* GALERIA */}
      {project.gallery.length > 0 && (
        <section className="border-y bg-muted/40 py-16 sm:py-20">
          <div className="container-pst">
            <Reveal>
              <p className="eyebrow">{t("detail.gallery")}</p>
            </Reveal>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {project.gallery.map((g, i) => (
                <li key={g.url + i}>
                  <Reveal delay={Math.min(i, 5) * 0.04}>
                    <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border bg-muted">
                      {g.type === "video" || isVideo(g.url) ? (
                        <video src={g.url} controls preload="metadata" playsInline aria-label={g.alt[locale] || t("detail.video")} className="size-full object-cover" />
                      ) : (
                        <Image
                          src={g.url}
                          alt={g.alt[locale] || t("detail.imageAlt", { name: project.name, n: i + 1 })}
                          fill
                          sizes="(min-width:1024px) 352px, (min-width:640px) 46vw, 94vw"
                          className="object-cover"
                        />
                      )}
                    </div>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* OUTROS + CTA */}
      <section className="container-pst py-16 sm:py-20">
        {others.length > 0 && (
          <div className="mb-16">
            <h2 className="text-2xl font-semibold tracking-tight">{t("detail.more")}</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {others.map((p) => (
                <Link key={p.id} href={`/projects/${p.slug}`} className="surface group flex items-center justify-between gap-4 p-5 transition-colors hover:border-primary/40">
                  <div className="min-w-0">
                    <p className="font-medium">{p.name}</p>
                    <p className="truncate text-sm text-muted-foreground">{p.tagline[locale]}</p>
                  </div>
                  <ArrowRight className="size-4 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden />
                </Link>
              ))}
            </div>
          </div>
        )}
        <Reveal>
          <div className="relative overflow-hidden rounded-[2rem] bg-foreground px-6 py-12 text-background sm:px-12">
            <div className="pointer-events-none absolute -right-20 -top-20 size-72 rounded-full bg-primary/50 blur-[100px]" />
            <h2 className="relative text-balance max-w-xl text-3xl font-semibold tracking-tight">{t("detail.cta")}</h2>
            <p className="relative mt-3 text-background/70">{t("detail.ctaBody")}</p>
            <Button asChild size="lg" className="relative mt-6">
              <Link href="/apply">{t("detail.ctaButton")}</Link>
            </Button>
          </div>
        </Reveal>
      </section>
    </>
  );
}
