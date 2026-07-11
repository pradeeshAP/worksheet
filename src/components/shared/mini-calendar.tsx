"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CalendarEvent } from "@/types";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

export function MiniCalendar({
  events = [],
  selected,
  onSelect,
}: {
  events?: CalendarEvent[];
  selected?: Date;
  onSelect?: (date: Date) => void;
}) {
  const [cursor, setCursor] = React.useState(() => {
    const d = new Date();
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    return d;
  });
  const [today] = React.useState(() => new Date().toISOString().slice(0, 10));

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const eventDays = React.useMemo(() => {
    const set = new Set<string>();
    events.forEach((e) => set.add(e.start.slice(0, 10)));
    return set;
  }, [events]);

  const cells: (Date | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));

  const monthLabel = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(cursor);
  const selKey = selected?.toISOString().slice(0, 10);

  return (
    <div className="select-none">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-semibold">{monthLabel}</p>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" onClick={() => setCursor(new Date(year, month - 1, 1))} aria-label="Previous month">
            <ChevronLeft className="size-4" />
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={() => setCursor(new Date(year, month + 1, 1))} aria-label="Next month">
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((d, i) => (
          <div key={i} className="py-1 text-[10px] font-medium uppercase text-muted-foreground">
            {d}
          </div>
        ))}
        {cells.map((date, i) => {
          if (!date) return <div key={i} />;
          const key = date.toISOString().slice(0, 10);
          const isToday = key === today;
          const isSelected = key === selKey;
          const hasEvent = eventDays.has(key);
          return (
            <button
              key={i}
              onClick={() => onSelect?.(date)}
              className={cn(
                "relative mx-auto flex size-8 items-center justify-center rounded-lg text-xs transition-colors",
                isSelected
                  ? "bg-primary font-semibold text-primary-foreground"
                  : isToday
                  ? "bg-primary/10 font-semibold text-primary"
                  : "hover:bg-accent"
              )}
            >
              {date.getDate()}
              {hasEvent && !isSelected && (
                <span
                  className={cn(
                    "absolute bottom-1 size-1 rounded-full",
                    isToday ? "bg-primary" : "bg-primary/60"
                  )}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
