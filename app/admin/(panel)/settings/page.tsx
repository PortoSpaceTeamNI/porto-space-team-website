import { and, asc, eq, gt, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { can } from "@/lib/authz";
import { requirePage } from "../../_lib/guard";
import { PageHeader } from "../../_components/page-header";
import QRCode from "qrcode";
import { count, like } from "drizzle-orm";
import { GUEST_DOMAIN, getGuestAccess } from "@/lib/inventory/guest";
import { InventoryAccess } from "./inventory-access";
import { LabelPrinter } from "./label-printer";
import { McpAccess } from "./mcp-access";
import { getPrinterState, getPrintKeyInfo } from "@/lib/inventory/print-agent";
import { siteUrl } from "@/lib/env";
import { mcpEnabled } from "@/lib/mcp/tokens";
import { getHomePhotos } from "@/lib/data";
import ptHome from "@/messages/pt/home.json";
import enHome from "@/messages/en/home.json";
import hero from "@/public/hero-team.png";
import { HomeForm } from "./home-form";
import { StatsForm } from "./stats-form";

export const dynamic = "force-dynamic";

const PRINTER_DOCS = "https://github.com/PortoSpaceTeamNI/porto-space-team-website/blob/HEAD/tools/print-agent/README.md";

export default async function SettingsPage() {
  const session = await requirePage("content:write");
  const canMcp = can(session.role, "mcp:manage");
  const mcp = canMcp
    ? await Promise.all([
        mcpEnabled(),
        db
          .select({ id: schema.mcpToken.id, name: schema.mcpToken.name, prefix: schema.mcpToken.prefix, userId: schema.mcpToken.userId, owner: schema.user.name, createdAt: schema.mcpToken.createdAt, lastUsedAt: schema.mcpToken.lastUsedAt })
          .from(schema.mcpToken)
          .innerJoin(schema.user, eq(schema.user.id, schema.mcpToken.userId))
          .where(isNull(schema.mcpToken.revokedAt))
          .orderBy(asc(schema.mcpToken.createdAt)),
      ])
    : null;
  const canInv = can(session.role, "inventory:access");
  const [row] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, "stats")).limit(1);
  const stats = (row?.value as { founded: number; members: number; projects: number } | undefined) ?? {
    founded: 2019,
    members: 60,
    projects: 3,
  };
  const [invUsers, invInvites] = canInv
    ? await Promise.all([
        db.select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, verified: schema.user.emailVerified, role: schema.user.role, approval: schema.user.approvalStatus }).from(schema.user).orderBy(asc(schema.user.name)),
        db.select().from(schema.adminInvite).where(and(eq(schema.adminInvite.role, "inventory"), isNull(schema.adminInvite.acceptedAt), gt(schema.adminInvite.expiresAt, new Date()))),
      ])
    : [[], []];
  const guestCfg = canInv ? await getGuestAccess() : null;
  const guestUrl = guestCfg ? `${siteUrl()}/inventory/g/${guestCfg.key}` : "";
  const guest =
    canInv && guestCfg
      ? {
          enabled: guestCfg.enabled,
          url: guestUrl,
          qr: guestCfg.enabled ? await QRCode.toDataURL(guestUrl, { margin: 1, width: 420, errorCorrectionLevel: "M" }) : "",
          people: (await db.select({ n: count() }).from(schema.user).where(like(schema.user.email, `%@${GUEST_DOMAIN}`)))[0].n,
        }
      : canInv
        ? { enabled: false, url: "", qr: "", people: 0 }
        : null;
  const [printKey, printer] = canInv ? await Promise.all([getPrintKeyInfo(), getPrinterState()]) : [null, null];
  return (
    <>
      <PageHeader title="Definições do site" description="Números e fotos da página inicial, acessos e integrações. Os textos, o logótipo e os contactos estão nos separadores acima." />
      <StatsForm initial={stats} />
      <HomeForm initial={await getHomePhotos()} defaultBadge={{ pt: ptHome.hero.badge, en: enHome.hero.badge }} defaultImage={hero.src} />
      {mcp && (
        <McpAccess
          enabled={mcp[0]}
          endpoint={`${siteUrl()}/api/mcp`}
          isOwner={session.role === "owner"}
          tokens={mcp[1].map((t) => ({ id: t.id, name: t.name, prefix: t.prefix, owner: t.owner, mine: t.userId === session.user.id, createdAt: t.createdAt.toISOString(), lastUsedAt: t.lastUsedAt?.toISOString() ?? null }))}
        />
      )}
      {canInv && (
        <InventoryAccess
          users={invUsers
            .filter((u) => !u.email.endsWith(`@${GUEST_DOMAIN}`))
            .filter((u) => (u.role === "inventory" || can(u.role, "inventory:read")) && (u.role === "inventory" || u.approval === "APPROVED"))
            .map((u) => ({ id: u.id, name: u.name, email: u.email, verified: !!u.verified, role: u.role, siteUser: u.role !== "inventory" }))}
          invites={invInvites.map((i) => ({ id: i.id, email: i.email, expiresAt: i.expiresAt.toISOString() }))}
          guest={guest}
        />
      )}
      {canInv && <LabelPrinter info={{ url: siteUrl(), docs: PRINTER_DOCS, key: printKey, state: printer }} />}
    </>
  );
}
