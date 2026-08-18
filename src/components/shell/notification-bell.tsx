"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  Bell,
  Calendar,
  CheckCheck,
  MessageSquare,
  ShieldCheck,
  Clock3,
  Reply,
  AlarmClock,
  Info,
  MessageCircleWarning,
  RotateCcw,
  BadgeCheck,
  UserPlus,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn, timeAgo } from "@/lib/utils";
import { useApp } from "@/contexts/app-context";
import type { NotificationType } from "@/types";

const ICONS: Record<NotificationType, React.ElementType> = {
  meeting_reminder: Calendar,
  review_request: Clock3,
  comment_added: MessageSquare,
  reply_added: Reply,
  deadline_reminder: AlarmClock,
  event_reminder: Calendar,
  approval: ShieldCheck,
  remark_added: MessageCircleWarning,
  rework_requested: RotateCcw,
  work_verified: BadgeCheck,
  task_assigned: UserPlus,
  delayed_work: TriangleAlert,
  system: Info,
};

export function NotificationBell() {
  const [open, setOpen] = React.useState(false);
  const { notifications, markNotificationRead, markAllNotificationsRead } = useApp();
  const unread = notifications.filter((n) => !n.read).length;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Notifications" className="relative">
              <Bell className="size-[1.15rem]" />
              <AnimatePresence>
                {unread > 0 && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                    className="absolute right-1.5 top-1.5 flex size-4 items-center justify-center rounded-full bg-destructive text-[9px] font-bold text-destructive-foreground ring-2 ring-background"
                  >
                    {unread > 9 ? "9+" : unread}
                  </motion.span>
                )}
              </AnimatePresence>
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>Notifications</TooltipContent>
      </Tooltip>

      <PopoverContent align="end" className="w-[380px] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div>
            <p className="text-sm font-semibold">Notifications</p>
            <p className="text-xs text-muted-foreground">
              {unread > 0 ? `${unread} unread` : "You're all caught up"}
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 text-xs"
            onClick={markAllNotificationsRead}
            disabled={unread === 0}
          >
            <CheckCheck className="size-3.5" /> Mark all read
          </Button>
        </div>

        <ScrollArea className="h-[360px]">
          <div className="divide-y">
            {notifications.length === 0 && (
              <div className="px-4 py-10 text-center text-sm text-muted-foreground">
                No notifications
              </div>
            )}
            {notifications.map((n) => {
              const Icon = ICONS[n.type];
              return (
                <button
                  key={n.id}
                  onClick={() => markNotificationRead(n.id)}
                  className={cn(
                    "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-accent/60",
                    !n.read && "bg-primary/[0.04]"
                  )}
                >
                  <div
                    className={cn(
                      "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full",
                      n.read ? "bg-muted text-muted-foreground" : "bg-primary/12 text-primary"
                    )}
                  >
                    <Icon className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={cn("text-sm", !n.read && "font-medium")}>{n.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{n.body}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">{timeAgo(n.createdAt)}</p>
                  </div>
                  {!n.read && <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" />}
                </button>
              );
            })}
          </div>
        </ScrollArea>

        <div className="border-t p-2">
          <Button asChild variant="ghost" className="w-full justify-center text-sm" onClick={() => setOpen(false)}>
            <Link href="/notifications">View all notifications</Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
