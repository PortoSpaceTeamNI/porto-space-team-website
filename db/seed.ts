/**
 * Seed idempotente: `bun run db:seed` (ou `bunx tsx db/seed.ts`).
 * Faz upsert por slug/chave, por isso pode correr-se várias vezes sem duplicar.
 * Os textos são conteúdo de arranque: editem no admin depois.
 */
import "dotenv/config";
import { config } from "dotenv";
config({ path: ".env.local", override: false });

import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "./index";

type L = { en: string; pt: string };
const l = (pt: string, en: string): L => ({ pt, en });

/* ------------------------------------------------------------------ */
/* Departamentos                                                       */
/* ------------------------------------------------------------------ */

const departments: {
  slug: string;
  code: string;
  name: L;
  description: L;
  skills: L[];
}[] = [
  {
    slug: "avionics",
    code: "AVI",
    name: l("Aviónica", "Avionics"),
    description: l(
      "Eletrónica de bordo, sensores, telemetria e computador de voo do foguete e dos satélites.",
      "Onboard electronics, sensors, telemetry and the flight computer of our rockets and satellites.",
    ),
    skills: [l("Eletrónica e PCB", "Electronics and PCB design"), l("Sistemas embebidos (C/C++)", "Embedded systems (C/C++)"), l("Telemetria e rádio", "Telemetry and radio")],
  },
  {
    slug: "propulsion",
    code: "PROP",
    name: l("Propulsão", "Propulsion"),
    description: l(
      "Projeto, fabrico e testes do motor híbrido, do dimensionamento à queima estática.",
      "Design, manufacture and testing of the hybrid motor, from sizing to static fire.",
    ),
    skills: [l("Termodinâmica e combustão", "Thermodynamics and combustion"), l("Dinâmica de fluidos", "Fluid dynamics"), l("Segurança em testes", "Test safety")],
  },
  {
    slug: "structures",
    code: "STR",
    name: l("Estruturas", "Structures"),
    description: l(
      "Fuselagem, aletas e integração mecânica: leve, resistente e fabricável.",
      "Airframe, fins and mechanical integration: light, strong and manufacturable.",
    ),
    skills: [l("CAD e análise de elementos finitos", "CAD and finite element analysis"), l("Materiais compósitos", "Composite materials"), l("Fabrico e maquinação", "Manufacturing and machining")],
  },
  {
    slug: "recovery",
    code: "REC",
    name: l("Recuperação", "Recovery"),
    description: l(
      "Paraquedas e sistemas de ejeção que trazem o foguete de volta em segurança.",
      "Parachutes and ejection systems that bring the rocket back safely.",
    ),
    skills: [l("Aerodinâmica de paraquedas", "Parachute aerodynamics"), l("Mecanismos pirotécnicos", "Pyrotechnic mechanisms"), l("Testes de queda", "Drop testing")],
  },
  {
    slug: "payload",
    code: "PAY",
    name: l("Carga útil", "Payload"),
    description: l(
      "Experiências científicas e nanossatélites que voam a bordo.",
      "Scientific experiments and nanosatellites that fly onboard.",
    ),
    skills: [l("Instrumentação científica", "Scientific instrumentation"), l("Integração de sistemas", "Systems integration"), l("Análise de dados", "Data analysis")],
  },
  {
    slug: "simulation",
    code: "SIM",
    name: l("Simulação", "Simulation"),
    description: l(
      "Trajetória, estabilidade e desempenho previstos antes de qualquer lançamento.",
      "Trajectory, stability and performance predicted before every launch.",
    ),
    skills: [l("Python / MATLAB", "Python / MATLAB"), l("Mecânica de voo", "Flight mechanics"), l("CFD", "CFD")],
  },
  {
    slug: "software",
    code: "SW",
    name: l("Software", "Software"),
    description: l(
      "Estação de terra, ferramentas internas e o website da equipa.",
      "Ground station, internal tooling and the team website.",
    ),
    skills: [l("TypeScript / React", "TypeScript / React"), l("Bases de dados e APIs", "Databases and APIs"), l("Visualização de telemetria", "Telemetry visualisation")],
  },
  {
    slug: "marketing",
    code: "MKT",
    name: l("Marketing e Comunicação", "Marketing & Communication"),
    description: l(
      "Redes sociais, vídeo, design e a história da equipa contada ao mundo.",
      "Social media, video, design and the team's story told to the world.",
    ),
    skills: [l("Design gráfico", "Graphic design"), l("Fotografia e vídeo", "Photo and video"), l("Gestão de redes sociais", "Social media management")],
  },
  {
    slug: "business",
    code: "BIZ",
    name: l("Negócios e Patrocínios", "Business & Sponsorship"),
    description: l(
      "Relação com empresas e instituições que tornam os nossos projetos possíveis.",
      "Relationships with the companies and institutions that make our projects possible.",
    ),
    skills: [l("Negociação e prospeção", "Negotiation and prospecting"), l("Redação de propostas", "Proposal writing"), l("Gestão de parcerias", "Partnership management")],
  },
  {
    slug: "management",
    code: "MGT",
    name: l("Gestão", "Management"),
    description: l(
      "Planeamento, finanças, logística e coordenação entre todos os departamentos.",
      "Planning, finance, logistics and coordination across all departments.",
    ),
    skills: [l("Gestão de projeto", "Project management"), l("Finanças e logística", "Finance and logistics"), l("Liderança de equipas", "Team leadership")],
  },
];

/* ------------------------------------------------------------------ */

