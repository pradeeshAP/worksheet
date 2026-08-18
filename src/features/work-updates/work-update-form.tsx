"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowLeft, Eye, ListChecks, Save, Send } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/page-header";
import { WorkStatusBadge, QueueStatusBadge } from "@/components/shared/badges";
import { useApp } from "@/contexts/app-context";
import { useAuth } from "@/contexts/auth-context";
import { todayISO } from "@/lib/utils";
import type { QueueStatus, WorkStatus } from "@/types";
import { ApiError } from "@/services/api-client";

const schema = z.object({
  date: z.string().min(1, "Date is required"),
  project: z.string().min(1, "Project is required"),
  section: z.string().min(1, "Section is required"),
  module: z.string().min(1, "Module is required"),
  feature: z.string().min(1, "Feature is required"),
  task: z.string().min(3, "Describe the task"),
  description: z.string(),
  startDate: z.string().min(1, "Start date is required"),
  dueDate: z.string().min(1, "Due date is required"),
  status: z.enum(["not_started", "in_progress", "blocked", "completed"]),
  queueStatus: z.enum(["backlog", "todo", "in_progress", "in_review", "done", "on_hold"]),
  issues: z.string(),
  blockers: z.string(),
  solutions: z.string(),
  achievements: z.string(),
  tomorrowPlan: z.string(),
});
type FormValues = z.infer<typeof schema>;

