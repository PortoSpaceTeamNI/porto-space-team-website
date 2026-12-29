import "server-only";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";

/**
 * QR da sala: um link com uma chave secreta abre /inventory sem conta e SÓ PARA VER.
 * O link guarda a chave num cookie (`VIEW_COOKIE`); não há sessão nem nada no histórico.
 * Para mexer em alguma coisa é preciso entrar (ver lib/inventory/gate.ts).
 * A chave guarda-se em site_setting (só o painel a lê) e muda-se/desliga-se nas Definições.
 */
export const GUEST_KEY = "inventory_guest_access";
/** Contas do antigo QR, em que se escolhia um nome: já não entram, ficam só no histórico. */
export const GUEST_DOMAIN = "convidado.invalid";
export const VIEW_COOKIE = "pst_inventory_view";
export const VIEW_COOKIE_DAYS = 30;

export type GuestAccess = { enabled: boolean; key: string; rotatedAt: string };

const newKey = () => randomBytes(18).toString("base64url");

export const getGuestAccess = cache(async (): Promise<GuestAccess | null> => {
  const [row] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, GUEST_KEY)).limit(1);
  const v = row?.value as Partial<GuestAccess> | undefined;
  return v?.key ? { enabled: !!v.enabled, key: v.key, rotatedAt: v.rotatedAt ?? "" } : null;
});

async function save(value: GuestAccess) {
  await db.insert(schema.siteSetting).values({ key: GUEST_KEY, value }).onConflictDoUpdate({ target: schema.siteSetting.key, set: { value } });
}

/** Ativa/desativa (cria a chave na primeira vez). Desligar corta logo o acesso de quem já entrou por aqui. */
export async function setGuestEnabled(enabled: boolean) {
  const cur = await getGuestAccess();
  await save({ enabled, key: cur?.key ?? newKey(), rotatedAt: cur?.rotatedAt ?? new Date().toISOString() });
}

/** Chave nova: o link e o QR antigos deixam de funcionar, também para quem já tinha entrado. */
export async function rotateGuestKey() {
  const cur = await getGuestAccess();
  await save({ enabled: cur?.enabled ?? true, key: newKey(), rotatedAt: new Date().toISOString() });
}

export async function guestKeyValid(key: string): Promise<boolean> {
  const cur = await getGuestAccess();
  if (!cur?.enabled) return false;
  const a = Buffer.from(key);
  const b = Buffer.from(cur.key);
  return a.length === b.length && timingSafeEqual(a, b);
}
