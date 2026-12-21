import { VerifyEmailResult } from "./verify-email-result";

export const metadata = { title: "Verificar email" };

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <VerifyEmailResult token={token} />;
}
