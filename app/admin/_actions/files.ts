"use server";

import { del } from "@vercel/blob";
import { z } from "zod";
import { env } from "@/lib/env";
import { guarded } from "../_lib/action";

export async function deleteFile(url: string) {
  return guarded("files:manage", async () => {
    const u = z.string().url().parse(url);
    if (!new URL(u).hostname.endsWith(".public.blob.vercel-storage.com")) {
      throw new z.ZodError([{ code: "custom", path: [], message: "URL inválido" }]);
    }
    await del(u, { token: env().BLOB_READ_WRITE_TOKEN });
  });
}
