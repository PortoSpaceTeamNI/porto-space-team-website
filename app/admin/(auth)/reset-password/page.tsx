import { ResetPasswordForm } from "./reset-password-form";

export const metadata = { title: "Nova palavra-passe" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <ResetPasswordForm token={token} />;
}
