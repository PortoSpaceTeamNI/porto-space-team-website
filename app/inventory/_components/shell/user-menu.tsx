"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LayoutDashboard, LogOut, Moon, Sun, UserRound } from "lucide-react";
import { useTheme } from "next-themes";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { authClient } from "@/lib/auth-client";
import { canUseAdminPanel, ROLE_LABELS } from "@/lib/authz";
import { Button } from "@/components/ui/button";
import { useInventory, useSignInHref } from "../inventory-context";

export function UserMenu() {
  const { user, who } = useInventory();
  const signInHref = useSignInHref();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const initials = user.name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  if (who === "viewer")
    return (
      <Button asChild size="sm" className="h-10 rounded-full px-4">
        <Link href={signInHref()}>Entrar</Link>
      </Button>
    );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="grid size-11 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Conta e definições">
          <Avatar className="size-8">
            <AvatarFallback className="bg-primary/10 text-xs font-medium text-primary">{initials}</AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="flex flex-col gap-1 font-normal">
          <span className="truncate text-sm font-medium">{user.name}</span>
          <span className="truncate text-xs text-muted-foreground">{user.email}</span>
          <Badge variant="secondary" className="mt-1">
            {ROLE_LABELS[who].label}
          </Badge>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="min-h-11">
          <Link href="/inventory/profile">
            <UserRound /> O meu perfil
          </Link>
        </DropdownMenuItem>
        {canUseAdminPanel(who) && (
          <DropdownMenuItem asChild className="min-h-11">
            <Link href="/admin">
              <LayoutDashboard /> Voltar ao painel
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem className="min-h-11" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
          <Sun className="hidden dark:block" />
          <Moon className="dark:hidden" />
          <span className="dark:hidden">Tema escuro</span>
          <span className="hidden dark:inline">Tema claro</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="min-h-11"
          onClick={async () => {
            await authClient.signOut();
            router.push("/inventory/sign-in");
            router.refresh();
          }}
        >
          <LogOut /> Terminar sessão
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
