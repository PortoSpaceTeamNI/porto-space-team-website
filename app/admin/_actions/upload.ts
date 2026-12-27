"use server";

import { getSession } from "@/lib/session";
import { can } from "@/lib/authz";
import { IMAGE_TYPES, MAX_IMAGE_SIZE, uploadPublic } from "@/lib/storage";

const FOLDERS = new Set(["sponsors", "projects", "competitions", "timeline", "team", "home", "misc"]);

export async function uploadImage(
  formData: FormData,
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const session = await getSession();
  if (!session || !((["content:write", "files:manage", "projects:write", "competitions:write", "events:write", "history:write", "team:write", "departments:write", "sponsors:write"] as const).some((p) => can(session.role, p)))) {
    return { ok: false, error: "Sem permissão" };
  }
  const file = formData.get("file");
  const folderRaw = String(formData.get("folder") ?? "misc");
  const folder = FOLDERS.has(folderRaw) ? folderRaw : "misc";
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Ficheiro inválido" };
  if (!IMAGE_TYPES.includes(file.type)) return { ok: false, error: "Formato não suportado (JPG, PNG, WebP, AVIF ou SVG)" };
  if (file.size > MAX_IMAGE_SIZE) return { ok: false, error: "Imagem demasiado grande (máx. 8 MB)" };
  try {
    const { url } = await uploadPublic(file, folder);
    return { ok: true, url };
  } catch (e) {
    console.error("[upload]", e);
    return { ok: false, error: "Falha no upload. Verifica o token do Blob." };
  }
}
