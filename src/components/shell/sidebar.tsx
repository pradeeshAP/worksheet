"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { LifeBuoy, LogOut } from "lucide-react";
import { NAV_ITEMS } from "@/constants/nav";
import { COMPANY } from "@/constants";
import { Logo } from "@/components/shared/logo";
import { UserAvatar } from "@/components/shared/user-avatar";
import { RoleBadge } from "@/components/shared/badges";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { useApp } from "@/contexts/app-context";
import { usePermissions } from "@/hooks/use-permissions";
import { useVisibility } from "@/hooks/use-visibility";

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { can } = usePermissions();
  const { canViewOthers } = useVisibility();
  const { workUpdates, notifications } = useApp();

  const pendingReviews = workUpdates.filter((w) => w.reviewStatus === "pending" && !w.isDraft).length;
  const unreadNotifications = notifications.filter((n) => !n.read).length;
  const badgeValue = (key?: string) =>
    key === "pendingReviews" ? pendingReviews : key === "unreadNotifications" ? unreadNotifications : 0;

  // The Employees directory is available to admins, to anyone granted the
  // directory permission, and to managers who can see a team's work updates.
  const items = NAV_ITEMS.filter((item) =>
    item.requires === "canViewOtherEmployees"
      ? can("canViewOtherEmployees") || canViewOthers
      : !item.requires || can(item.requires)
  );

  if (!user) return null;

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex h-16 items-center border-b border-sidebar-border px-5">
        <Link href="/dashboard" onClick={onNavigate}>
          <Logo />
        </Link>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Workspace
        </p>
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + "/");
          const count = badgeValue(item.badgeKey);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "text-sidebar-primary-foreground"
                  : "text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              )}
            >
              {active && (
                <motion.span
                  layoutId="sidebar-active"
                  className="absolute inset-0 rounded-lg bg-sidebar-primary shadow-sm"
                  transition={{ type: "spring", stiffness: 400, damping: 34 }}
                />
              )}
              <item.icon className={cn("relative z-10 size-[18px] shrink-0")} />
              <span className="relative z-10 flex-1 truncate">{item.label}</span>
              {count > 0 && (
                <Badge
                  variant={active ? "secondary" : "default"}
                  className="relative z-10 h-5 min-w-5 justify-center px-1.5 tabular-nums"
                >
                  {count}
                </Badge>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <div className="mb-2 rounded-lg bg-sidebar-accent/60 p-3">
          <div className="flex items-center gap-2 text-xs font-medium">
            <LifeBuoy className="size-4 text-primary" />
            Need help?
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Reach the {COMPANY.shortName} IT desk at ext. 4040.
          </p>
        </div>

        <div className="flex items-center gap-2.5 rounded-lg p-2">
          <UserAvatar employee={user} className="size-9" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium">{user.name}</div>
            <div className="mt-0.5">
              <RoleBadge role={user.role} />
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Log out"
            onClick={logout}
            className="text-muted-foreground hover:text-destructive"
          >
            <LogOut className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
