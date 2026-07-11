"use client";

import * as React from "react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { Coffee, LogIn, LogOut, Play, Timer } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useApp } from "@/contexts/app-context";
import { useAuth } from "@/contexts/auth-context";
import {
  ATTENDANCE_STATE_META,
  attendanceState,
  breakMs,
  formatDuration,
  formatDurationShort,
  workedMs,
} from "@/lib/attendance";
import { cn } from "@/lib/utils";

export function AttendanceWidget() {
  const { user } = useAuth();
  const { getAttendance, clockIn, clockOut, startBreak, endBreak } = useApp();
  const [now, setNow] = React.useState(() => Date.now());

  React.useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!user) return null;
  const rec = getAttendance(user.id);
  const state = attendanceState(rec);
  const meta = ATTENDANCE_STATE_META[state];
  const worked = workedMs(rec, now);
  const brk = breakMs(rec, now);

  const clockInTime = rec?.clockIn
    ? new Date(rec.clockIn).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    : "—";
  const clockOutTime = rec?.clockOut
    ? new Date(rec.clockOut).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    : "—";

  const act = {
    in: () => {
      clockIn(user.id);
      toast.success("Clocked in", { description: "Have a productive day!" });
    },
    out: () => {
      clockOut(user.id);
      toast.success("Clocked out", { description: `Worked ${formatDurationShort(worked)} today.` });
    },
    startBreak: () => {
      startBreak(user.id);
      toast.info("Break started", { description: "Enjoy your break." });
    },
    endBreak: () => {
      endBreak(user.id);
      toast.success("Back to work", { description: "Break ended." });
    },
  };

  return (
    <Card className="overflow-hidden">
      <CardContent className="space-y-4 pt-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Timer className="size-4 text-primary" /> My Attendance
          </div>
          <Badge variant={meta.badge} className="gap-1.5">
            <motion.span
              className={cn("size-1.5 rounded-full", meta.dot)}
              animate={state === "working" ? { opacity: [1, 0.35, 1] } : {}}
              transition={{ repeat: Infinity, duration: 1.6 }}
            />
            {meta.label}
          </Badge>
        </div>

        {/* Live timer */}
        <div className="rounded-xl border bg-muted/30 p-4 text-center">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {state === "clocked_out" ? "Total worked today" : "Time worked today"}
          </p>
          <p
            className={cn(
              "mt-1 font-mono text-3xl font-bold tabular-nums tracking-tight",
              state === "on_break" && "text-warning"
            )}
            suppressHydrationWarning
          >
            {formatDuration(worked)}
          </p>
          <div className="mt-2 flex items-center justify-center gap-4 text-xs text-muted-foreground">
            <span>In: <span className="font-medium text-foreground">{clockInTime}</span></span>
            <span className="flex items-center gap-1">
              <Coffee className="size-3" /> {formatDurationShort(brk)}
            </span>
            <span>Out: <span className="font-medium text-foreground">{clockOutTime}</span></span>
          </div>
        </div>

        {/* Controls */}
        {state === "not_clocked_in" && (
          <Button className="w-full" size="lg" onClick={act.in}>
            <LogIn className="size-4" /> Clock In
          </Button>
        )}

        {state === "working" && (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={act.startBreak}>
              <Coffee className="size-4" /> Start Break
            </Button>
            <Button variant="destructive" onClick={act.out}>
              <LogOut className="size-4" /> Clock Out
            </Button>
          </div>
        )}

        {state === "on_break" && (
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={act.endBreak}>
              <Play className="size-4" /> End Break
            </Button>
            <Button variant="destructive" onClick={act.out}>
              <LogOut className="size-4" /> Clock Out
            </Button>
          </div>
        )}

        {state === "clocked_out" && (
          <Button variant="outline" className="w-full" onClick={act.in}>
            <LogIn className="size-4" /> Clock In Again
          </Button>
        )}

        {/* Break log */}
        {rec && rec.breaks.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">Breaks ({rec.breaks.length})</p>
            <div className="space-y-1">
              {rec.breaks.map((b, i) => (
                <div key={b.id} className="flex items-center justify-between rounded-md bg-muted/40 px-2.5 py-1.5 text-xs">
                  <span className="flex items-center gap-1.5">
                    <Coffee className="size-3 text-warning" /> Break {i + 1}
                  </span>
                  <span className="tabular-nums text-muted-foreground">
                    {new Date(b.start).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                    {" – "}
                    {b.end ? new Date(b.end).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "ongoing"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
