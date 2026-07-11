"use client";

import * as React from "react";
import { COMPANY } from "@/constants";

export interface ClockParts {
  time: string; // 02:45:09
  meridiem: string; // PM
  date: string; // Saturday, 11 July 2026
  shortDate: string; // 11 Jul 2026
  day: string; // Saturday
  timezone: string;
  mounted: boolean;
}

/**
 * Live-updating clock. `mounted` guards against SSR hydration mismatch —
 * render placeholders until the first client tick.
 */
export function useClock(): ClockParts {
  const [now, setNow] = React.useState<Date | null>(null);

  React.useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!now) {
    return {
      time: "--:--:--",
      meridiem: "--",
      date: "",
      shortDate: "",
      day: "",
      timezone: COMPANY.timezone,
      mounted: false,
    };
  }

  const time = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(now);
  const [clock, meridiem] = time.split(" ");

  return {
    time: clock,
    meridiem: meridiem ?? "",
    date: new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(now),
    shortDate: new Intl.DateTimeFormat("en-US", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(now),
    day: new Intl.DateTimeFormat("en-US", { weekday: "long" }).format(now),
    timezone: COMPANY.timezone,
    mounted: true,
  };
}
