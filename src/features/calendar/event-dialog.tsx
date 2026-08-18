"use client";

import * as React from "react";
import { toast } from "sonner";
import { Bell, Clock, MapPin, Repeat, Trash2, Users } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useApp } from "@/contexts/app-context";
import { useAuth } from "@/contexts/auth-context";
import { EVENT_CATEGORY_META } from "@/constants";
import { cn, todayISO } from "@/lib/utils";
import type { CalendarEvent, EventCategory } from "@/types";

function splitISO(iso: string) {
  const d = new Date(iso);
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return { date, time };
}
function joinISO(date: string, time: string) {
  return new Date(`${date}T${time || "00:00"}`).toISOString();
}

const CATEGORIES = Object.keys(EVENT_CATEGORY_META) as EventCategory[];
const REMINDERS = [
  { v: 0, label: "No reminder" },
  { v: 10, label: "10 minutes before" },
  { v: 15, label: "15 minutes before" },
  { v: 30, label: "30 minutes before" },
  { v: 60, label: "1 hour before" },
  { v: 1440, label: "1 day before" },
];

export function EventDialog({
  open,
  onOpenChange,
  event,
  defaultStart,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  event?: CalendarEvent | null;
  defaultStart?: string | null;
}) {
  const { addEvent, updateEvent, deleteEvent } = useApp();
  const { user } = useAuth();

  const initial = React.useMemo(() => {
    const base = defaultStart ? new Date(defaultStart) : new Date();
    const startISO = event?.start ?? base.toISOString();
    const endBase = new Date(startISO);
    endBase.setHours(endBase.getHours() + 1);
    const endISO = event?.end ?? endBase.toISOString();
    const s = splitISO(startISO);
    const e = splitISO(endISO);
    return {
      title: event?.title ?? "",
      category: event?.category ?? ("meeting" as EventCategory),
      allDay: event?.allDay ?? false,
      startDate: s.date,
      startTime: s.time,
      endDate: e.date,
      endTime: e.time,
      location: event?.location ?? "",
      description: event?.description ?? "",
      reminderMinutes: event?.reminderMinutes ?? 15,
      recurrence: event?.recurrence ?? "none",
    };
  }, [event, defaultStart]);

  const [form, setForm] = React.useState(initial);
  React.useEffect(() => setForm(initial), [initial]);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const save = () => {
    if (!form.title.trim()) {
      toast.error("Give your event a title");
      return;
    }
    const payload = {
      title: form.title.trim(),
      category: form.category,
      allDay: form.allDay,
      start: form.allDay ? form.startDate : joinISO(form.startDate, form.startTime),
      end: form.allDay ? form.endDate : joinISO(form.endDate, form.endTime),
      location: form.location,
      description: form.description,
      ownerId: user!.id,
      reminderMinutes: form.reminderMinutes,
      recurrence: form.recurrence,
    };
    if (event) {
      updateEvent(event.id, payload);
      toast.success("Event updated");
    } else {
      addEvent(payload);
      toast.success("Event created");
    }
    onOpenChange(false);
  };

  const remove = () => {
    if (event) {
      deleteEvent(event.id);
      toast.success("Event deleted");
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{event ? "Edit Event" : "New Event"}</DialogTitle>
        </DialogHeader>

        <div className="max-h-[60vh] space-y-4 overflow-y-auto pr-1">
          <div className="space-y-1.5">
            <Label>Title</Label>
            <Input
              autoFocus
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              placeholder="Event title"
            />
          </div>

          <div className="space-y-1.5">
            <Label>Category</Label>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((c) => {
                const meta = EVENT_CATEGORY_META[c];
                const active = form.category === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => set("category", c)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all",
                      active ? "border-transparent text-white shadow-sm" : "hover:bg-accent"
                    )}
                    style={active ? { background: meta.hex } : undefined}
                  >
                    <span className="size-2 rounded-full" style={{ background: active ? "white" : meta.hex }} />
                    {meta.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Clock className="size-4 text-muted-foreground" /> All-day event
            </div>
            <Switch checked={form.allDay} onCheckedChange={(v) => set("allDay", v)} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Starts</Label>
              <Input type="date" min={todayISO()} value={form.startDate} onChange={(e) => set("startDate", e.target.value)} />
            </div>
            {!form.allDay && (
              <div className="space-y-1.5">
                <Label>&nbsp;</Label>
                <Input type="time" value={form.startTime} onChange={(e) => set("startTime", e.target.value)} />
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Ends</Label>
              <Input type="date" min={form.startDate || todayISO()} value={form.endDate} onChange={(e) => set("endDate", e.target.value)} />
            </div>
            {!form.allDay && (
              <div className="space-y-1.5">
                <Label>&nbsp;</Label>
                <Input type="time" value={form.endTime} onChange={(e) => set("endTime", e.target.value)} />
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5"><MapPin className="size-3.5" /> Location</Label>
            <Input value={form.location} onChange={(e) => set("location", e.target.value)} placeholder="Conf Room A / Zoom link" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5"><Bell className="size-3.5" /> Reminder</Label>
              <Select value={String(form.reminderMinutes)} onValueChange={(v) => set("reminderMinutes", Number(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {REMINDERS.map((r) => (
                    <SelectItem key={r.v} value={String(r.v)}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5"><Repeat className="size-3.5" /> Repeat</Label>
              <Select value={form.recurrence} onValueChange={(v) => set("recurrence", v as NonNullable<CalendarEvent["recurrence"]>)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Does not repeat</SelectItem>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5"><Users className="size-3.5" /> Description</Label>
            <Textarea rows={2} value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="Agenda, notes…" />
          </div>
        </div>

        <DialogFooter className="sm:justify-between">
          {event ? (
            <Button variant="ghost" onClick={remove} className="text-destructive hover:bg-destructive/10">
              <Trash2 className="size-4" /> Delete
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={save}>{event ? "Save changes" : "Create event"}</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
