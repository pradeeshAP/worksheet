"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Plus, Search, CheckSquare, Upload } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { UserAvatar } from "@/components/shared/user-avatar";
import { QueueStatusBadge, VerificationStatusBadge, WorkStatusBadge } from "@/components/shared/badges";
import { Badge } from "@/components/ui/badge";
import { TaskDrawer } from "./task-drawer";
import { TaskFormDialog } from "./task-form-dialog";
import { BulkImportDialog } from "@/components/shared/bulk-import-dialog";
import { tasksApi } from "@/services/api";
import { useApp } from "@/contexts/app-context";
import { usePermissions } from "@/hooks/use-permissions";
import { formatDate } from "@/lib/utils";
import type { Task, WorkStatus } from "@/types";

const PRIORITY_VARIANT: Record<Task["priority"], "success" | "warning" | "destructive"> = {
  low: "success",
  medium: "warning",
  high: "destructive",
};

export function TasksView() {
  const { tasks, employees, getEmployee, refresh } = useApp();
  const { isSuperAdmin, can } = usePermissions();
  const searchParams = useSearchParams();
  const canAssign = isSuperAdmin || can("canReviewWork");

  const [query, setQuery] = React.useState("");
  const [empFilter, setEmpFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState<WorkStatus | "all">("all");

  const [selected, setSelected] = React.useState<Task | null>(null);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [formOpen, setFormOpen] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Task | null>(null);

  const openDrawer = React.useCallback((t: Task) => {
    setSelected(t);
    setDrawerOpen(true);
  }, []);

  React.useEffect(() => {
    const id = searchParams.get("id");
    if (id) {
      const found = tasks.find((t) => t.id === id);
      if (found) openDrawer(found);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, tasks]);

  React.useEffect(() => {
    if (selected) {
      const fresh = tasks.find((t) => t.id === selected.id);
      if (fresh && fresh !== selected) setSelected(fresh);
    }
  }, [tasks, selected]);

  const filtered = tasks
    .filter((t) => {
      if (query) {
        const hay = `${t.featureName} ${t.project} ${t.module} ${t.feature}`.toLowerCase();
        if (!hay.includes(query.toLowerCase())) return false;
      }
      if (empFilter !== "all" && t.assigneeId !== empFilter) return false;
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      return true;
    })
    .sort((a, b) => +new Date(a.dueDate) - +new Date(b.dueDate));

  const startEdit = (t: Task) => {
    setEditing(t);
    setFormOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Tasks"
        description="Tasks assigned by the CTO and team leads, tracked to completion."
        icon={CheckSquare}
        actions={
          canAssign ? (
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => setImportOpen(true)}>
                <Upload className="size-4" /> Import
              </Button>
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="size-4" /> Assign Task
              </Button>
            </div>
          ) : undefined
        }
      />

      {canAssign && (
        <BulkImportDialog
          open={importOpen}
          onOpenChange={setImportOpen}
          title="Import tasks"
          description="Upload an Excel/CSV sheet to assign tasks in bulk. Download the template for the expected columns."
          templateUrl={tasksApi.importTemplateUrl()}
          templateName="task-import-template.xlsx"
          onImport={(file) => tasksApi.bulkImport(file)}
          onDone={refresh}
        />
      )}

      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 pt-6">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search tasks…" className="pl-9" />
          </div>
          <Select value={empFilter} onValueChange={setEmpFilter}>
            <SelectTrigger className="w-[200px]"><SelectValue placeholder="All employees" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All employees</SelectItem>
              {employees.map((e) => (
                <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as WorkStatus | "all")}>
            <SelectTrigger className="w-[160px]"><SelectValue placeholder="All statuses" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="not_started">Not started</SelectItem>
              <SelectItem value="in_progress">In progress</SelectItem>
              <SelectItem value="blocked">Blocked</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No tasks yet"
          description={canAssign ? "Assign your first task to a teammate." : "Nothing has been assigned to you yet."}
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Task</TableHead>
                  <TableHead>Assignee</TableHead>
                  <TableHead>Project</TableHead>
                  <TableHead>Due</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Queue</TableHead>
                  <TableHead>Verification</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((t) => {
                  const assignee = t.assignee ?? getEmployee(t.assigneeId);
                  return (
                    <TableRow key={t.id} className="cursor-pointer" onClick={() => openDrawer(t)}>
                      <TableCell className="max-w-[240px]">
                        <p className="truncate font-medium">{t.featureName}</p>
                        <p className="truncate text-xs text-muted-foreground">{t.section} · {t.module}</p>
                      </TableCell>
                      <TableCell>
                        {assignee && (
                          <div className="flex items-center gap-2">
                            <UserAvatar employee={assignee} className="size-7" />
                            <span className="text-sm">{assignee.name}</span>
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">{t.project}</TableCell>
                      <TableCell className="text-sm">{formatDate(t.dueDate, { day: "numeric", month: "short" })}</TableCell>
                      <TableCell><Badge variant={PRIORITY_VARIANT[t.priority]}>{t.priority}</Badge></TableCell>
                      <TableCell><WorkStatusBadge status={t.status} /></TableCell>
                      <TableCell><QueueStatusBadge status={t.queueStatus} /></TableCell>
                      <TableCell><VerificationStatusBadge status={t.verificationStatus} /></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <TaskDrawer
        task={selected}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onEdit={(t) => {
          setDrawerOpen(false);
          startEdit(t);
        }}
      />
      {canAssign && <TaskFormDialog open={formOpen} onOpenChange={setFormOpen} task={editing} />}
    </div>
  );
}
