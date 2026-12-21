"use server";

import { z } from "zod";
import { db, schema } from "@/db";
import { NOTIFICATIONS_SETTING_KEY } from "@/lib/notifications";
import { NOTIFICATION_EVENTS } from "@/lib/notifications-shared";
import { guarded } from "../_lib/action";
import { getNotificationConfig } from "@/lib/notifications";
import { notificationTestEmail } from "@/lib/email/messages";
import { sendEmail } from "@/lib/email/send";
import { rateLimit } from "@/lib/rate-limit";
import { requirePermission } from "@/lib/session";

const address = z.object({
  id: z.string().trim().min(1).max(40).regex(/^[a-z0-9-]+$/, "Identificador inválido"),
  label: z.string().trim().min(1, "Dá um nome a cada caixa").max(60),
  email: z.string().trim().toLowerCase().email("Email inválido").max(120),
});

const schemaIn = z.object({
  addresses: z.array(address).min(1, "Tem de existir pelo menos uma caixa").max(40),
  routes: z.record(z.string(), z.array(z.string())),
  departments: z.record(z.string(), z.array(z.string())),
});
export type NotificationsInput = z.input<typeof schemaIn>;

export async function saveNotifications(input: NotificationsInput) {
  return guarded("notifications:manage", async () => {
    const v = schemaIn.parse(input);
    const ids = new Set(v.addresses.map((a) => a.id));
    if (ids.size !== v.addresses.length) throw new z.ZodError([{ code: "custom", path: [], message: "Há caixas repetidas" }]);
    const emails = v.addresses.map((a) => a.email);
    if (new Set(emails).size !== emails.length) throw new z.ZodError([{ code: "custom", path: [], message: "Há emails repetidos" }]);
    const clean = (list: string[]) => [...new Set(list.filter((id) => ids.has(id)))];
    const routes = Object.fromEntries(NOTIFICATION_EVENTS.map((e) => [e.key, clean(v.routes[e.key] ?? [])]));
    if (NOTIFICATION_EVENTS.some((e) => routes[e.key].length === 0)) {
      throw new z.ZodError([{ code: "custom", path: [], message: "Cada aviso precisa de pelo menos uma caixa" }]);
    }
    const departments = Object.fromEntries(
      Object.entries(v.departments).map(([slug, list]) => [slug, clean(list)]).filter(([, list]) => (list as string[]).length > 0),
    );
    const value = { addresses: v.addresses, routes, departments };
    await db
      .insert(schema.siteSetting)
      .values({ key: NOTIFICATIONS_SETTING_KEY, value })
      .onConflictDoUpdate({ target: schema.siteSetting.key, set: { value } });
  });
}

export type TestResult = { email: string; ok: boolean; error?: string };

/** Envia um email de teste a cada caixa configurada (a partir do site, com o Resend a sério). */
export async function sendTestNotifications() {
  return guarded<{ results: TestResult[] }>("notifications:manage", async () => {
    const session = await requirePermission("notifications:manage");
    const rl = await rateLimit(`notif-test:${session.user.id}`, 5, 3600_000);
    if (!rl.ok) throw new z.ZodError([{ code: "custom", path: [], message: "Já enviaste vários testes. Tenta daqui a pouco." }]);
    const cfg = await getNotificationConfig();
    const results: TestResult[] = [];
    for (const a of cfg.addresses) {
      const msg = notificationTestEmail({ address: a.email, sender: session.user.name });
      const r = await sendEmail({ to: a.email, template: "notification-test", ...msg, dedupeKey: `notif-test:${a.email}:${Date.now()}` });
      results.push({ email: a.email, ok: r.ok, error: r.ok ? undefined : r.error.slice(0, 120) });
    }
    return { results };
  });
}
