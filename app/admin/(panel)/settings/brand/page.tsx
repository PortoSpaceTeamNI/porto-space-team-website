import { getBrand } from "@/lib/data";
import logo from "@/public/logo-black.png";
import team from "@/public/2025-team.webp";
import { PageHeader } from "../../../_components/page-header";
import { requirePage } from "../../../_lib/guard";
import { BrandForm } from "./brand-form";

export const dynamic = "force-dynamic";

export default async function BrandPage() {
  await requirePage("content:write");
  const brand = await getBrand();
  return (
    <>
      <PageHeader title="Marca e contactos" description="Logótipo, foto da equipa, email de contacto e ligações. Já vem preenchido com o que está no site." />
      <BrandForm initial={brand} defaultLogo={logo.src} defaultTeam={team.src} />
    </>
  );
}
