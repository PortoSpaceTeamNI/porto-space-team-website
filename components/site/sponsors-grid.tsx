import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { SponsorLogo } from "@/components/site/sponsor-logo";

type Loc = { en: string; pt: string };
export type GridSponsor = {
  id: string;
  name: string;
  url: string | null;
  logoLight: string;
  logoDark: string | null;
  description: Loc | null;
};
export type GridGroup = { id: string; name: Loc; tier: number; sponsors: GridSponsor[] };

/** Classes por escalão (1 = maior). Usa container queries para funcionar igual no site e na pré-visualização do admin. */
/** Título de cada escalão: o maior escalão tem mais destaque. */
const HEADINGS = {
  1: "text-4xl sm:text-5xl text-primary",
  2: "text-3xl sm:text-4xl",
  3: "text-2xl sm:text-3xl",
  4: "text-xl sm:text-2xl",
} as const;

/** Escalões metálicos: título com a cor do metal (ouro, prata, bronze), em gradiente. Reconhece pelo nome PT/EN. */
const METALS = [
  { re: /ouro|gold/i, cls: "from-[#c99a1b] to-[#8f6a0a] dark:from-[#ffdf6b] dark:to-[#d9a520]" },
  { re: /prata|silver/i, cls: "from-[#9aa1ab] to-[#666d77] dark:from-[#f1f3f6] dark:to-[#a9b0ba]" },
  { re: /bronze/i, cls: "from-[#c27a3c] to-[#8a4a1c] dark:from-[#e8a468] dark:to-[#b8692b]" },
];
function metalClass(name: string) {
  const m = METALS.find((x) => x.re.test(name));
  return m ? `bg-gradient-to-b bg-clip-text text-transparent ${m.cls}` : null;
}

const TIERS = {
  1: { item: "w-full @2xl:w-[calc((100%-1rem)/2)]", tile: "min-h-52 p-6 sm:p-8", logo: "h-24 @2xl:h-28" },
  2: { item: "w-full @md:w-[calc((100%-1rem)/2)] @2xl:w-[calc((100%-2rem)/3)]", tile: "min-h-36 px-16 py-5 @2xl:min-h-40 @2xl:px-18", logo: "h-20 @2xl:h-24" },
  3: { item: "w-[calc((100%-1rem)/2)] @lg:w-[calc((100%-2rem)/3)] @3xl:w-[calc((100%-3rem)/4)]", tile: "min-h-32 px-4 py-4 @2xl:px-6 @2xl:py-5", logo: "h-18 @2xl:h-22" },
  4: { item: "w-[calc((100%-1rem)/2)] @lg:w-[calc((100%-2rem)/3)] @3xl:w-[calc((100%-4rem)/5)]", tile: "min-h-24 px-4 py-3 @2xl:px-5 @2xl:py-4", logo: "h-14 @2xl:h-18" },
} as const;

export function tierOf(tier: number): 1 | 2 | 3 | 4 {
  return Math.min(4, Math.max(1, Math.round(tier) || 1)) as 1 | 2 | 3 | 4;
}

function Tile({
  sponsor,
  tier,
  locale,
  visitLabel,
  interactive,
}: {
  sponsor: GridSponsor;
  tier: 1 | 2 | 3 | 4;
  locale: "pt" | "en";
  visitLabel: (name: string) => string;
  interactive: boolean;
}) {
  const cfg = TIERS[tier];
  const description = tier <= 2 ? sponsor.description?.[locale]?.trim() : "";
  const linked = interactive && !!sponsor.url;
  const body = (
    <>
      <div className={cn("w-full", cfg.logo)}>
        <SponsorLogo name={sponsor.name} light={sponsor.logoLight} dark={sponsor.logoDark} />
      </div>
      {description && <p className="mt-3 max-w-prose text-center text-sm opacity-70">{description}</p>}
    </>
  );
  const cls = cn(
    "flex flex-col items-center justify-center rounded-2xl border bg-white text-center text-zinc-900 shadow-sm shadow-black/[0.03] transition-all duration-300",
    // fundo branco também no modo escuro, exceto quando o logótipo tem versão própria para escuro
    sponsor.logoDark ? "dark:bg-card dark:text-foreground" : "dark:border-transparent",
    cfg.tile,
    linked && "hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl hover:shadow-primary/10 [&_img]:transition-transform [&_img]:duration-300 hover:[&_img]:scale-[1.03]",
  );
  if (!linked) {
    return (
      <div className={cls} title={sponsor.name}>
        {body}
      </div>
    );
  }
  return (
    <a
      href={sponsor.url!}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={visitLabel(sponsor.name)}
      className={cn(cls, "group relative focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary")}
    >
      {body}
      <ArrowUpRight
        className="absolute right-3 top-3 size-4 opacity-0 transition-opacity group-hover:opacity-50 group-focus-visible:opacity-50"
        aria-hidden
      />
    </a>
  );
}

/** Layout público dos patrocinadores, partilhado pelo site e pela pré-visualização do admin. */
export function SponsorsGrid({
  groups,
  locale,
  visitLabel,
  interactive = true,
  className,
}: {
  groups: GridGroup[];
  locale: "pt" | "en";
  visitLabel: (name: string) => string;
  interactive?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("@container space-y-16", className)}>
      {groups.map((g) => {
        const tier = tierOf(g.tier);
        return (
          <section key={g.id} aria-labelledby={`cat-${g.id}`}>
            <div className="flex items-center gap-4">
              <span className="h-px flex-1 bg-border" aria-hidden />
              <h2 id={`cat-${g.id}`} className={cn("shrink-0 text-center font-semibold uppercase tracking-tight", metalClass(`${g.name.pt} ${g.name.en}`) ? `${HEADINGS[tier].replace("text-primary", "")} font-black ${metalClass(`${g.name.pt} ${g.name.en}`)}` : HEADINGS[tier])}>
                {g.name[locale] || g.name.pt}
              </h2>
              <span className="h-px flex-1 bg-border" aria-hidden />
            </div>
            <ul className="mt-7 flex flex-wrap items-start justify-center gap-x-4 gap-y-6">
              {g.sponsors.map((s) => (
                <li key={s.id} className={cn("min-w-0", TIERS[tier].item)}>
                  <Tile sponsor={s} tier={tier} locale={locale} visitLabel={visitLabel} interactive={interactive} />
                  {/* nome por baixo do cartão: há logótipos que são só um símbolo */}
                  <p className={cn("mt-2 px-1 text-center font-medium leading-snug text-balance text-muted-foreground", tier === 1 ? "text-base" : tier <= 3 ? "text-sm" : "text-xs @2xl:text-sm")}>{s.name}</p>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
