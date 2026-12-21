import "server-only";
import { del, get, put } from "@vercel/blob";
import { env } from "@/lib/env";

const MB = 1024 * 1024;

export const DOC_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/svg+xml"];
export const MAX_DOC_SIZE = 5 * MB;
export const MAX_IMAGE_SIZE = 8 * MB;

const privateToken = () => env().BLOB_PRIVATE_READ_WRITE_TOKEN ?? env().BLOB_READ_WRITE_TOKEN;

const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

/** Imagens/PDFs públicos do site. Devolve o URL público. */
export async function uploadPublic(file: File, folder: string) {
  const blob = await put(`${folder}/${slug(file.name)}`, file, {
    access: "public",
    addRandomSuffix: true,
    token: env().BLOB_READ_WRITE_TOKEN,
  });
  return { url: blob.url, pathname: blob.pathname };
}

/** Documentos pessoais (CV, carta). Privado: só acessível via /admin/files com sessão. */
export async function uploadPrivate(file: File, folder: string) {
  const blob = await put(`${folder}/${slug(file.name)}`, file, {
    access: "private",
    addRandomSuffix: true,
    token: privateToken(),
  });
  return blob.pathname;
}

export async function readPrivate(pathname: string) {
  return get(pathname, { access: "private", token: privateToken() });
}

export async function deletePrivate(pathname: string) {
  await del(pathname, { token: privateToken() }).catch(() => {});
}

export async function deleteBlob(urlOrPath: string) {
  await del(urlOrPath, { token: env().BLOB_READ_WRITE_TOKEN }).catch(() => {});
}
