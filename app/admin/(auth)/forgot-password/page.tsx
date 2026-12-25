import { AuthCard } from "../_components/auth-card";
import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata = { title: "Recuperar palavra-passe" };

export default function ForgotPasswordPage() {
  return (
    <AuthCard title="Recuperar palavra-passe" description="Indica o email da tua conta e enviamos-te um link para escolheres uma nova palavra-passe.">
      <ForgotPasswordForm />
    </AuthCard>
  );
}
