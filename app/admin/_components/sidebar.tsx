"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  ExternalLink,
  Building2,
  CalendarClock,
  CalendarDays,
  ClipboardList,
  FileText,
  FolderKanban,
  History,
  Inbox,
  LayoutDashboard,
  Handshake,
  Mail,
  BellRing,
  MailCheck,
  Newspaper,
  Package,
  Settings,
  Trophy,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { Logo } from "@/components/shared/logo";
import type { Permission } from "@/lib/authz";
import type { Role } from "@/db/schema";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  permission?: Permission;
  badge?: "applications" | "contacts";
  /** Abre noutra janela (área autónoma fora do painel). */
  external?: boolean;
};

const GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Geral",
    items: [{ href: "/admin", label: "Painel", icon: LayoutDashboard }],
  },
  {
    label: "Recrutamento",
    items: [
      { href: "/admin/applications", label: "Candidaturas", icon: Inbox, permission: "applications:read", badge: "applications" },
      { href: "/admin/form", label: "Formulário", icon: ClipboardList, permission: "form:read" },
      { href: "/admin/interviews", label: "Entrevistas", icon: CalendarClock, permission: "interviews:read" },
      { href: "/admin/contacts", label: "Contactos", icon: Mail, permission: "contacts:read", badge: "contacts" },
    ],
  },
  {
    label: "Operações",
    items: [
      { href: "/admin/partnerships", label: "Dashboard", icon: Briefcase, permission: "partnerships:read" },
      { href: "/inventory", label: "Inventário", icon: Package, permission: "inventory:read", external: true },
    ],
  },
  {
    label: "Conteúdo",
    items: [
      { href: "/admin/departments", label: "Departamentos", icon: Building2, permission: "departments:read" },
      { href: "/admin/projects", label: "Projetos", icon: FolderKanban, permission: "projects:read" },
      { href: "/admin/competitions", label: "Competições", icon: Trophy, permission: "competitions:read" },
      { href: "/admin/events", label: "Eventos", icon: CalendarDays, permission: "events:read" },
      { href: "/admin/sponsors", label: "Patrocinadores", icon: Handshake, permission: "sponsors:read" },
      { href: "/admin/timeline", label: "História", icon: History, permission: "history:read" },
      { href: "/admin/team", label: "Equipa", icon: Users, permission: "team:read" },
      { href: "/admin/newsletter", label: "Newsletter", icon: Newspaper, permission: "newsletter:read" },
      { href: "/admin/files", label: "Ficheiros", icon: FileText, permission: "files:manage" },
    ],
  },
  {
    label: "Sistema",
    items: [
      { href: "/admin/emails", label: "Emails", icon: MailCheck, permission: "emails:read" },
      { href: "/admin/notifications", label: "Notificações", icon: BellRing, permission: "notifications:manage" },
      { href: "/admin/users", label: "Utilizadores", icon: UserCog, permission: "users:remove_members" },
      { href: "/admin/settings", label: "Definições", icon: Settings, permission: "content:write" },
    ],
  },
];

export function AdminSidebar({
  permissions,
  counts,
}: {
  role?: Role;
  permissions: Permission[];
  counts: { applications: number; contacts: number };
}) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Sidebar>
      <SidebarHeader className="h-14 justify-center border-b px-4">
        <Link href="/admin" onClick={() => setOpenMobile(false)} aria-label="Painel">
          <Logo />
        </Link>
      </SidebarHeader>
      <SidebarContent className="gap-0 py-2">
        {GROUPS.map((group) => {
          const items = group.items.filter((i) => !i.permission || permissions.includes(i.permission));
          if (items.length === 0) return null;
          return (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {items.map((item) => {
                    const count = item.badge ? counts[item.badge] : 0;
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton
                          asChild
                          isActive={!item.external && isActive(item.href)}
                          className="h-9 text-[13px]"
                          onClick={() => setOpenMobile(false)}
                        >
                          {item.external ? (
                            <a href={item.href} target="_blank" rel="noopener noreferrer">
                              <item.icon />
                              <span>{item.label}</span>
                              <ExternalLink className="ml-auto size-3.5 opacity-60" aria-hidden />
                              <span className="sr-only">(abre noutra janela)</span>
                            </a>
                          ) : (
                            <Link href={item.href}>
                              <item.icon />
                              <span>{item.label}</span>
                            </Link>
                          )}
                        </SidebarMenuButton>
                        {count > 0 && <SidebarMenuBadge>{count > 99 ? "99+" : count}</SidebarMenuBadge>}
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          );
        })}
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
