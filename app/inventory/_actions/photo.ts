"use server";

import { InventoryError } from "@/lib/inventory/errors";
import { inventoryAction } from "../_lib/guard";
import { IMAGE_TYPES, uploadPublic } from "@/lib/storage";

/** Sem SVG: qualquer conta Google pode enviar fotos. */
const PHOTO_TYPES = IMAGE_TYPES.filter((t) => t !== "image/svg+xml");
const MAX_PHOTO = 4 * 1024 * 1024;

/**
 * Foto de um artigo → Vercel Blob público. Devolve o URL; quem chama guarda-o com
 * createItem/updateItem (campo photoUrl) ou setItemPhoto.
 */
export async function uploadItemPhoto(formData: FormData) {
  return inventoryAction(
    "inventory:edit",
    async () => {
      const file = formData.get("file");
      if (!(file instanceof File) || file.size === 0) throw new InventoryError("Ficheiro inválido.");
      if (!PHOTO_TYPES.includes(file.type)) throw new InventoryError("Formato não suportado (usa JPG, PNG, WebP ou AVIF).");
      if (file.size > MAX_PHOTO) throw new InventoryError("A imagem é demasiado grande (máx. 4 MB).");
      try {
        const { url } = await uploadPublic(file, "inventory");
        return { url };
      } catch (e) {
        console.error("[inventory photo]", e);
        throw new InventoryError("Falha no upload da imagem. Tenta novamente.");
      }
    },
    { mutates: false },
  );
}
