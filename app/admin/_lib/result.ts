import { ForbiddenError } from "@/lib/session";

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

/** Executa uma action convertendo exceções em `{ ok:false, error }`. */
export async function run<T extends object>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    return { ok: true, ...data };
  } catch (e) {
    if (e instanceof ForbiddenError) return { ok: false, error: e.message };
    if (e instanceof ActionError) return { ok: false, error: e.message };
    console.error("[admin action]", e);
    return { ok: false, error: "Ocorreu um erro inesperado. Tenta novamente." };
  }
}

export class ActionError extends Error {}

export function fail(message: string): never {
  throw new ActionError(message);
}
