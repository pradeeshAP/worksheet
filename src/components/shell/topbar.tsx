"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronRight, LogOut, Menu, Settings, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { UserAvatar } from "@/components/shared/user-avatar";
import { RoleBadge } from "@/components/shared/badges";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { NavClock } from "./digital-clock";
import { GlobalSearch } from "./global-search";
import { NotificationBell } from "./notification-bell";
import { SidebarContent } from "./sidebar";
import { useAuth } from "@/contexts/auth-context";

const LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  "work-updates": "Daily Work Updates",
  calendar: "Calendar",
  employees: "Employees",
  notifications: "Notifications",
  settings: "Settings",
  new: "New",
};

function Breadcrumb() {
  const pathname = usePathname();
  const parts = pathname.split("/").filter(Boolean);
  return (
    <nav className="hidden items-center gap-1 text-sm md:flex">
      <Link href="/dashboard" className="text-muted-foreground transition-colors hover:text-foreground">
        {LABELS.dashboard}
      </Link>
      {parts.length > 0 && parts[0] !== "dashboard" && (
        <>
          <ChevronRight className="size-3.5 text-muted-foreground/60" />
          <span className="font-medium">{LABELS[parts[0]] ?? parts[0]}</span>
          {parts[1] && (
            <>
              <ChevronRight className="size-3.5 text-muted-foreground/60" />
              <span className="max-w-[160px] truncate text-muted-foreground">
                {LABELS[parts[1]] ?? "Details"}
              </span>
            </>
          )}
        </>
      )}
    </nav>
  );
}

export function Topbar() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  if (!user) return null;

  return (
    <header className="glass sticky top-0 z-30 flex h-16 items-center gap-3 border-b px-3 sm:px-5">
      {/* Mobile menu */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
            <Menu className="size-5" />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-[280px] p-0" showClose={false}>
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarContent onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <Breadcrumb />

      <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5 sm:gap-2">
        <div className="hidden sm:block">
          <GlobalSearch />
        </div>
        <NavClock />
        <NotificationBell />
        <ThemeToggle />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="ml-0.5 flex items-center gap-2 rounded-full p-0.5 outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
              <UserAvatar employee={user} className="size-8" ring />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <div className="flex items-center gap-3 p-2">
              <UserAvatar employee={user} className="size-10" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{user.name}</p>
                <p className="truncate text-xs text-muted-foreground">{user.email}</p>
              </div>
            </div>
            <div className="px-2 pb-2">
              <RoleBadge role={user.role} />
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Account</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => router.push(`/employees/${user.id}`)}>
              <User /> My Profile
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push("/settings")}>
              <Settings /> Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={logout}>
              <LogOut /> Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
