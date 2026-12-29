import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { guestKeyValid, VIEW_COOKIE, VIEW_COOKIE_DAYS } from "@/lib/inventory/guest";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

/** QR da sala: entra logo no inventário, só para ver. Quem já tem sessão continua com ela. */
export async function GET(_req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (await getSession()) redirect("/inventory");
  if (!(await guestKeyValid(key))) redirect("/inventory/sign-in?error=qr");
  (await cookies()).set(VIEW_COOKIE, key, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/inventory",
    maxAge: VIEW_COOKIE_DAYS * 24 * 3600,
  });
  redirect("/inventory");
}
