"use client";

import * as React from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import listPlugin from "@fullcalendar/list";
import interactionPlugin from "@fullcalendar/interaction";
import type { EventClickArg, EventDropArg, DateSelectArg } from "@fullcalendar/core";
import type { EventResizeDoneArg } from "@fullcalendar/interaction";
import { toast } from "sonner";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { PageHeader } from "@/components/shared/page-header";
import { MiniCalendar } from "@/components/shared/mini-calendar";
import { EventDialog } from "./event-dialog";
import { EventDetails } from "./event-details";
import { useApp } from "@/contexts/app-context";
import { EVENT_CATEGORY_META } from "@/constants";
import { cn, formatDate } from "@/lib/utils";
import type { CalendarEvent, EventCategory } from "@/types";

const VIEWS = [
  { id: "dayGridMonth", label: "Month" },
  { id: "timeGridWeek", label: "Week" },
  { id: "timeGridDay", label: "Day" },
  { id: "listWeek", label: "Agenda" },
  { id: "listMonth", label: "Timeline" },
];

const CATEGORIES = Object.keys(EVENT_CATEGORY_META) as EventCategory[];

export function CalendarView() {
  const { events, updateEvent } = useApp();
  const calRef = React.useRef<FullCalendar>(null);

  const [activeView, setActiveView] = React.useState("dayGridMonth");
  const [title, setTitle] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [enabled, setEnabled] = React.useState<Set<EventCategory>>(new Set(CATEGORIES));

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [detailsOpen, setDetailsOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CalendarEvent | null>(null);
  const [detailEvent, setDetailEvent] = React.useState<CalendarEvent | null>(null);
  const [defaultStart, setDefaultStart] = React.useState<string | null>(null);

  const api = () => calRef.current?.getApi();

  const syncTitle = React.useCallback(() => {
    const a = api();
    if (a) setTitle(a.view.title);
  }, []);

  React.useEffect(() => {
    syncTitle();
  }, [syncTitle]);

  const filtered = React.useMemo(
    () =>
      events.filter((e) => {
        if (!enabled.has(e.category)) return false;
        if (search && !`${e.title} ${e.description ?? ""} ${e.location ?? ""}`.toLowerCase().includes(search.toLowerCase()))
          return false;
        return true;
      }),
    [events, enabled, search]
  );

  const fcEvents = filtered.map((e) => ({
    id: e.id,
    title: e.title,
    start: e.start,
    end: e.end,
    allDay: e.allDay,
    backgroundColor: EVENT_CATEGORY_META[e.category].hex,
    borderColor: EVENT_CATEGORY_META[e.category].hex,
    textColor: "#fff",
    extendedProps: { category: e.category },
  }));

  const changeView = (v: string) => {
    setActiveView(v);
    api()?.changeView(v);
    setTimeout(syncTitle, 0);
  };

  const nav = (dir: "prev" | "next" | "today") => {
    const a = api();
    if (!a) return;
    a[dir]();
    syncTitle();
  };

  const toggleCategory = (c: EventCategory) => {
    setEnabled((prev) => {
      const next = new Set(prev);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      return next;
    });
  };

  const handleSelect = (arg: DateSelectArg) => {
    setEditing(null);
    setDefaultStart(arg.startStr);
    setDialogOpen(true);
    api()?.unselect();
  };

  const handleEventClick = (arg: EventClickArg) => {
    const found = events.find((e) => e.id === arg.event.id);
    if (found) {
      setDetailEvent(found);
      setDetailsOpen(true);
    }
  };

  const handleDrop = (arg: EventDropArg | EventResizeDoneArg) => {
    const found = events.find((e) => e.id === arg.event.id);
    if (!found) return;
    updateEvent(found.id, {
      start: arg.event.start?.toISOString() ?? found.start,
      end: arg.event.end?.toISOString() ?? found.end,
    });
    toast.success("Event rescheduled", { description: found.title });
  };

  const upcoming = React.useMemo(
    () =>
      [...events]
        .filter((e) => new Date(e.end).getTime() >= Date.now())
        .sort((a, b) => +new Date(a.start) - +new Date(b.start))
        .slice(0, 6),
    [events]
  );

  const openNew = () => {
    setEditing(null);
    setDefaultStart(new Date().toISOString());
    setDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Calendar"
        description="Plan meetings, deadlines and company events across your teams."
        icon={CalendarDays}
        actions={
          <Button onClick={openNew}>
            <Plus className="size-4" /> Quick Add
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[280px_1fr]">
        {/* Sidebar */}
        <div className="order-2 space-y-6 xl:order-1">
          <Card>
            <CardContent className="pt-6">
              <MiniCalendar
                events={events}
                onSelect={(d) => {
                  api()?.gotoDate(d);
                  syncTitle();
                }}
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3 pt-6">
              <p className="text-sm font-semibold">Categories</p>
              <div className="space-y-2">
                {CATEGORIES.map((c) => {
                  const meta = EVENT_CATEGORY_META[c];
                  const count = events.filter((e) => e.category === c).length;
                  return (
                    <label key={c} className="flex cursor-pointer items-center gap-2.5">
                      <Checkbox
                        checked={enabled.has(c)}
                        onCheckedChange={() => toggleCategory(c)}
                        style={{ ["--primary" as string]: meta.hex }}
                      />
                      <span className="size-2.5 rounded-full" style={{ background: meta.hex }} />
                      <span className="flex-1 text-sm">{meta.label}</span>
                      <span className="text-xs text-muted-foreground">{count}</span>
                    </label>
                  );
                })}
              </div>
              <Separator />
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" className="flex-1 text-xs" onClick={() => setEnabled(new Set(CATEGORIES))}>
                  Select all
                </Button>
                <Button variant="ghost" size="sm" className="flex-1 text-xs" onClick={() => setEnabled(new Set())}>
                  Clear
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3 pt-6">
              <p className="text-sm font-semibold">Upcoming Events</p>
              <div className="space-y-2.5">
                {upcoming.map((e) => {
                  const meta = EVENT_CATEGORY_META[e.category];
                  return (
                    <button
                      key={e.id}
                      onClick={() => {
                        setDetailEvent(e);
                        setDetailsOpen(true);
                      }}
                      className="flex w-full gap-2.5 rounded-lg p-1.5 text-left transition-colors hover:bg-accent/60"
                    >
                      <span className="mt-1 size-2.5 shrink-0 rounded-full" style={{ background: meta.hex }} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{e.title}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {e.allDay
                            ? formatDate(e.start)
                            : `${formatDate(e.start, { day: "numeric", month: "short" })} · ${new Date(e.start).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Calendar */}
        <Card className="order-1 overflow-hidden xl:order-2">
          <CardContent className="space-y-4 pt-6">
            {/* Custom toolbar */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="icon-sm" onClick={() => nav("prev")} aria-label="Previous">
                    <ChevronLeft className="size-4" />
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => nav("today")}>
                    Today
                  </Button>
                  <Button variant="outline" size="icon-sm" onClick={() => nav("next")} aria-label="Next">
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
                <h2 className="text-base font-semibold tracking-tight">{title}</h2>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search events…"
                    className="h-8 w-36 pl-8 text-sm sm:w-44"
                  />
                </div>
                <div className="flex items-center gap-0.5 rounded-lg border p-1">
                  {VIEWS.map((v) => (
                    <button
                      key={v.id}
                      onClick={() => changeView(v.id)}
                      className={cn(
                        "rounded-md px-2 py-1 text-xs font-medium transition-colors",
                        activeView === v.id ? "bg-secondary text-secondary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="fc-shell">
              <FullCalendar
                ref={calRef}
                plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
                initialView={activeView}
                headerToolbar={false}
                events={fcEvents}
                height="auto"
                nowIndicator
                editable
                selectable
                selectMirror
                dayMaxEvents={3}
                weekends
                eventClick={handleEventClick}
                select={handleSelect}
                eventDrop={handleDrop}
                eventResize={handleDrop}
                datesSet={syncTitle}
                slotMinTime="07:00:00"
                slotMaxTime="21:00:00"
                eventTimeFormat={{ hour: "numeric", minute: "2-digit", meridiem: "short" }}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <EventDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        event={editing}
        defaultStart={defaultStart}
      />
      <EventDetails
        event={detailEvent}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        onEdit={(e) => {
          setDetailsOpen(false);
          setEditing(e);
          setDefaultStart(null);
          setDialogOpen(true);
        }}
      />
    </div>
  );
}
