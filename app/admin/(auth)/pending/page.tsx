import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Clock, ShieldX } from "lucide-react";
import { auth } from "@/lib/auth";
import { AuthCard } from "../_components/auth-card";
import { PendingActions } from "./pending-actions";

export const metadata = { title: "Aguardar aprovação" };

export default async function PendingPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/admin/sign-in");
  if (session.user.approvalStatus === "APPROVED") redirect("/admin");
  const rejected = session.user.approvalStatus === "REJECTED";

  return (
    <AuthCard
      icon={rejected ? <ShieldX /> : <Clock />}
      title={rejected ? "Acesso recusado" : "A aguardar aprovação"}
      description={
        rejected
          ? "O teu pedido de acesso foi recusado. Se achas que é um engano, fala com um administrador da equipa."
          : "A tua conta foi criada, mas um administrador ainda tem de aprovar o acesso. Receberás um email quando estiver pronto."
      }
    >
      <PendingActions email={session.user.email} verified={session.user.emailVerified} />
    </AuthCard>
  );
}
