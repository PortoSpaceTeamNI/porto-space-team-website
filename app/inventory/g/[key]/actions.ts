"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { cleanGuestName, ensureGuestUser, guestKeyValid, guestSessionCookie } from "@/lib/inventory/guest";

const input = z.object({
  key: z.string().min(10).max(80),
  name: z.string().transform(cleanGuestName).pipe(z.string().min(3, "Escreve o teu nome (pelo menos 3 letras)").max(60, "Nome demasiado longo").refine((n) => !/[@<>]/.test(n), "Nome inválido")),
});

/** Entra no inventário como convidado com o link/QR: cria a sessão em nome da pessoa escolhida. */
export async function enterAsGuest(data: { key: string; name: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const parsed = input.safeParse(data);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
    if (!(await guestKeyValid(parsed.data.key))) return { ok: false, error: "Este link já não é válido. Pede um novo a um admin." };
    const userId = await ensureGuestUser(parsed.data.name);
    const c = await guestSessionCookie(userId);
    (await cookies()).set(c.name, c.value, { ...c.attributes, maxAge: c.maxAge });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error && /Demasiados/.test(e.message) ? e.message : "Não foi possível entrar. Tenta novamente." };
  }
}
