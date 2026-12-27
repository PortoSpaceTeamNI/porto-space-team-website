import "server-only";
import { unstable_cache as cache } from "next/cache";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { getSponsorYears } from "@/lib/sponsor-years";
import { db, schema } from "@/db";
import type { Localized } from "@/db/schema";
import { DEFAULT_CONTACT_EMAIL, SOCIAL } from "@/lib/social";
import { DEFAULT_FIELDS, type FormFieldDTO } from "@/lib/form-fields";

/** Tags de cache. As server actions do admin invalidam-nas (ver lib/refresh.ts). */
export const TAGS = {
  departments: "departments",
  projects: "projects",
  sponsors: "sponsors",
  timeline: "timeline",
  team: "team",
  competitions: "competitions",
  events: "events",
  settings: "settings",
  formFields: "form-fields",
} as const;

const HOUR = 3600;
/** Muda quando o conteúdo é alterado diretamente na BD (import/seed), para ignorar cache antigo. */
const V = "v30";

export const getDepartments = cache(
  async () =>
    db.select().from(schema.department).where(eq(schema.department.visible, true)).orderBy(asc(schema.department.position)),
  ["departments", V],
  { tags: [TAGS.departments], revalidate: HOUR },
);

export const getProjects = cache(
  async () =>
    db.select().from(schema.project).where(eq(schema.project.visible, true)).orderBy(asc(schema.project.position)),
  ["projects", V],
  { tags: [TAGS.projects], revalidate: HOUR },
);

export const getProject = (slug: string) =>
  cache(
    async () => {
      const [row] = await db.select().from(schema.project).where(eq(schema.project.slug, slug)).limit(1);
      return row && row.visible ? row : null;
    },
    ["project", slug, V],
    { tags: [TAGS.projects], revalidate: HOUR },
  )();

/** Patrocinadores do ano letivo que está à mostra no site. */
export const getSponsors = cache(
  async () => {
    const { active } = await getSponsorYears();
    const [categories, sponsors] = await Promise.all([
      db.select().from(schema.sponsorCategory).orderBy(asc(schema.sponsorCategory.position)),
      db.select().from(schema.sponsor).where(and(eq(schema.sponsor.visible, true), eq(schema.sponsor.year, active))).orderBy(asc(schema.sponsor.position)),
    ]);
    return categories
      .filter((c) => !c.hiddenYears.includes(active))
      .map((c) => ({ ...c, sponsors: sponsors.filter((s) => s.categoryId === c.id) }))
      .filter((c) => c.sponsors.length > 0);
  },
  ["sponsors", V],
  { tags: [TAGS.sponsors], revalidate: HOUR },
);

export const getTimeline = cache(
  async () => db.select().from(schema.timelineItem).orderBy(desc(schema.timelineItem.year), asc(schema.timelineItem.position)),
  ["timeline", V],
  { tags: [TAGS.timeline], revalidate: HOUR },
);

export const getTeam = cache(
  async () => db.select().from(schema.teamMember).where(eq(schema.teamMember.visible, true)).orderBy(asc(schema.teamMember.position)),
  ["team", V],
  { tags: [TAGS.team], revalidate: HOUR },
);

const cachedEvents = cache(
  async () =>
    db.select().from(schema.event).where(and(eq(schema.event.visible, true), isNull(schema.event.archivedAt))).orderBy(desc(schema.event.startsAt)),
  ["events", V],
  { tags: [TAGS.events], revalidate: HOUR },
);

type EventRow = typeof schema.event.$inferSelect;
/** A cache serializa as datas como texto: repô-las como Date. */
export const getEvents = async (): Promise<EventRow[]> =>
  (await cachedEvents()).map((e) => ({ ...e, startsAt: new Date(e.startsAt), endsAt: e.endsAt ? new Date(e.endsAt) : null, countdownAt: e.countdownAt ? new Date(e.countdownAt) : null, archivedAt: e.archivedAt ? new Date(e.archivedAt) : null }));

const cachedCompetitions = cache(
  async () =>
    db.select().from(schema.competition).where(and(eq(schema.competition.visible, true), isNull(schema.competition.archivedAt))).orderBy(desc(schema.competition.startsAt)),
  ["competitions", V],
  { tags: [TAGS.competitions], revalidate: HOUR },
);

/** Próxima competição COM contador ligado (countdown da home): a de data de contagem mais próxima. A data é guardada como ISO para serializar na cache. */
const cachedNextCompetition = cache(
  async () => {
    const [row] = await db
      .select()
      .from(schema.competition)
      .where(and(eq(schema.competition.visible, true), isNull(schema.competition.archivedAt)))
      .orderBy(asc(schema.competition.startsAt))
      .then((rows) => rows.filter((r) => r.countdownAt && r.countdownAt >= new Date()).sort((a, b) => +a.countdownAt! - +b.countdownAt!));
    return row ?? null;
  },
  ["next-competition", V],
  { tags: [TAGS.competitions], revalidate: 600 },
);

