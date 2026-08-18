"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Archive, CheckSquare, ListChecks, Search, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { UserAvatar } from "@/components/shared/user-avatar";
import { VerificationStatusBadge, WorkStatusBadge } from "@/components/shared/badges";
import { useApp } from "@/contexts/app-context";
import { useVisibility } from "@/hooks/use-visibility";
import { formatDate } from "@/lib/utils";

type Tab = "work-updates" | "tasks";

/** A record counts as archived history once it's completed or verified. */
function isDoneWork(status: string, verification: string) {
  return status === "completed" || verification === "verified";
}

export function ArchiveView() {
  const { workUpdates, tasks, getEmployee } = useApp();
  const { viewableIds, canViewOthers, viewableEmployees } = useVisibility();
  const router = useRouter();

  const [tab, setTab] = React.useState<Tab>("work-updates");
  const [query, setQuery] = React.useState("");
  const [empFilter, setEmpFilter] = React.useState("all");
  const [month, setMonth] = React.useState(""); // YYYY-MM
  const [dateFrom, setDateFrom] = React.useState("");
  const [dateTo, setDateTo] = React.useState("");

  const inRange = (isoDate: string) => {
    const day = isoDate.slice(0, 10);
    if (month && day.slice(0, 7) !== month) return false;
    if (dateFrom && day < dateFrom) return false;
    if (dateTo && day > dateTo) return false;
    return true;
  };

  const doneWork = React.useMemo(
    () =>
      workUpdates
        .filter((w) => viewableIds.has(w.employeeId) && !w.isDraft && isDoneWork(w.status, w.verificationStatus))
        .filter((w) => (empFilter === "all" ? true : w.employeeId === empFilter))
        .filter((w) => inRange(w.endDate ?? w.date))
        .filter((w) => {
          if (!query) return true;
          const emp = getEmployee(w.employeeId);
          return `${w.task} ${w.project} ${w.module} ${emp?.name}`.toLowerCase().includes(query.toLowerCase());
        })
        .sort((a, b) => +new Date(b.endDate ?? b.date) - +new Date(a.endDate ?? a.date)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [workUpdates, viewableIds, empFilter, month, dateFrom, dateTo, query]
  );

  const doneTasks = React.useMemo(
    () =>
      tasks
        .filter((t) => isDoneWork(t.status, t.verificationStatus))
        .filter((t) => (empFilter === "all" ? true : t.assigneeId === empFilter))
        .filter((t) => inRange(t.endDate ?? t.dueDate))
        .filter((t) => {
          if (!query) return true;
          const emp = getEmployee(t.assigneeId);
          return `${t.featureName} ${t.project} ${t.module} ${emp?.name}`.toLowerCase().includes(query.toLowerCase());
        })
        .sort((a, b) => +new Date(b.endDate ?? b.dueDate) - +new Date(a.endDate ?? a.dueDate)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tasks, empFilter, month, dateFrom, dateTo, query]
  );

  const activeFilters = (empFilter !== "all" ? 1 : 0) + (month ? 1 : 0) + (dateFrom ? 1 : 0) + (dateTo ? 1 : 0) + (query ? 1 : 0);
  const reset = () => {
    setEmpFilter("all");
    setMonth("");
    setDateFrom("");
    setDateTo("");
    setQuery("");
  };

  const count = tab === "work-updates" ? doneWork.length : doneTasks.length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Archive"
        description={
          canViewOthers
            ? "Completed work updates and tasks across the team, going back as far as you need."
            : "Your completed work updates and tasks history."
        }
        icon={Archive}
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <TabsList>
          <TabsTrigger value="work-updates"><ListChecks className="size-4" /> Work Updates ({doneWork.length})</TabsTrigger>
          <TabsTrigger value="tasks"><CheckSquare className="size-4" /> Tasks ({doneTasks.length})</TabsTrigger>
        </TabsList>
      </Tabs>

      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 py-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search…" className="pl-9" />
          </div>
          {canViewOthers && (
            <Select value={empFilter} onValueChange={setEmpFilter}>
              <SelectTrigger className="w-[190px]"><SelectValue placeholder="All employees" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All employees</SelectItem>
                {viewableEmployees.map((e) => (
                  <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground">Month</span>
            <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-9 w-[150px] text-sm" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground">From</span>
            <Input type="date" value={dateFrom} max={dateTo || undefined} onChange={(e) => setDateFrom(e.target.value)} className="h-9 w-[140px] text-sm" />
            <span className="text-xs text-muted-foreground">to</span>
            <Input type="date" value={dateTo} min={dateFrom || undefined} onChange={(e) => setDateTo(e.target.value)} className="h-9 w-[140px] text-sm" />
          </div>
          {activeFilters > 0 && (
            <Button variant="ghost" size="sm" onClick={reset} className="gap-1 text-muted-foreground">
              <X className="size-3.5" /> Clear ({activeFilters})
            </Button>
          )}
          <span className="ml-auto text-sm text-muted-foreground">{count} {count === 1 ? "record" : "records"}</span>
        </CardContent>
      </Card>

      {count === 0 ? (
        <EmptyState icon={Archive} title="Nothing archived yet" description="Completed work will appear here once it's done or verified." />
      ) : tab === "work-updates" ? (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  {canViewOthers && <TableHead>Employee</TableHead>}
                  <TableHead>Task</TableHead>
                  <TableHead>Project</TableHead>
                  <TableHead>Completed</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Verification</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {doneWork.map((w) => {
                  const emp = getEmployee(w.employeeId);
                  return (
                    <TableRow key={w.id} className="cursor-pointer" onClick={() => router.push(`/work-updates?id=${w.id}`)}>
                      {canViewOthers && (
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {emp && <UserAvatar employee={emp} className="size-7" />}
                            <span className="text-sm">{emp?.name ?? "—"}</span>
                          </div>
                        </TableCell>
                      )}
                      <TableCell className="max-w-[280px] truncate font-medium">{w.task}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{w.project}</TableCell>
                      <TableCell className="text-sm tabular-nums">{formatDate(w.endDate ?? w.date, { day: "numeric", month: "short", year: "numeric" })}</TableCell>
                      <TableCell><WorkStatusBadge status={w.status} /></TableCell>
                      <TableCell><VerificationStatusBadge status={w.verificationStatus} /></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Assignee</TableHead>
                  <TableHead>Feature</TableHead>
                  <TableHead>Project</TableHead>
                  <TableHead>Completed</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Verification</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {doneTasks.map((t) => {
                  const emp = getEmployee(t.assigneeId) ?? t.assignee;
                  return (
                    <TableRow key={t.id} className="cursor-pointer" onClick={() => router.push(`/tasks?id=${t.id}`)}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {emp && <UserAvatar employee={emp} className="size-7" />}
                          <span className="text-sm">{emp?.name ?? "—"}</span>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-[280px] truncate font-medium">{t.featureName}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{t.project}</TableCell>
                      <TableCell className="text-sm tabular-nums">{formatDate(t.endDate ?? t.dueDate, { day: "numeric", month: "short", year: "numeric" })}</TableCell>
                      <TableCell><WorkStatusBadge status={t.status} /></TableCell>
                      <TableCell><VerificationStatusBadge status={t.verificationStatus} /></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
