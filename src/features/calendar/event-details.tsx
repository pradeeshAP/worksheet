"use client";

import { Bell, CalendarClock, MapPin, Pencil, Repeat, Trash2, Users } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { useApp } from "@/contexts/app-context";
import { EVENT_CATEGORY_META } from "@/constants";
import { formatDate } from "@/lib/utils";
import type { CalendarEvent } from "@/types";

const REMINDER_LABEL: Record<number, string> = {
  0: "No reminder",
  10: "10 min before",
  15: "15 min before",
  30: "30 min before",
  60: "1 hour before",
  1440: "1 day before",
};

export function EventDetails({
  event,
  open,
  onOpenChange,
  onEdit,
}: {
  event: CalendarEvent | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onEdit: (e: CalendarEvent) => void;
}) {
  const { getEmployee, deleteEvent } = useApp();
  if (!event) return null;
  const meta = EVENT_CATEGORY_META[event.category];
  const owner = getEmployee(event.ownerId);

  const timeText = event.allDay
    ? `${formatDate(event.start, { weekday: "long", day: "numeric", month: "long" })} · All day`
    : `${formatDate(event.start, { weekday: "short", day: "numeric", month: "short" })} · ${new Date(event.start).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} – ${new Date(event.end).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;

  const rows = [
    { icon: CalendarClock, value: timeText },
    event.location ? { icon: MapPin, value: event.location } : null,
    event.reminderMinutes !== undefined ? { icon: Bell, value: REMINDER_LABEL[event.reminderMinutes] ?? "Reminder set" } : null,
    event.recurrence && event.recurrence !== "none" ? { icon: Repeat, value: `Repeats ${event.recurrence}` } : null,
  ].filter(Boolean) as { icon: React.ElementType; value: string }[];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <div className="h-1.5 w-full rounded-full" style={{ background: meta.hex }} />
        <DialogHeader>
          <Badge variant="outline" className="w-fit gap-1.5" style={{ color: meta.hex, borderColor: meta.hex }}>
            <span className="size-1.5 rounded-full" style={{ background: meta.hex }} /> {meta.label}
          </Badge>
          <DialogTitle className="text-xl">{event.title}</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          {rows.map((r, i) => (
            <div key={i} className="flex items-center gap-2.5 text-sm">
              <r.icon className="size-4 shrink-0 text-muted-foreground" />
              <span>{r.value}</span>
            </div>
          ))}

          {event.description && (
            <p className="rounded-lg bg-muted/40 p-3 text-sm text-muted-foreground">{event.description}</p>
          )}

          {event.attendees && event.attendees.length > 0 && (
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Users className="size-3.5" /> {event.attendees.length} attendees
              </div>
              <div className="flex -space-x-2">
                {event.attendees.slice(0, 8).map((id) => {
                  const emp = getEmployee(id);
                  return emp ? <UserAvatar key={id} employee={emp} className="size-8" ring /> : null;
                })}
              </div>
            </div>
          )}

          {owner && (
            <p className="text-xs text-muted-foreground">Organized by {owner.name}</p>
          )}
        </div>

        <div className="flex justify-between gap-2 pt-2">
          <Button
            variant="ghost"
            className="text-destructive hover:bg-destructive/10"
            onClick={() => {
              deleteEvent(event.id);
              onOpenChange(false);
            }}
          >
            <Trash2 className="size-4" /> Delete
          </Button>
          <Button onClick={() => onEdit(event)}>
            <Pencil className="size-4" /> Edit
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