/**
 * `unstable_cache` serializa em JSON: as datas voltam como string.
 * Reidratamos para Date para o resto da app poder confiar nos tipos.
 */
type Competition = typeof schema.competition.$inferSelect;
const revive = (r: Competition): Competition => ({
  ...r,
  startsAt: new Date(r.startsAt),
  endsAt: r.endsAt ? new Date(r.endsAt) : null,
  countdownAt: r.countdownAt ? new Date(r.countdownAt) : null,
});
export const getCompetitions = async () => (await cachedCompetitions()).map(revive);
export const getNextCompetition = async () => {
  const row = await cachedNextCompetition();
  return row ? revive(row) : null;
};

export type ProjectSection = {
  hero?: { url: string; alt: Localized };
  teams: { name: Localized; /** sigla do departamento (ex.: "TTC"), mostrada a vermelho */ code?: string; text: Localized; bullets: Localized[]; images: string[] }[];
  upcoming?: { title: Localized; eyebrow: Localized; body: Localized; image?: string; alt?: Localized };
};
/** Equipas/departamentos de cada projeto (site_setting "project_sections", por slug). */
export const getProjectSections = cache(
  async (): Promise<Record<string, ProjectSection>> => {
    const [row] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, "project_sections")).limit(1);
    return (row?.value as Record<string, ProjectSection>) ?? {};
  },
  ["project-sections", V],
  { tags: [TAGS.projects], revalidate: HOUR },
);

export type SiteStats = { founded: number; members: number; projects: number };
export const getSiteStats = cache(
  async (): Promise<SiteStats> => {
    const [row] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, "stats")).limit(1);
    return (row?.value as SiteStats) ?? { founded: 2019, members: 60, projects: 3 };
  },
  ["site-stats", V],
  { tags: [TAGS.settings], revalidate: HOUR },
);


export type Brand = {
  logo: string | null;
  aboutPhoto: string | null;
  aboutBanner: string | null;
  email: string;
  instagram: string;
  facebook: string;
  linkedin: string;
  maps: string;
};
/** Logótipo, foto da equipa, email de contacto e ligações (site_setting "brand"), com os valores atuais por omissão. */
export const getBrand = cache(
  async (): Promise<Brand> => {
    const [row] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, "brand")).limit(1);
    const v = (row?.value ?? {}) as Partial<Brand>;
    return {
      logo: v.logo ?? null,
      aboutPhoto: v.aboutPhoto ?? null,
      aboutBanner: v.aboutBanner ?? null,
      email: v.email || DEFAULT_CONTACT_EMAIL,
      instagram: v.instagram || SOCIAL.instagram,
      facebook: v.facebook || SOCIAL.facebook,
      linkedin: v.linkedin || SOCIAL.linkedin,
      maps: v.maps || SOCIAL.maps,
    };
  },
  ["brand", V],
  { tags: [TAGS.settings], revalidate: HOUR },
);

export type HomeSettings = { heroImage: string | null; heroBadge: { pt: string; en: string } | null };
/** Foto e etiqueta do topo da home (site_setting "home"). Vazio → usa a foto/etiqueta por omissão. */
export const getHomeSettings = cache(
  async (): Promise<HomeSettings> => {
    const [row] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, "home")).limit(1);
    const v = (row?.value ?? {}) as Partial<HomeSettings>;
    return { heroImage: v.heroImage ?? null, heroBadge: v.heroBadge ?? null };
  },
  ["home-settings", V],
  { tags: [TAGS.settings], revalidate: HOUR },
);

/** Interruptor geral das candidaturas (site_setting "recruitment"). Por omissão: abertas. */
export const getRecruitmentOpen = cache(
  async (): Promise<boolean> => {
    const [row] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, "recruitment")).limit(1);
    return (row?.value as { open?: boolean } | undefined)?.open !== false;
  },
  ["recruitment-open", V],
  { tags: [TAGS.settings], revalidate: HOUR },
);

/** Campos do formulário de candidatura (inclui desativados; o público filtra com `activeFields`). */
export const getFormFields = cache(
  async (): Promise<FormFieldDTO[]> => {
    try {
      const rows = await db.select().from(schema.formField).orderBy(asc(schema.formField.position), asc(schema.formField.createdAt));
      return rows.length ? rows.map(toFormFieldDTO) : DEFAULT_FIELDS;
    } catch (e) {
      // migração ainda não aplicada: mantém o formulário original a funcionar
      console.error("[data] form_field indisponível, a usar defaults:", e);
      return DEFAULT_FIELDS;
    }
  },
  ["form-fields", V],
  { tags: [TAGS.formFields], revalidate: HOUR },
);

export const toFormFieldDTO = (r: typeof schema.formField.$inferSelect): FormFieldDTO => ({
  id: r.id,
  key: r.key,
  type: r.type,
  label: r.label,
  help: r.help,
  placeholder: r.placeholder,
  required: r.required,
  options: r.options,
  fileKind: r.fileKind,
  maxMb: r.maxMb,
  position: r.position,
  enabled: r.enabled,
  system: r.system,
});
