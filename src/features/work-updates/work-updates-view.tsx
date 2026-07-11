"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import {
  CalendarDays,
  LayoutGrid,
  ListChecks,
  Plus,
  Rows3,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { UserAvatar } from "@/components/shared/user-avatar";
import { PriorityBadge, ReviewStatusBadge, WorkStatusBadge } from "@/components/shared/badges";
import { WorkUpdateDrawer } from "./work-update-drawer";
import { useApp } from "@/contexts/app-context";
import { useAuth } from "@/contexts/auth-context";
import { usePermissions } from "@/hooks/use-permissions";
import { useVisibility } from "@/hooks/use-visibility";
import { PROJECTS } from "@/data/projects";
import { cn, formatDate } from "@/lib/utils";
import type { Priority, ReviewStatus, WorkStatus, WorkUpdate } from "@/types";

type ViewMode = "table" | "cards" | "timeline";

export function WorkUpdatesView() {
  const { workUpdates, getEmployee } = useApp();
  const { user } = useAuth();
  const { isSuperAdmin } = usePermissions();
  const { viewableIds, canViewOthers, viewableEmployees } = useVisibility();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [view, setView] = React.useState<ViewMode>("table");
  const [query, setQuery] = React.useState("");
  const [empFilter, setEmpFilter] = React.useState("all");
  const [projectFilter, setProjectFilter] = React.useState("all");
  const [priorityFilter, setPriorityFilter] = React.useState<Priority | "all">("all");
  const [statusFilter, setStatusFilter] = React.useState<WorkStatus | "all">("all");
  const [reviewFilter, setReviewFilter] = React.useState<ReviewStatus | "all">("all");
  const [dateFilter, setDateFilter] = React.useState("");

  const [selected, setSelected] = React.useState<WorkUpdate | null>(null);
  const [open, setOpen] = React.useState(false);

  const openDrawer = React.useCallback((w: WorkUpdate) => {
    setSelected(w);
    setOpen(true);
  }, []);

  // Deep link ?id=
  React.useEffect(() => {
    const id = searchParams.get("id");
    if (id) {
      const found = workUpdates.find((w) => w.id === id);
      if (found) openDrawer(found);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, workUpdates]);

  // Keep selected in sync after mutations (e.g. new comment / review)
  React.useEffect(() => {
    if (selected) {
      const fresh = workUpdates.find((w) => w.id === selected.id);
      if (fresh && fresh !== selected) setSelected(fresh);
    }
  }, [workUpdates, selected]);

  const scoped = workUpdates.filter((w) => {
    if (w.isDraft && w.employeeId !== user?.id) return false;
    // Only show updates for employees within the viewer's visibility scope.
    if (!viewableIds.has(w.employeeId)) return false;
    return true;
  });

  const filtered = scoped
    .filter((w) => {
      const emp = getEmployee(w.employeeId);
      if (query) {
        const hay = `${w.task} ${w.description} ${w.project} ${w.module} ${emp?.name}`.toLowerCase();
        if (!hay.includes(query.toLowerCase())) return false;
      }
      if (empFilter !== "all" && w.employeeId !== empFilter) return false;
      if (projectFilter !== "all" && w.project !== projectFilter) return false;
      if (priorityFilter !== "all" && w.priority !== priorityFilter) return false;
      if (statusFilter !== "all" && w.status !== statusFilter) return false;
      if (reviewFilter !== "all" && w.reviewStatus !== reviewFilter) return false;
      if (dateFilter && w.date !== dateFilter) return false;
      return true;
    })
    .sort((a, b) => +new Date(b.date) - +new Date(a.date) || +new Date(b.submittedAt ?? 0) - +new Date(a.submittedAt ?? 0));

  const activeFilters =
    (empFilter !== "all" ? 1 : 0) +
    (projectFilter !== "all" ? 1 : 0) +
    (priorityFilter !== "all" ? 1 : 0) +
    (statusFilter !== "all" ? 1 : 0) +
    (reviewFilter !== "all" ? 1 : 0) +
    (dateFilter ? 1 : 0);

  const resetFilters = () => {
    setEmpFilter("all");
    setProjectFilter("all");
    setPriorityFilter("all");
    setStatusFilter("all");
    setReviewFilter("all");
    setDateFilter("");
    setQuery("");
  };

  const viewButtons: { id: ViewMode; icon: React.ElementType; label: string }[] = [
    { id: "table", icon: Rows3, label: "Table" },
    { id: "cards", icon: LayoutGrid, label: "Cards" },
    { id: "timeline", icon: CalendarDays, label: "Timeline" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Work Updates"
        description={canViewOthers ? "Track, review and discuss the team's daily progress." : "Your daily work log and history."}
        icon={ListChecks}
        actions={
          <Button onClick={() => router.push("/work-updates/new")}>
            <Plus className="size-4" /> New Update
          </Button>
        }
      />

      {/* Filters */}
      <Card>
        <CardContent className="space-y-3 py-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search tasks, projects, people…"
                className="pl-9"
              />
            </div>
            <div className="flex items-center gap-1 rounded-lg border p-1">
              {viewButtons.map((v) => (
                <Button
                  key={v.id}
                  variant={view === v.id ? "secondary" : "ghost"}
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setView(v.id)}
                >
                  <v.icon className="size-4" />
                  <span className="hidden sm:inline">{v.label}</span>
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SlidersHorizontal className="size-4 text-muted-foreground" />
            {canViewOthers && (
              <Select value={empFilter} onValueChange={setEmpFilter}>
                <SelectTrigger size="sm" className="w-[150px]">
                  <SelectValue placeholder="Employee" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All employees</SelectItem>
                  {viewableEmployees.map((e) => (
                    <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Select value={projectFilter} onValueChange={setProjectFilter}>
              <SelectTrigger size="sm" className="w-[140px]">
                <SelectValue placeholder="Project" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All projects</SelectItem>
                {PROJECTS.map((p) => (
                  <SelectItem key={p.id} value={p.name}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={priorityFilter} onValueChange={(v) => setPriorityFilter(v as Priority | "all")}>
              <SelectTrigger size="sm" className="w-[130px]">
                <SelectValue placeholder="Priority" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All priorities</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as WorkStatus | "all")}>
              <SelectTrigger size="sm" className="w-[140px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="not_started">Not Started</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="blocked">Blocked</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
              </SelectContent>
            </Select>
            {isSuperAdmin && (
              <Select value={reviewFilter} onValueChange={(v) => setReviewFilter(v as ReviewStatus | "all")}>
                <SelectTrigger size="sm" className="w-[150px]">
                  <SelectValue placeholder="Review" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All reviews</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="needs_changes">Needs Changes</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                  <SelectItem value="reviewed">Reviewed</SelectItem>
                </SelectContent>
              </Select>
            )}
            <Input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="h-8 w-[150px] text-sm"
            />
            {activeFilters > 0 && (
              <Button variant="ghost" size="sm" onClick={resetFilters} className="gap-1 text-muted-foreground">
                <X className="size-3.5" /> Clear ({activeFilters})
              </Button>
            )}
            <span className="ml-auto text-sm text-muted-foreground">
              {filtered.length} {filtered.length === 1 ? "result" : "results"}
            </span>
          </div>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="No work updates found"
          description="Try adjusting your filters, or create a new daily update."
          action={
            <Button onClick={() => router.push("/work-updates/new")}>
              <Plus className="size-4" /> New Update
            </Button>
          }
        />
      ) : view === "table" ? (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                {canViewOthers && <TableHead>Employee</TableHead>}
                <TableHead>Task</TableHead>
                <TableHead>Project</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Progress</TableHead>
                <TableHead>Review</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((w) => {
                const emp = getEmployee(w.employeeId);
                return (
                  <TableRow key={w.id} className="cursor-pointer" onClick={() => openDrawer(w)}>
                    {canViewOthers && (
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {emp && <UserAvatar employee={emp} className="size-7" />}
                          <span className="text-sm font-medium">{emp?.name.split(" ")[0]}</span>
                        </div>
                      </TableCell>
                    )}
                    <TableCell className="max-w-[240px]">
                      <p className="truncate font-medium">{w.task}</p>
                      <p className="truncate text-xs text-muted-foreground">{w.module}</p>
                    </TableCell>
                    <TableCell className="text-sm">{w.project}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{formatDate(w.date)}</TableCell>
                    <TableCell><PriorityBadge priority={w.priority} /></TableCell>
                    <TableCell><WorkStatusBadge status={w.status} /></TableCell>
                    <TableCell>
                      <div className="flex w-24 items-center gap-2">
                        <Progress value={w.completion} className="h-1.5" />
                        <span className="text-xs tabular-nums text-muted-foreground">{w.completion}%</span>
                      </div>
                    </TableCell>
                    <TableCell><ReviewStatusBadge status={w.reviewStatus} /></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      ) : view === "cards" ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((w, i) => {
            const emp = getEmployee(w.employeeId);
            return (
              <motion.button
                key={w.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.02, 0.3) }}
                onClick={() => openDrawer(w)}
                className="group text-left"
              >
                <Card className="h-full gap-0 p-4 transition-shadow hover:shadow-md">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {emp && <UserAvatar employee={emp} className="size-8" />}
                      <div>
                        <p className="text-sm font-medium leading-tight">{emp?.name}</p>
                        <p className="text-[11px] text-muted-foreground">{formatDate(w.date)}</p>
                      </div>
                    </div>
                    <ReviewStatusBadge status={w.reviewStatus} />
                  </div>
                  <p className="line-clamp-1 font-medium">{w.task}</p>
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{w.description}</p>
                  <div className="mt-3 flex items-center gap-2">
                    <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary">{w.project}</span>
                    <PriorityBadge priority={w.priority} />
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <Progress value={w.completion} className="h-1.5" />
                    <span className="text-xs tabular-nums text-muted-foreground">{w.completion}%</span>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                    <WorkStatusBadge status={w.status} />
                    <span>{w.hoursWorked}h · {w.comments.length} 💬</span>
                  </div>
                </Card>
              </motion.button>
            );
          })}
        </div>
      ) : (
        // Timeline
        <div className="space-y-6">
          {Object.entries(
            filtered.reduce<Record<string, WorkUpdate[]>>((acc, w) => {
              (acc[w.date] ??= []).push(w);
              return acc;
            }, {})
          ).map(([date, items]) => (
            <div key={date}>
              <div className="mb-3 flex items-center gap-3">
                <div className="flex size-10 flex-col items-center justify-center rounded-lg border bg-card">
                  <span className="text-xs font-bold leading-none">{new Date(date).getDate()}</span>
                  <span className="text-[9px] uppercase text-muted-foreground">
                    {new Date(date).toLocaleDateString("en-US", { month: "short" })}
                  </span>
                </div>
                <div>
                  <p className="text-sm font-semibold">{formatDate(date, { weekday: "long", day: "numeric", month: "long" })}</p>
                  <p className="text-xs text-muted-foreground">{items.length} updates</p>
                </div>
              </div>
              <div className="ml-5 space-y-2 border-l-2 pl-6">
                {items.map((w) => {
                  const emp = getEmployee(w.employeeId);
                  return (
                    <button
                      key={w.id}
                      onClick={() => openDrawer(w)}
                      className="relative flex w-full items-center gap-3 rounded-lg border bg-card p-3 text-left transition-shadow hover:shadow-sm"
                    >
                      <span className="absolute -left-[31px] size-3 rounded-full border-2 border-background bg-primary" />
                      {emp && <UserAvatar employee={emp} className="size-8" />}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{w.task}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {emp?.name} · {w.project} · {w.startTime}–{w.endTime}
                        </p>
                      </div>
                      <div className={cn("hidden items-center gap-2 sm:flex")}>
                        <PriorityBadge priority={w.priority} />
                        <WorkStatusBadge status={w.status} />
                      </div>
                      <ReviewStatusBadge status={w.reviewStatus} />
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <WorkUpdateDrawer work={selected} open={open} onOpenChange={setOpen} />
    </div>
  );
}
