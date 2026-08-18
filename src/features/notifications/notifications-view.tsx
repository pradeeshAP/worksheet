"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  AlarmClock,
  Bell,
  Calendar,
  CheckCheck,
  Info,
  MessageSquare,
  Reply,
  ShieldCheck,
  Trash2,
  Clock3,
  MessageCircleWarning,
  RotateCcw,
  BadgeCheck,
  UserPlus,
  TriangleAlert,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { UserAvatar } from "@/components/shared/user-avatar";
import { useApp } from "@/contexts/app-context";
import { cn, timeAgo } from "@/lib/utils";
import type { NotificationType } from "@/types";

const ICONS: Record<NotificationType, React.ElementType> = {
  meeting_reminder: Calendar,
  review_request: Clock3,
  remark_added: MessageCircleWarning,
  rework_requested: RotateCcw,
  work_verified: BadgeCheck,
  task_assigned: UserPlus,
  delayed_work: TriangleAlert,
  comment_added: MessageSquare,
  reply_added: Reply,
  deadline_reminder: AlarmClock,
  event_reminder: Calendar,
  approval: ShieldCheck,
  system: Info,
};

const FILTERS = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "review_request", label: "Reviews" },
  { id: "comment_added", label: "Comments" },
  { id: "meeting_reminder", label: "Meetings" },
  { id: "deadline_reminder", label: "Deadlines" },
];

export function NotificationsView() {
  const router = useRouter();
  const { notifications, getEmployee, markNotificationRead, markAllNotificationsRead, deleteNotification } = useApp();
  const [filter, setFilter] = React.useState("all");

  const unread = notifications.filter((n) => !n.read).length;
  const filtered = notifications
    .filter((n) => {
      if (filter === "all") return true;
      if (filter === "unread") return !n.read;
      return n.type === filter;
    })
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Notifications"
        description={unread > 0 ? `You have ${unread} unread notifications.` : "You're all caught up."}
        icon={Bell}
        actions={
          <Button variant="outline" onClick={markAllNotificationsRead} disabled={unread === 0}>
            <CheckCheck className="size-4" /> Mark all read
          </Button>
        }
      />

      <Tabs value={filter} onValueChange={setFilter}>
        <TabsList className="flex-wrap">
          {FILTERS.map((f) => (
            <TabsTrigger key={f.id} value={f.id}>
              {f.label}
              {f.id === "unread" && unread > 0 && (
                <span className="ml-1 rounded-full bg-destructive px-1.5 text-[10px] font-bold text-destructive-foreground">{unread}</span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {filtered.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications" description="Nothing to see here for this filter." />
      ) : (
        <Card>
          <CardContent className="divide-y p-0">
            <AnimatePresence initial={false}>
              {filtered.map((n) => {
                const Icon = ICONS[n.type];
                const actor = n.actorId ? getEmployee(n.actorId) : null;
                return (
                  <motion.div
                    key={n.id}
                    layout
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, height: 0 }}
                    className={cn("group flex items-start gap-3 p-4 transition-colors hover:bg-accent/40", !n.read && "bg-primary/[0.04]")}
                  >
                    <button
                      onClick={() => {
                        markNotificationRead(n.id);
                        if (n.href) router.push(n.href);
                      }}
                      className="flex flex-1 items-start gap-3 text-left"
                    >
                      {actor ? (
                        <UserAvatar employee={actor} className="size-10" />
                      ) : (
                        <div className="flex size-10 items-center justify-center rounded-full bg-primary/12 text-primary">
                          <Icon className="size-5" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className={cn("text-sm", !n.read && "font-semibold")}>{n.title}</p>
                          {!n.read && <span className="size-2 shrink-0 rounded-full bg-primary" />}
                        </div>
                        <p className="mt-0.5 text-sm text-muted-foreground">{n.body}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{timeAgo(n.createdAt)}</p>
                      </div>
                    </button>
                    <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      {!n.read && (
                        <Button variant="ghost" size="icon-sm" onClick={() => markNotificationRead(n.id)} aria-label="Mark read">
                          <CheckCheck className="size-4" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => deleteNotification(n.id)}
                        aria-label="Delete"
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
