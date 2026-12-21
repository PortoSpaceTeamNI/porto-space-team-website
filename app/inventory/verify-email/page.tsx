import { InventoryVerify } from "./verify";

export const metadata = { title: "Verificar email" };

export default async function InventoryVerifyPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <InventoryVerify token={token} />;
}
