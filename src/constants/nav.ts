import {
  Archive,
  Bell,
  CalendarDays,
  CheckSquare,
  LayoutDashboard,
  ListChecks,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Permissions } from "@/types";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Permission required for non-admins to see this item. */
  requires?: keyof Permissions;
  badgeKey?: "pendingReviews" | "unreadNotifications";
}

export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Daily Work Updates", href: "/work-updates", icon: ListChecks, badgeKey: "pendingReviews" },
  { label: "Daily Tasks", href: "/tasks", icon: CheckSquare },
  { label: "Calendar", href: "/calendar", icon: CalendarDays },
  { label: "Archive", href: "/archive", icon: Archive },
  { label: "Employees", href: "/employees", icon: Users, requires: "canViewOtherEmployees" },
  { label: "Notifications", href: "/notifications", icon: Bell, badgeKey: "unreadNotifications" },
  { label: "Settings", href: "/settings", icon: Settings },
];
