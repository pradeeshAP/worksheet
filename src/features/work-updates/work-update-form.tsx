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
import { Slider } from "@/components/ui/slider";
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
import { FileDropzone } from "@/components/shared/file-dropzone";
import { PriorityBadge, WorkStatusBadge } from "@/components/shared/badges";
import { useApp } from "@/contexts/app-context";
import { useAuth } from "@/contexts/auth-context";
import { PROJECTS } from "@/data/projects";
import { todayISO } from "@/lib/utils";
import type { Attachment, Priority, ReviewStatus, WorkStatus } from "@/types";

const schema = z.object({
  date: z.string().min(1, "Date is required"),
  startTime: z.string().min(1, "Required"),
  endTime: z.string().min(1, "Required"),
  project: z.string().min(1, "Select a project"),
  module: z.string().min(1, "Select a module"),
  task: z.string().min(3, "Describe the task"),
  description: z.string().min(10, "Add a short description (min 10 chars)"),
  priority: z.enum(["low", "medium", "high", "critical"]),
  status: z.enum(["not_started", "in_progress", "blocked", "completed"]),
  completion: z.number().min(0).max(100),
  issues: z.string(),
  blockers: z.string(),
  solutions: z.string(),
  achievements: z.string(),
  tomorrowPlan: z.string(),
});
type FormValues = z.infer<typeof schema>;

function hoursBetween(start: string, end: string): number {
  if (!start || !end) return 0;
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  const diff = (eh * 60 + em - (sh * 60 + sm)) / 60;
  return Math.max(Math.round(diff * 10) / 10, 0);
}

export function WorkUpdateForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit");
  const { workUpdates, addWorkUpdate, updateWorkUpdate } = useApp();
  const { user } = useAuth();

  const existing = editId ? workUpdates.find((w) => w.id === editId) : undefined;
  const [attachments, setAttachments] = React.useState<Attachment[]>(existing?.attachments ?? []);
  const [preview, setPreview] = React.useState(false);

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: existing
      ? { ...existing }
      : {
          date: todayISO(),
          startTime: "09:30",
          endTime: "18:00",
          project: "",
          module: "",
          task: "",
          description: "",
          priority: "medium",
          status: "in_progress",
          completion: 30,
          issues: "",
          blockers: "",
          solutions: "",
          achievements: "",
          tomorrowPlan: "",
        },
  });

  const selectedProject = watch("project");
  const start = watch("startTime");
  const end = watch("endTime");
  const completion = watch("completion");
  const hours = hoursBetween(start, end);
  const modules = PROJECTS.find((p) => p.name === selectedProject)?.modules ?? [];

  const build = (isDraft: boolean) => {
    const v = getValues();
    return {
      employeeId: user!.id,
      ...v,
      hoursWorked: hoursBetween(v.startTime, v.endTime),
      attachments,
      reviewStatus: (isDraft ? existing?.reviewStatus ?? "pending" : "pending") as ReviewStatus,
      isDraft,
      submittedAt: isDraft ? existing?.submittedAt ?? null : new Date().toISOString(),
      comments: existing?.comments ?? [],
    };
  };

  const onSubmit = (isDraft: boolean) => {
    const payload = build(isDraft);
    if (existing) {
      updateWorkUpdate(existing.id, payload);
      toast.success(isDraft ? "Draft saved" : "Update resubmitted");
    } else {
      addWorkUpdate(payload);
      toast.success(isDraft ? "Draft saved" : "Update submitted for review");
    }
    router.push("/work-updates");
  };

  const saveDraft = handleSubmit(
    () => onSubmit(true),
    () => onSubmit(true) // drafts allow incomplete
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6">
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
        {/* Time & scope */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Time & Scope</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Date</Label>
              <Input type="date" {...register("date")} />
              {errors.date && <p className="text-xs text-destructive">{errors.date.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Start Time</Label>
              <Input type="time" {...register("startTime")} />
            </div>
            <div className="space-y-1.5">
              <Label>End Time</Label>
              <Input type="time" {...register("endTime")} />
            </div>
            <div className="space-y-1.5">
              <Label>Hours Worked</Label>
              <div className="flex h-9 items-center rounded-lg border bg-muted/40 px-3 font-mono text-sm font-semibold tabular-nums">
                {hours}h
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Project</Label>
              <Controller
                control={control}
                name="project"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(v) => {
                      field.onChange(v);
                      setValue("module", "");
                    }}
                  >
                    <SelectTrigger aria-invalid={!!errors.project}>
                      <SelectValue placeholder="Select project" />
                    </SelectTrigger>
                    <SelectContent>
                      {PROJECTS.map((p) => (
                        <SelectItem key={p.id} value={p.name}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.project && <p className="text-xs text-destructive">{errors.project.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Module</Label>
              <Controller
                control={control}
                name="module"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange} disabled={!selectedProject}>
                    <SelectTrigger aria-invalid={!!errors.module}>
                      <SelectValue placeholder={selectedProject ? "Select module" : "Pick a project first"} />
                    </SelectTrigger>
                    <SelectContent>
                      {modules.map((m) => (
                        <SelectItem key={m} value={m}>{m}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.module && <p className="text-xs text-destructive">{errors.module.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Controller
                control={control}
                name="priority"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={(v) => field.onChange(v as Priority)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="critical">Critical</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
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
          </CardContent>
        </Card>

        {/* Task detail */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Task Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Task</Label>
              <Input placeholder="e.g. Implement token refresh flow" {...register("task")} aria-invalid={!!errors.task} />
              {errors.task && <p className="text-xs text-destructive">{errors.task.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea rows={4} placeholder="What did you work on and how?" {...register("description")} aria-invalid={!!errors.description} />
              {errors.description && <p className="text-xs text-destructive">{errors.description.message}</p>}
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Completion</Label>
                <span className="text-sm font-semibold tabular-nums">{completion}%</span>
              </div>
              <Controller
                control={control}
                name="completion"
                render={({ field }) => (
                  <Slider
                    value={[field.value]}
                    onValueChange={(v) => field.onChange(v[0])}
                    min={0}
                    max={100}
                    step={5}
                  />
                )}
              />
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

        {/* Attachments */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Attachments</CardTitle>
          </CardHeader>
          <CardContent>
            <FileDropzone value={attachments} onChange={setAttachments} />
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="sticky bottom-4 flex flex-col gap-2 rounded-xl border bg-card/90 p-3 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-end">
          <Button type="button" variant="ghost" onClick={() => setPreview(true)} className="sm:mr-auto">
            <Eye className="size-4" /> Preview
          </Button>
          <Button type="button" variant="outline" onClick={saveDraft}>
            <Save className="size-4" /> Save Draft
          </Button>
          <Button type="submit">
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
              <PriorityBadge priority={watch("priority")} />
              <WorkStatusBadge status={watch("status")} />
              <span className="ml-auto text-xs text-muted-foreground">{hours}h</span>
            </div>
            <p className="font-semibold">{watch("task") || "Untitled task"}</p>
            <p className="text-muted-foreground">{watch("description") || "No description yet."}</p>
            <div className="rounded-lg bg-muted/40 p-3 text-xs">
              <span className="font-medium">Completion:</span> {completion}% ·{" "}
              <span className="font-medium">Attachments:</span> {attachments.length}
            </div>
            {watch("tomorrowPlan") && (
              <p className="text-xs"><span className="font-medium">Tomorrow:</span> {watch("tomorrowPlan")}</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