async function main() {
  // Departamentos
  for (const [position, d] of departments.entries()) {
    await db
      .insert(schema.department)
      .values({ ...d, position, open: true, visible: true })
      .onConflictDoUpdate({
        target: schema.department.slug,
        set: { code: d.code, name: d.name, description: d.description, skills: d.skills, position },
      });
  }
  console.log(`✓ ${departments.length} departamentos`);

  // Ciclo de recrutamento ativo
  const [cycle] = await db.select().from(schema.recruitmentCycle).where(eq(schema.recruitmentCycle.name, "2026/27")).limit(1);
  if (!cycle) {
    await db.update(schema.recruitmentCycle).set({ active: false });
    await db.insert(schema.recruitmentCycle).values({ name: "2026/27", active: true });
  }
  console.log("✓ ciclo 2026/27");

  // Estatísticas do site
  await db
    .insert(schema.siteSetting)
    .values({ key: "stats", value: { founded: 2019, members: 60, projects: 3 } })
    .onConflictDoNothing(); // não pisar valores já editados no admin
  console.log("✓ site_setting stats");

  // Projetos (demo)
  const projects = [
    {
      slug: "invictus",
      name: "Invictus",
      tagline: l("O nosso foguete híbrido para competição.", "Our hybrid rocket for competition."),
      description: l(
        "O Invictus é o foguete híbrido da Porto Space Team, projetado, construído e testado inteiramente por estudantes.\n\nDa propulsão à aviónica, passando pela recuperação, cada subsistema é desenvolvido internamente e validado em testes antes de chegar à rampa de lançamento.",
        "Invictus is Porto Space Team's hybrid rocket, designed, built and tested entirely by students.\n\nFrom propulsion to avionics and recovery, every subsystem is developed in-house and validated through testing before it reaches the launch rail.",
      ),
      stats: [
        { value: "3 km", label: l("Apogeu alvo", "Target apogee") },
        { value: "Híbrido", label: l("Tipo de motor", "Motor type") },
        { value: "100%", label: l("Feito por estudantes", "Student-built") },
      ],
      position: 0,
    },
    {
      slug: "nanosatellite",
      name: "PST-Sat",
      tagline: l("O nosso primeiro nanossatélite.", "Our first nanosatellite."),
      description: l(
        "Um nanossatélite de formato CubeSat concebido para demonstrar tecnologia e formar a próxima geração de engenheiros espaciais.\n\nO projeto cobre estrutura, energia, comunicações e software de bordo.",
        "A CubeSat-format nanosatellite designed to demonstrate technology and train the next generation of space engineers.\n\nThe project covers structure, power, communications and onboard software.",
      ),
      stats: [
        { value: "1U", label: l("Formato CubeSat", "CubeSat form factor") },
        { value: "UHF", label: l("Comunicações", "Communications") },
      ],
      position: 1,
    },
  ];
  for (const p of projects) {
    await db
      .insert(schema.project)
      .values({ ...p, visible: true })
      .onConflictDoNothing({ target: schema.project.slug }); // conteúdo editável no admin: não sobrescrever
  }
  console.log(`✓ ${projects.length} projetos`);

  // Competição (demo, futura)
  const compName = "EuRoC 2027";
  const [comp] = await db.select().from(schema.competition).where(eq(schema.competition.name, compName)).limit(1);
  if (!comp) {
    await db.insert(schema.competition).values({
      name: compName,
      description: l(
        "O European Rocketry Challenge reúne equipas universitárias de toda a Europa em Portugal para lançar foguetes experimentais.",
        "The European Rocketry Challenge brings university teams from across Europe to Portugal to launch experimental rockets.",
      ),
      location: "Ponte de Sor, Portugal",
      startsAt: new Date("2027-10-12T09:00:00Z"),
      endsAt: new Date("2027-10-17T18:00:00Z"),
      url: "https://euroc.pt",
      featured: true,
      visible: true,
    });
  }
  console.log("✓ competição EuRoC 2027");

  // Timeline (3 marcos)
  const timeline = [
    { year: 2019, position: 0, title: l("Nasce a Porto Space Team", "Porto Space Team is founded"), subtitle: l("Um grupo de estudantes da FEUP e da FCUP decide construir o seu primeiro foguete.", "A group of FEUP and FCUP students decides to build their first rocket.") },
    { year: 2023, position: 0, title: l("Invictus: o primeiro foguete híbrido", "Invictus: the first hybrid rocket"), subtitle: l("A equipa projeta e testa o seu primeiro motor híbrido.", "The team designs and tests its first hybrid motor.") },
    { year: 2025, position: 0, title: l("Invictus II no EuRoC", "Invictus II at EuRoC"), subtitle: l("Uma equipa maior, mais experiente e com novos projetos no horizonte.", "A larger, more experienced team with new projects on the horizon.") },
  ];
  for (const item of timeline) {
    const [exists] = await db
      .select({ id: schema.timelineItem.id })
      .from(schema.timelineItem)
      .where(and(eq(schema.timelineItem.year, item.year), sql`${schema.timelineItem.title}->>'en' = ${item.title.en}`))
      .limit(1);
    if (!exists) await db.insert(schema.timelineItem).values(item);
  }
  console.log(`✓ ${timeline.length} marcos da timeline`);

  // Categorias de patrocinadores (sem patrocinadores: ficam para o admin)
  const categories = [
    { name: l("Patrocinadores principais", "Main sponsors"), tier: 1, position: 0 },
    { name: l("Parceiros", "Partners"), tier: 2, position: 1 },
  ];
  for (const c of categories) {
    const [exists] = await db
      .select({ id: schema.sponsorCategory.id })
      .from(schema.sponsorCategory)
      .where(sql`${schema.sponsorCategory.name}->>'en' = ${c.name.en}`)
      .limit(1);
    if (!exists) await db.insert(schema.sponsorCategory).values(c);
  }
  console.log(`✓ ${categories.length} categorias de patrocinadores`);

  console.log("Seed concluído.");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
