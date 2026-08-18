"use client";

import * as React from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApp } from "@/contexts/app-context";
import { useAuth } from "@/contexts/auth-context";
import { ApiError } from "@/services/api-client";
import type { QueueStatus, Task, TaskPriority, WorkStatus } from "@/types";

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function TaskFormDialog({
  open,
  onOpenChange,
  task,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  task?: Task | null;
}) {
  const { employees, addTask, updateTask } = useApp();
  const { user } = useAuth();
  const isEdit = !!task;

  const blank = React.useMemo(
    () => ({
      assigneeId: "",
      project: "",
      section: "",
      module: "",
      feature: "",
      featureName: "",
      startDate: todayISO(),
      dueDate: todayISO(),
      endDate: "" as string | null,
      status: "not_started" as WorkStatus,
      queueStatus: "backlog" as QueueStatus,
      priority: "medium" as TaskPriority,
      remarks: "",
      blockers: "",
    }),
    []
  );

  const [form, setForm] = React.useState(() => (task ? { ...blank, ...task } : blank));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    setForm(task ? { ...blank, ...task } : blank);
    setErrors({});
  }, [task, blank, open]);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const assignableEmployees = employees.filter((e) => e.id !== user?.id);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.assigneeId) e.assigneeId = "Choose who this is assigned to";
    if (!form.project.trim()) e.project = "Required";
    if (!form.section.trim()) e.section = "Required";
    if (!form.module.trim()) e.module = "Required";
    if (!form.feature.trim()) e.feature = "Required";
    if (!form.featureName.trim()) e.featureName = "Required";
    if (!form.startDate) e.startDate = "Required";
    if (!form.dueDate) e.dueDate = "Required";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async () => {
    if (!validate()) {
      toast.error("Please fix the highlighted fields");
      return;
    }
    setSaving(true);
    try {
      if (isEdit && task) {
        await updateTask(task.id, form);
        toast.success("Task updated", { description: form.featureName });
      } else {
        await addTask(form);
        toast.success("Task assigned", { description: form.featureName });
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(isEdit ? "Could not update task" : "Could not assign task", {
        description: err instanceof ApiError ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Task" : "Assign a Task"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label>Assign to</Label>
            <Select value={form.assigneeId} onValueChange={(v) => set("assigneeId", v)}>
              <SelectTrigger aria-invalid={!!errors.assigneeId}><SelectValue placeholder="Choose an employee…" /></SelectTrigger>
              <SelectContent>
                {assignableEmployees.map((e) => (
                  <SelectItem key={e.id} value={e.id}>{e.name} · {e.designation}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.assigneeId && <p className="text-xs text-destructive">{errors.assigneeId}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Project</Label>
              <Input value={form.project} onChange={(e) => set("project", e.target.value)} aria-invalid={!!errors.project} />
            </div>
            <div className="space-y-1.5">
              <Label>Section</Label>
              <Input value={form.section} onChange={(e) => set("section", e.target.value)} aria-invalid={!!errors.section} />
            </div>
            <div className="space-y-1.5">
              <Label>Module</Label>
              <Input value={form.module} onChange={(e) => set("module", e.target.value)} aria-invalid={!!errors.module} />
            </div>
            <div className="space-y-1.5">
              <Label>Feature</Label>
              <Input value={form.feature} onChange={(e) => set("feature", e.target.value)} aria-invalid={!!errors.feature} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Feature Name</Label>
            <Textarea
              value={form.featureName}
              onChange={(e) => set("featureName", e.target.value)}
              aria-invalid={!!errors.featureName}
              rows={2}
              placeholder="What needs to be done…"
            />
            {errors.featureName && <p className="text-xs text-destructive">{errors.featureName}</p>}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Start Date</Label>
              <Input type="date" min={todayISO()} value={form.startDate} onChange={(e) => set("startDate", e.target.value)} aria-invalid={!!errors.startDate} />
            </div>
            <div className="space-y-1.5">
              <Label>Due Date</Label>
              <Input type="date" min={form.startDate || todayISO()} value={form.dueDate} onChange={(e) => set("dueDate", e.target.value)} aria-invalid={!!errors.dueDate} />
            </div>
            <div className="space-y-1.5">
              <Label>End Date</Label>
              <Input type="date" min={form.startDate || todayISO()} value={form.endDate ?? ""} onChange={(e) => set("endDate", e.target.value || null)} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => set("status", v as WorkStatus)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="not_started">Not started</SelectItem>
                  <SelectItem value="in_progress">In progress</SelectItem>
                  <SelectItem value="blocked">Blocked</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Queue Status</Label>
              <Select value={form.queueStatus} onValueChange={(v) => set("queueStatus", v as QueueStatus)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="backlog">Backlog</SelectItem>
                  <SelectItem value="todo">To do</SelectItem>
                  <SelectItem value="in_progress">In progress</SelectItem>
                  <SelectItem value="in_review">In review</SelectItem>
                  <SelectItem value="done">Done</SelectItem>
                  <SelectItem value="on_hold">On hold</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select value={form.priority} onValueChange={(v) => set("priority", v as TaskPriority)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Remarks</Label>
              <Textarea value={form.remarks} onChange={(e) => set("remarks", e.target.value)} rows={2} />
            </div>
            <div className="space-y-1.5">
              <Label>Blockers</Label>
              <Textarea value={form.blockers} onChange={(e) => set("blockers", e.target.value)} rows={2} />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : isEdit ? "Save changes" : "Assign task"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
