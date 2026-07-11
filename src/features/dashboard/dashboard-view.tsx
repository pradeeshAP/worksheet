"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  FileClock,
  ListChecks,
  MessageSquare,
  Plus,
  Search,
  Timer,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { StatCard } from "@/components/shared/stat-card";
import { PageHeader } from "@/components/shared/page-header";
import { UserAvatar } from "@/components/shared/user-avatar";
import { PriorityBadge, ReviewStatusBadge, WorkStatusBadge } from "@/components/shared/badges";
import { ClockWidget } from "@/components/shell/digital-clock";
import { MiniCalendar } from "@/components/shared/mini-calendar";
import { AttendanceWidget } from "@/features/attendance/attendance-widget";
import { EmployeeActivityChart, ProductivityBarChart, WorkTrendChart } from "./charts";
import { useApp } from "@/contexts/app-context";
import { useAuth } from "@/contexts/auth-context";
import { EVENT_CATEGORY_META } from "@/constants";
import {
  getEmployeeActivity,
  getMonthlyProductivity,
  getWeeklyProductivity,
  getWorkTrend,
} from "@/lib/analytics";
import { cn, formatDate, timeAgo } from "@/lib/utils";

function useToday() {
  return React.useMemo(() => new Date().toISOString().slice(0, 10), []);
}

