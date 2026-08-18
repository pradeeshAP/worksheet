"use client";

import { Clock } from "lucide-react";
import { useClock } from "@/hooks/use-clock";
import { cn } from "@/lib/utils";

/** Compact clock for the top navbar. */
export function NavClock({ className }: { className?: string }) {
  const { time, meridiem, shortDate, day, mounted } = useClock();
  return (
    <div
      className={cn(
        "hidden items-center gap-3 rounded-lg border bg-card/60 px-3 py-1.5 xl:flex",
        className
      )}
    >
      <Clock className="size-4 text-primary" />
      <div className="leading-tight">
        <div className="flex items-baseline gap-1 font-mono text-sm font-semibold tabular-nums">
          <span suppressHydrationWarning>{time}</span>
          <span className="text-[10px] font-medium text-muted-foreground">{meridiem}</span>
        </div>
        <div className="text-[11px] text-muted-foreground" suppressHydrationWarning>
          {mounted ? `${day.slice(0, 3)}, ${shortDate}` : "—"}
        </div>
      </div>
    </div>
  );
}

/** Large dashboard clock widget. */
export function ClockWidget() {
  const { time, meridiem, date, timezone, day, mounted } = useClock();
  return (
    <div className="relative overflow-hidden rounded-xl border bg-gradient-to-br from-primary/90 to-primary p-5 text-primary-foreground shadow-sm">
      <div className="absolute -right-6 -top-6 size-28 rounded-full bg-white/10 blur-xl" />
      <div className="absolute right-8 bottom-2 size-20 rounded-full bg-white/5 blur-lg" />
      <div className="relative">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-primary-foreground/80">
          <Clock className="size-3.5" /> Local Time · {timezone.split("/")[1]}
        </div>
        <div className="mt-3 flex items-end gap-2">
          <span
            className="font-mono text-4xl font-bold leading-none tabular-nums tracking-tight"
            suppressHydrationWarning
          >
            {time}
          </span>
          <span className="pb-0.5 text-lg font-semibold">{meridiem}</span>
        </div>
        <div className="mt-3 text-sm font-medium text-primary-foreground/90" suppressHydrationWarning>
          {mounted ? date : "Loading…"}
        </div>
        <div className="text-xs text-primary-foreground/70" suppressHydrationWarning>
          {mounted ? day : ""}
        </div>
      </div>
    </div>
  );
}
