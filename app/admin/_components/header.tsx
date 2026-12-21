"use client";

import { useRouter } from "next/navigation";
import { ExternalLink, LogOut } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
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
import { ThemeToggle } from "@/components/site/theme-toggle";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { ROLE_LABELS } from "@/lib/authz";
import type { Role } from "@/db/schema";

export function AdminHeader({ name, email, role }: { name: string; email: string; role: Role }) {
  const router = useRouter();
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur">
      <SidebarTrigger className="-ml-1 size-10 md:size-7" />
      <Separator orientation="vertical" className="mx-1 h-5" />
      <div className="flex-1" />
      <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
        <a href="/" target="_blank" rel="noreferrer">
          Ver site <ExternalLink />
        </a>
      </Button>
      <ThemeToggle label="Alternar tema" />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="grid size-10 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Conta">
            <Avatar className="size-8">
              <AvatarFallback className="bg-primary/10 text-xs font-medium text-primary">{initials}</AvatarFallback>
            </Avatar>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="flex flex-col gap-1 font-normal">
            <span className="truncate text-sm font-medium">{name}</span>
            <span className="truncate text-xs text-muted-foreground">{email}</span>
            <Badge variant="secondary" className="mt-1">
              {ROLE_LABELS[role].label}
            </Badge>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={async () => {
              await authClient.signOut();
              router.push("/admin/sign-in");
              router.refresh();
            }}
          >
            <LogOut /> Terminar sessão
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
