"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { cleanGuestName, ensureGuestUser, guestKeyValid, guestNameChoices, guestSessionCookie } from "@/lib/inventory/guest";

const input = z.object({
  key: z.string().min(10).max(80),
  name: z.string().transform(cleanGuestName).pipe(z.string().min(1, "Escolhe o teu nome na lista").max(60, "Nome demasiado longo").refine((n) => !/[@<>]/.test(n), "Nome inválido")),
});

/** Entra no inventário como convidado com o link/QR: cria a sessão em nome da pessoa escolhida. */
export async function enterAsGuest(data: { key: string; name: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const parsed = input.safeParse(data);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
    if (!(await guestKeyValid(parsed.data.key))) return { ok: false, error: "Este link já não é válido. Pede um novo a um admin." };
    // só se pode entrar como alguém da lista da equipa (a lista é a mesma que a página mostra)
    const choices = await guestNameChoices();
    const name = choices.find((n) => n.toLocaleLowerCase("pt") === parsed.data.name.toLocaleLowerCase("pt"));
    if (!name) return { ok: false, error: "Escolhe o teu nome na lista." };
    const userId = await ensureGuestUser(name);
    const c = await guestSessionCookie(userId);
    (await cookies()).set(c.name, c.value, { ...c.attributes, maxAge: c.maxAge });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error && /Demasiados/.test(e.message) ? e.message : "Não foi possível entrar. Tenta novamente." };
  }
}