export function WorkUpdateForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit");
  const { workUpdates, addWorkUpdate, updateWorkUpdate } = useApp();
  const { user } = useAuth();

  const existing = editId ? workUpdates.find((w) => w.id === editId) : undefined;
  const [preview, setPreview] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  const {
    register,
    handleSubmit,
    control,
    watch,
    getValues,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: existing
      ? {
          date: existing.date.slice(0, 10),
          project: existing.project,
          section: existing.section,
          module: existing.module,
          feature: existing.feature,
          task: existing.task,
          description: existing.description,
          startDate: existing.startDate.slice(0, 10),
          dueDate: existing.dueDate.slice(0, 10),
          status: existing.status,
          queueStatus: existing.queueStatus,
          issues: existing.issues,
          blockers: existing.blockers,
          solutions: existing.solutions,
          achievements: existing.achievements,
          tomorrowPlan: existing.tomorrowPlan,
        }
      : {
          date: todayISO(),
          project: "",
          section: "",
          module: "",
          feature: "",
          task: "",
          description: "",
          startDate: todayISO(),
          dueDate: todayISO(),
          status: "in_progress",
          queueStatus: "todo",
          issues: "",
          blockers: "",
          solutions: "",
          achievements: "",
          tomorrowPlan: "",
        },
  });

  const build = (isDraft: boolean) => {
    const v = getValues();
    return { ...v, teamId: user?.teamId ?? undefined, isDraft };
  };

  const onSubmit = async (isDraft: boolean) => {
    setSubmitting(true);
    try {
      const payload = build(isDraft);
      if (existing) {
        await updateWorkUpdate(existing.id, payload);
        toast.success(isDraft ? "Draft saved" : "Update resubmitted");
      } else {
        await addWorkUpdate(payload);
        toast.success(isDraft ? "Draft saved" : "Update submitted for review");
      }
      router.push("/work-updates");
    } catch (err) {
      toast.error("Could not save this update", { description: err instanceof ApiError ? err.message : undefined });
    } finally {
      setSubmitting(false);
    }
  };

  const saveDraft = handleSubmit(
    () => onSubmit(true),
    () => onSubmit(true) // drafts allow incomplete
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={existing ? "Edit Work Update" : "New Daily Work Update"}
        description={`One structured update per day · ${new Date().toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long" })}`}
        icon={ListChecks}
        actions={
          <Button variant="ghost" onClick={() => router.back()}>
            <ArrowLeft className="size-4" /> Back
          </Button>
        }
      />

      <form onSubmit={handleSubmit(() => onSubmit(false))} className="space-y-6">
        <div className="grid gap-6 xl:grid-cols-3">
          {/* Main column */}
          <div className="space-y-6 xl:col-span-2">
            {/* Task detail */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Task Details</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Feature</Label>
                  <Input placeholder="e.g. Login" {...register("feature")} aria-invalid={!!errors.feature} />
                  {errors.feature && <p className="text-xs text-destructive">{errors.feature.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label>Task</Label>
                  <Input placeholder="e.g. Implement token refresh flow" {...register("task")} aria-invalid={!!errors.task} />
                  {errors.task && <p className="text-xs text-destructive">{errors.task.message}</p>}
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Description</Label>
                  <Textarea rows={4} placeholder="What did you work on and how?" {...register("description")} />
                </div>
              </CardContent>
            </Card>

            {/* Reflection */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Progress, Blockers & Plan</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Issues</Label>
                  <Textarea rows={3} placeholder="Any issues encountered…" {...register("issues")} />
                </div>
                <div className="space-y-1.5">
                  <Label>Blockers</Label>
                  <Textarea rows={3} placeholder="What's blocking you…" {...register("blockers")} />
                </div>
                <div className="space-y-1.5">
                  <Label>Solutions</Label>
                  <Textarea rows={3} placeholder="How you resolved / plan to resolve…" {...register("solutions")} />
                </div>
                <div className="space-y-1.5">
                  <Label>Achievements</Label>
                  <Textarea rows={3} placeholder="Wins worth highlighting…" {...register("achievements")} />
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <Label>Tomorrow&apos;s Plan</Label>
                  <Textarea rows={2} placeholder="What you'll pick up next…" {...register("tomorrowPlan")} />
                </div>
              </CardContent>
            </Card>

            {existing && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Attachments</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    Attachments can be added once this update is saved — open it from the list to upload files.
                  </p>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Sidebar column: scope */}
          <div className="space-y-6">
            <Card className="xl:sticky xl:top-4">
              <CardHeader>
                <CardTitle className="text-base">Scope</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-1">
                <div className="space-y-1.5">
                  <Label>Date</Label>
                  <Input type="date" min={todayISO()} {...register("date")} />
                  {errors.date && <p className="text-xs text-destructive">{errors.date.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label>Start Date</Label>
                  <Input type="date" min={todayISO()} {...register("startDate")} />
                  {errors.startDate && <p className="text-xs text-destructive">{errors.startDate.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label>Due Date</Label>
                  <Input type="date" min={watch("startDate") || todayISO()} {...register("dueDate")} />
                  {errors.dueDate && <p className="text-xs text-destructive">{errors.dueDate.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <Controller
                    control={control}
                    name="status"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={(v) => field.onChange(v as WorkStatus)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="not_started">Not Started</SelectItem>
                          <SelectItem value="in_progress">In Progress</SelectItem>
                          <SelectItem value="blocked">Blocked</SelectItem>
                          <SelectItem value="completed">Completed</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Project</Label>
                  <Input placeholder="e.g. Daily Work Management System" {...register("project")} aria-invalid={!!errors.project} />
                  {errors.project && <p className="text-xs text-destructive">{errors.project.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label>Section</Label>
                  <Input placeholder="e.g. Backend" {...register("section")} aria-invalid={!!errors.section} />
                  {errors.section && <p className="text-xs text-destructive">{errors.section.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label>Module</Label>
                  <Input placeholder="e.g. Auth" {...register("module")} aria-invalid={!!errors.module} />
                  {errors.module && <p className="text-xs text-destructive">{errors.module.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label>Queue Status</Label>
                  <Controller
                    control={control}
                    name="queueStatus"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={(v) => field.onChange(v as QueueStatus)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="backlog">Backlog</SelectItem>
                          <SelectItem value="todo">To Do</SelectItem>
                          <SelectItem value="in_progress">In Progress</SelectItem>
                          <SelectItem value="in_review">In Review</SelectItem>
                          <SelectItem value="done">Done</SelectItem>
                          <SelectItem value="on_hold">On Hold</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Actions */}
        <div className="sticky bottom-4 flex flex-col gap-2 rounded-xl border bg-card/90 p-3 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-end">
          <Button type="button" variant="ghost" onClick={() => setPreview(true)} className="sm:mr-auto">
            <Eye className="size-4" /> Preview
          </Button>
          <Button type="button" variant="outline" onClick={saveDraft} disabled={submitting}>
            <Save className="size-4" /> Save Draft
          </Button>
          <Button type="submit" disabled={submitting}>
            <Send className="size-4" /> {existing ? "Resubmit" : "Submit Update"}
          </Button>
        </div>
      </form>

      {/* Preview dialog */}
      <Dialog open={preview} onOpenChange={setPreview}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Update Preview</DialogTitle>
            <DialogDescription>This is how your update will appear to reviewers.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-2">
              <span className="rounded bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                {watch("project") || "No project"}
              </span>
              <WorkStatusBadge status={watch("status")} />
              <QueueStatusBadge status={watch("queueStatus")} />
            </div>
            <p className="font-semibold">{watch("task") || "Untitled task"}</p>
            <p className="text-muted-foreground">{watch("description") || "No description yet."}</p>
            {watch("tomorrowPlan") && (
              <p className="text-xs"><span className="font-medium">Tomorrow:</span> {watch("tomorrowPlan")}</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
