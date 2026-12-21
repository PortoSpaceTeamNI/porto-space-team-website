"use server";

import { headers } from "next/headers";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db, schema } from "@/db";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { resolveRecipients } from "@/lib/notifications";
import { sendEmail } from "@/lib/email/send";
import { contactInternalEmail, contactReceivedEmail } from "@/lib/email/messages";

export type ContactState =
  | { status: "idle" }
  | { status: "success"; ticket: string }
  | {
      status: "error";
      /** Códigos de erro por campo (traduzidos no cliente) */
      fields?: Partial<Record<"name" | "email" | "subject" | "message", "name" | "email" | "subject" | "messageShort" | "messageLong">>;
      form?: "generic" | "rate";
      /** Valores submetidos, para repor os campos (React 19 limpa o formulário após a action) */
      values?: { name: string; email: string; subject: string; message: string };
    };

const input = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().pipe(z.email()).refine((v) => v.length <= 200),
  subject: z.enum(["sponsorship", "partnership", "media", "other"]),
  message: z.string().trim().min(10).max(5000),
});

const SUBJECT_LABEL = {
  sponsorship: "Patrocínio / Sponsorship",
  partnership: "Colaboração académica / Academic collaboration",
  media: "Media e imprensa / Media & press",
  other: "Outro / Other",
} as const;

function makeTicket() {
  // sem caracteres ambíguos (0/O, 1/I)
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(6);
  return "CT-" + Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export async function submitContact(_prev: ContactState, formData: FormData): Promise<ContactState> {
  // honeypot: bots preenchem; respondemos "sucesso" sem guardar nada
  if (String(formData.get("website") ?? "").trim() !== "") {
    return { status: "success", ticket: makeTicket() };
  }

  const values = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    subject: String(formData.get("subject") ?? ""),
    message: String(formData.get("message") ?? ""),
  };

  const h = await headers();
  const limit = await rateLimit(`contact:${clientIp(h)}`, 5, 60 * 60 * 1000);
  if (!limit.ok) return { status: "error", form: "rate", values };

  const parsed = input.safeParse(values);

  if (!parsed.success) {
    const fields: Extract<ContactState, { status: "error" }>["fields"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (key === "name") fields.name = "name";
      else if (key === "email") fields.email = "email";
      else if (key === "subject") fields.subject = "subject";
      else if (key === "message") fields.message = issue.code === "too_big" ? "messageLong" : "messageShort";
    }
    return { status: "error", fields, values };
  }

  const data = parsed.data;
  try {
    let ticket = makeTicket();
    let row: { id: string } | undefined;
    for (let attempt = 0; attempt < 3 && !row; attempt++) {
      [row] = await db
        .insert(schema.contact)
        .values({ ticket, ...data })
        .onConflictDoNothing({ target: schema.contact.ticket })
        .returning({ id: schema.contact.id });
      if (!row) ticket = makeTicket();
    }
    if (!row) return { status: "error", form: "generic", values };

    const confirmation = contactReceivedEmail({ name: data.name, ticket });
    const internal = contactInternalEmail({
      name: data.name,
      email: data.email,
      subject: SUBJECT_LABEL[data.subject],
      message: data.message,
      ticket,
      id: row.id,
    });
    await Promise.all([
      sendEmail({ to: data.email, template: "contact-received", dedupeKey: `contact-received:${ticket}`, ...confirmation }),
      sendEmail({ to: await resolveRecipients("contact"), template: "contact-internal", dedupeKey: `contact-internal:${ticket}`, replyTo: data.email, ...internal }),
    ]);

    return { status: "success", ticket };
  } catch (e) {
    console.error("[contact] falhou:", e);
    return { status: "error", form: "generic", values };
  }
}
