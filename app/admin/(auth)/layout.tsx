import Link from "next/link";
import { Logo } from "@/components/shared/logo";

export const metadata = { title: "Admin", robots: { index: false, follow: false } };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(60%_100%_at_50%_0%,color-mix(in_oklab,var(--primary)_14%,transparent),transparent)]"
      />
      <Link href="/admin" className="relative mb-8">
        <Logo />
      </Link>
      <div className="relative w-full max-w-sm">{children}</div>
      <p className="relative mt-8 text-xs text-muted-foreground">Painel interno · Porto Space Team</p>
    </div>
  );
}
