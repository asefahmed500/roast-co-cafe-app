"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Armchair,
  Building2,
  ChefHat,
  Coffee,
  LayoutDashboard,
  LogOut,
  MonitorSmartphone,
  Percent,
  ReceiptText,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue, SelectGroup,
} from "@/components/ui/select";
import { useAuth } from "@/lib/auth";
import { useCafe } from "@/lib/cafe";
import type { UserDTO } from "@/lib/types";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/kitchen", label: "Kitchen", icon: ChefHat },
  { href: "/orders", label: "Orders", icon: ReceiptText },
  { href: "/pos", label: "Counter POS", icon: MonitorSmartphone },
  { href: "/menu", label: "Menu", icon: Coffee, adminOnly: true },
  { href: "/tables", label: "Tables & QR", icon: Armchair },
  { href: "/offers", label: "Offers", icon: Percent, adminOnly: true },
  { href: "/team", label: "Team", icon: Users, adminOnly: true },
  { href: "/platform", label: "Platform", icon: Building2, platformOnly: true },
];

export function ConsoleShell({ user, children }: { user: UserDTO; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { signOut } = useAuth();
  const { cafes, selectedCafe, selectCafe } = useCafe();
  const links = NAV.filter((entry) => {
    if ("platformOnly" in entry && entry.platformOnly) return user.platformAdmin;
    return !("adminOnly" in entry) || !entry.adminOnly || user.role === "admin";
  });

  const onSignOut = () => {
    signOut();
    router.replace("/login");
  };

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex">
        <div className="flex items-center gap-3 px-5 py-5">
          <div className="flex size-9 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground">
            <Coffee className="size-5" />
          </div>
          <div className="leading-tight">
            <p className="font-semibold">Roast &amp; Co.</p>
            <p className="text-xs text-sidebar-foreground/60">Team Console</p>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-1 px-3" aria-label="Console">
          {links.map((entry) => {
            const active = pathname === entry.href;
            const Icon = entry.icon;
            return (
              <Link
                key={entry.href}
                href={entry.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                  active
                    ? "bg-sidebar-primary font-medium text-sidebar-primary-foreground"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                }`}
              >
                <Icon className="size-4" />
                {entry.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-sidebar-border p-4">
          <div className="mb-3 min-w-0">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-sidebar-foreground/60">{user.email}</p>
            <Badge variant="secondary" className="mt-2 capitalize">
              {user.role}
            </Badge>
          </div>
          <Button variant="outline" size="sm" className="w-full" onClick={onSignOut}>
            <LogOut data-icon="inline-start" />
            Sign out
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center gap-3 border-b bg-card px-4 py-3">
          <div className="flex items-center gap-2 md:hidden">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Coffee className="size-4" />
            </div>
            <span className="text-sm font-semibold">Roast &amp; Co.</span>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <Select
              value={selectedCafe?.id}
              onValueChange={(value) => selectCafe(value as string)}
              items={cafes.map((cafe) => ({ value: cafe.id, label: cafe.name }))}
            >
              <SelectTrigger className="h-9 w-[150px]" aria-label="Café">
                <SelectValue placeholder="Café" />
              </SelectTrigger>
              <SelectContent>
<SelectGroup>
                {cafes.map((cafe) => (
                  <SelectItem key={cafe.id} value={cafe.id}>
                    {cafe.name}
                  </SelectItem>
                ))}
              </SelectGroup>
</SelectContent>
            </Select>
            <Button variant="ghost" size="sm" className="md:hidden" onClick={onSignOut} aria-label="Sign out">
              <LogOut />
            </Button>
          </div>
        </header>

        <nav className="flex gap-1 overflow-x-auto border-b bg-card px-3 py-2 md:hidden" aria-label="Console">
          {links.map((entry) => {
            const active = pathname === entry.href;
            const Icon = entry.icon;
            return (
              <Link
                key={entry.href}
                href={entry.href}
                aria-current={active ? "page" : undefined}
                className={`flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs ${
                  active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
                }`}
              >
                <Icon className="size-3.5" />
                {entry.label}
              </Link>
            );
          })}
        </nav>

        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