export function DashboardView() {
  const { user } = useAuth();
  const router = useRouter();
  const { workUpdates, events, employees, activities, attendance, getEmployee } = useApp();
  const today = useToday();
  const [greeting, setGreeting] = React.useState("Welcome back");
  const [empQuery, setEmpQuery] = React.useState("");

  React.useEffect(() => {
    const h = new Date().getHours();
    setGreeting(h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening");
  }, []);

  const submitted = workUpdates.filter((w) => !w.isDraft);
  const todaysUpdates = submitted.filter((w) => w.date === today);
  const pendingReviews = submitted.filter((w) => w.reviewStatus === "pending");
  const completedToday = todaysUpdates.filter((w) => w.status === "completed");
  const activeEmployees = employees.filter((e) => e.status === "active");

  const now = Date.now();
  const meetingsToday = events.filter(
    (e) => e.category === "meeting" && e.start.slice(0, 10) === today
  );
  const upcomingDeadlines = events
    .filter((e) => e.category === "deadline" && new Date(e.start).getTime() >= now - 86400000)
    .sort((a, b) => +new Date(a.start) - +new Date(b.start));
  const upcomingEvents = [...events]
    .filter((e) => new Date(e.end).getTime() >= now)
    .sort((a, b) => +new Date(a.start) - +new Date(b.start))
    .slice(0, 5);

  const recentComments = submitted
    .flatMap((w) => w.comments.map((c) => ({ ...c, work: w })))
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
    .slice(0, 4);

  const recentUpdates = [...submitted]
    .sort((a, b) => +new Date(b.submittedAt ?? b.date) - +new Date(a.submittedAt ?? a.date))
    .slice(0, 5);

  const trend = React.useMemo(() => getWorkTrend(submitted, 14), [submitted]);
  const weekly = React.useMemo(() => getWeeklyProductivity(submitted), [submitted]);
  const monthly = React.useMemo(() => getMonthlyProductivity(submitted), [submitted]);
  const activity = React.useMemo(() => getEmployeeActivity(submitted, employees), [submitted, employees]);

  // Attendance — derived from live clock-in records
  const todaysAttendance = attendance.filter((a) => a.date === today);
  const clockedInIds = new Set(
    todaysAttendance.filter((a) => a.clockIn && !a.clockOut).map((a) => a.employeeId)
  );
  const onBreakCount = todaysAttendance.filter(
    (a) => a.clockIn && !a.clockOut && a.breaks.some((b) => b.end === null)
  ).length;
  const present = clockedInIds.size;
  const onLeave = employees.filter((e) => e.status === "on_leave").length;
  const absent = Math.max(activeEmployees.length - present - onLeave, 0);

  const empResults = empQuery
    ? employees
        .filter(
          (e) =>
            e.name.toLowerCase().includes(empQuery.toLowerCase()) ||
            e.department.toLowerCase().includes(empQuery.toLowerCase()) ||
            e.employeeId.toLowerCase().includes(empQuery.toLowerCase())
        )
        .slice(0, 5)
    : [];

  const stats = [
    { label: "Today's Updates", value: todaysUpdates.length, icon: ListChecks, accent: "primary" as const, hint: `${activeEmployees.length - present} pending`, trend: { value: 12, positive: true } },
    { label: "Pending Reviews", value: pendingReviews.length, icon: FileClock, accent: "warning" as const, hint: "awaiting action" },
    { label: "Completed Today", value: completedToday.length, icon: CheckCircle2, accent: "success" as const, trend: { value: 8, positive: true } },
    { label: "Employees Working", value: `${present}/${activeEmployees.length}`, icon: UserCheck, accent: "info" as const, hint: "checked in" },
    { label: "Meetings Today", value: meetingsToday.length, icon: Clock3, accent: "primary" as const, hint: "scheduled" },
    { label: "Upcoming Deadlines", value: upcomingDeadlines.length, icon: Timer, accent: "destructive" as const, hint: "this week" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${greeting}, ${user?.name.split(" ")[0]} 👋`}
        description={`Here's what's happening across ${employees.length} teammates today.`}
        actions={
          <>
            <Button variant="outline" onClick={() => router.push("/calendar")}>
              <CalendarPlus className="size-4" /> Add Event
            </Button>
            <Button onClick={() => router.push("/work-updates/new")}>
              <Plus className="size-4" /> New Update
            </Button>
          </>
        }
      />

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {stats.map((s, i) => (
          <StatCard key={s.label} {...s} index={i} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main column */}
        <div className="space-y-6 lg:col-span-2">
          {/* Productivity charts */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="size-4 text-primary" /> Productivity Insights
                </CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">Work submissions and output over time.</p>
              </div>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="daily">
                <TabsList>
                  <TabsTrigger value="daily">Daily Trend</TabsTrigger>
                  <TabsTrigger value="weekly">Weekly</TabsTrigger>
                  <TabsTrigger value="monthly">Monthly</TabsTrigger>
                </TabsList>
                <TabsContent value="daily" className="pt-4">
                  <div className="mb-3 flex items-center gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-chart-1" /> Submitted</span>
                    <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-chart-5" /> Completed</span>
                  </div>
                  <WorkTrendChart data={trend} />
                </TabsContent>
                <TabsContent value="weekly" className="pt-4">
                  <p className="mb-2 text-xs text-muted-foreground">Average completion by weekday (%)</p>
                  <ProductivityBarChart data={weekly} />
                </TabsContent>
                <TabsContent value="monthly" className="pt-4">
                  <p className="mb-2 text-xs text-muted-foreground">Hours logged per week</p>
                  <ProductivityBarChart data={monthly} dataKey="hours" name="Hours" suffix="" />
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          {/* Recent work updates */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <ListChecks className="size-4 text-primary" /> Recent Work Updates
              </CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link href="/work-updates">View all <ArrowRight className="size-3.5" /></Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-1">
              {recentUpdates.map((w) => {
                const emp = getEmployee(w.employeeId);
                return (
                  <button
                    key={w.id}
                    onClick={() => router.push(`/work-updates?id=${w.id}`)}
                    className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-accent/60"
                  >
                    {emp && <UserAvatar employee={emp} className="size-9" />}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{w.task}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {emp?.name} · {w.project} · {formatDate(w.date)}
                      </p>
                    </div>
                    <div className="hidden items-center gap-2 sm:flex">
                      <PriorityBadge priority={w.priority} />
                      <WorkStatusBadge status={w.status} />
                    </div>
                    <ReviewStatusBadge status={w.reviewStatus} />
                  </button>
                );
              })}
            </CardContent>
          </Card>

          {/* Recent activity + comments */}
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Recent Activity</CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="relative space-y-4 before:absolute before:left-[15px] before:top-1 before:h-[calc(100%-1rem)] before:w-px before:bg-border">
                  {activities.slice(0, 6).map((a) => {
                    const actor = getEmployee(a.actorId);
                    return (
                      <li key={a.id} className="relative flex gap-3">
                        {actor && <UserAvatar employee={actor} className="size-8 ring-2 ring-card" />}
                        <div className="min-w-0 flex-1 pt-0.5">
                          <p className="text-sm leading-snug">
                            <span className="font-medium">{actor?.name.split(" ")[0]}</span>{" "}
                            <span className="text-muted-foreground">{a.action}</span>{" "}
                            <span className="font-medium">{a.target}</span>
                          </p>
                          <p className="text-[11px] text-muted-foreground">{timeAgo(a.createdAt)}</p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <MessageSquare className="size-4 text-primary" /> Recent Comments
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {recentComments.length === 0 && (
                  <p className="py-6 text-center text-sm text-muted-foreground">No comments yet.</p>
                )}
                {recentComments.map((c) => {
                  const author = getEmployee(c.authorId);
                  return (
                    <button
                      key={c.id}
                      onClick={() => router.push(`/work-updates?id=${c.work.id}`)}
                      className="flex w-full gap-2.5 rounded-lg p-1.5 text-left transition-colors hover:bg-accent/60"
                    >
                      {author && <UserAvatar employee={author} className="size-7" />}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs">
                          <span className="font-medium">{author?.name.split(" ")[0]}</span>{" "}
                          <span className="text-muted-foreground">on {c.work.project}</span>
                        </p>
                        <p className="line-clamp-2 text-xs text-muted-foreground">{c.body}</p>
                        <p className="text-[11px] text-muted-foreground">{timeAgo(c.createdAt)}</p>
                      </div>
                    </button>
                  );
                })}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Side column */}
        <div className="space-y-6">
          <AttendanceWidget />

          <ClockWidget />

          {/* Attendance */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="size-4 text-primary" /> Team Attendance
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-4 gap-2 text-center">
                {[
                  { label: "Present", value: present, cls: "text-success" },
                  { label: "On Break", value: onBreakCount, cls: "text-warning" },
                  { label: "On Leave", value: onLeave, cls: "text-info" },
                  { label: "Absent", value: absent, cls: "text-destructive" },
                ].map((a) => (
                  <div key={a.label} className="rounded-lg border bg-card p-3">
                    <div className={cn("text-xl font-semibold tabular-nums", a.cls)}>{a.value}</div>
                    <div className="text-[11px] text-muted-foreground">{a.label}</div>
                  </div>
                ))}
              </div>
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-muted-foreground">Attendance rate</span>
                  <span className="font-medium">
                    {Math.round((present / Math.max(activeEmployees.length, 1)) * 100)}%
                  </span>
                </div>
                <Progress value={(present / Math.max(activeEmployees.length, 1)) * 100} indicatorClassName="bg-success" />
              </div>
            </CardContent>
          </Card>

          {/* Mini calendar + upcoming */}
          <Card>
            <CardContent className="pt-6">
              <MiniCalendar events={events} onSelect={() => router.push("/calendar")} />
              <Separator className="my-4" />
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-semibold">Upcoming</p>
                <Button asChild variant="ghost" size="sm" className="h-7 text-xs">
                  <Link href="/calendar">Calendar</Link>
                </Button>
              </div>
              <div className="space-y-2">
                {upcomingEvents.map((e) => {
                  const meta = EVENT_CATEGORY_META[e.category];
                  return (
                    <div key={e.id} className="flex items-center gap-2.5">
                      <span className="size-2.5 shrink-0 rounded-full" style={{ background: meta.hex }} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm">{e.title}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {e.allDay ? formatDate(e.start) : `${formatDate(e.start)} · ${new Date(e.start).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Employee activity */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Top Contributors</CardTitle>
              <p className="text-xs text-muted-foreground">By updates submitted</p>
            </CardHeader>
            <CardContent>
              <EmployeeActivityChart data={activity} />
            </CardContent>
          </Card>

          {/* Quick employee search */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Quick Employee Search</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={empQuery}
                  onChange={(e) => setEmpQuery(e.target.value)}
                  placeholder="Search by name, dept, ID…"
                  className="pl-9"
                />
              </div>
              <div className="space-y-1">
                {empResults.map((e) => (
                  <button
                    key={e.id}
                    onClick={() => router.push(`/employees/${e.id}`)}
                    className="flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors hover:bg-accent/60"
                  >
                    <UserAvatar employee={e} className="size-8" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{e.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{e.designation}</p>
                    </div>
                    <Badge variant="muted" className="text-[10px]">{e.employeeId}</Badge>
                  </button>
                ))}
                {empQuery && empResults.length === 0 && (
                  <p className="py-3 text-center text-sm text-muted-foreground">No matches found.</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
