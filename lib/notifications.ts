import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { notifyAddress } from "@/lib/env";
import { defaultConfig, type NotificationConfig, type NotificationKey } from "./notifications-shared";

export const NOTIFICATIONS_SETTING_KEY = "notifications";

/** Lê sempre da BD (poucos eventos, e as alterações têm de valer logo). */
export async function getNotificationConfig(): Promise<NotificationConfig> {
  const base = defaultConfig();
  try {
    const [row] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, NOTIFICATIONS_SETTING_KEY)).limit(1);
    const v = row?.value as Partial<NotificationConfig> | undefined;
    if (!v) return base;
    return {
      addresses: Array.isArray(v.addresses) ? v.addresses : base.addresses,
      routes: { ...base.routes, ...(v.routes ?? {}) },
      departments: v.departments ?? {},
    };
  } catch {
    return base;
  }
}

/**
 * Lista de emails que recebem o aviso `event`.
 * `departmentSlugs`: departamentos escolhidos (para eventos `perDepartment`).
 * Nunca devolve vazio: cai na direção para o aviso não se perder.
 */
export async function resolveRecipients(event: NotificationKey, opts: { departmentSlugs?: string[] } = {}): Promise<string[]> {
  const cfg = await getNotificationConfig();
  const byId = new Map(cfg.addresses.map((a) => [a.id, a.email]));
  const ids = new Set<string>(cfg.routes[event] ?? []);
  for (const slug of opts.departmentSlugs ?? []) for (const id of cfg.departments[slug] ?? []) ids.add(id);
  const emails = [...ids].map((id) => byId.get(id)).filter((e): e is string => !!e);
  const unique = [...new Set(emails.map((e) => e.toLowerCase()))];
  return unique.length ? unique : [notifyAddress()];
}
