"use client";

import * as React from "react";
import { toast } from "sonner";
import { Ban, CheckCircle2, Clock, Eye, Pencil, RotateCcw, SendHorizontal, ShieldAlert, ShieldCheck, TriangleAlert } from "lucide-react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UserAvatar } from "@/components/shared/user-avatar";
import { QueueStatusBadge, ReviewStatusBadge, VerificationStatusBadge, WorkStatusBadge } from "@/components/shared/badges";
import { CommentThread } from "@/features/work-updates/comment-thread";
import { useApp } from "@/contexts/app-context";
import { useAuth } from "@/contexts/auth-context";
import { usePermissions } from "@/hooks/use-permissions";
import { cn, formatDate } from "@/lib/utils";
import { ApiError } from "@/services/api-client";
import type { QueueStatus, ReviewStatus, Task, WorkStatus } from "@/types";

const PRIORITY_META: Record<Task["priority"], { label: string; variant: "success" | "warning" | "destructive" }> = {
  low: { label: "Low priority", variant: "success" },
  medium: { label: "Medium priority", variant: "warning" },
  high: { label: "High priority", variant: "destructive" },
};

const REVIEW_ACTIONS: { status: ReviewStatus; label: string; icon: React.ElementType; variant: string }[] = [
  { status: "approved", label: "Approve", icon: CheckCircle2, variant: "success" },
  { status: "needs_changes", label: "Needs Changes", icon: RotateCcw, variant: "outline" },
  { status: "rejected", label: "Reject", icon: Ban, variant: "destructive" },
  { status: "reviewed", label: "Mark Reviewed", icon: Eye, variant: "outline" },
];

function Field({ icon: Icon, label, value, tone = "default" }: { icon: React.ElementType; label: string; value: string; tone?: "default" | "warning" }) {
  if (!value) return null;
  return (
    <div>
      <div className={cn("mb-1 flex items-center gap-1.5 text-xs font-medium", tone === "warning" ? "text-warning" : "text-muted-foreground")}>
        <Icon className="size-3.5" /> {label}
      </div>
      <p className="whitespace-pre-wrap text-sm text-foreground/90">{value}</p>
    </div>
  );
}

export function TaskDrawer({
  task,
  open,
  onOpenChange,
  onEdit,
}: {
  task: Task | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onEdit?: (task: Task) => void;
}) {
  const { getEmployee, updateTask, verifyTask, reviewTask, addTaskComment } = useApp();
  const { user } = useAuth();
  const { can, isSuperAdmin } = usePermissions();

  const [status, setStatus] = React.useState<WorkStatus>("not_started");
  const [queueStatus, setQueueStatus] = React.useState<QueueStatus>("backlog");
  const [remarks, setRemarks] = React.useState("");
  const [blockers, setBlockers] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (task) {
      setStatus(task.status);
      setQueueStatus(task.queueStatus);
      setRemarks(task.remarks);
      setBlockers(task.blockers);
    }
  }, [task]);

  if (!task) return null;
  const assignee = task.assignee ?? getEmployee(task.assigneeId);
  const assignedBy = task.assignedBy ?? getEmployee(task.assignedById);
  const verifier = task.verifier ?? (task.verifiedById ? getEmployee(task.verifiedById) : null);

  const isAssignee = user?.id === task.assigneeId;
  const isManager = isSuperAdmin || user?.id === task.assignedById || can("canManageAllTasks");
  const canReview = isManager && (isSuperAdmin || can("canReviewWork"));
  const canVerify = canReview && task.verificationStatus !== "verified";
  const canSubmit = isAssignee && (task.verificationStatus === "not_submitted" || task.verificationStatus === "rework");

  const saveProgress = async () => {
    setSaving(true);
    try {
      await updateTask(task.id, { status, queueStatus, remarks, blockers });
      toast.success("Task updated");
    } catch (err) {
      toast.error("Could not update task", { description: err instanceof ApiError ? err.message : undefined });
    } finally {
      setSaving(false);
    }
  };

  const runVerify = async () => {
    try {
      await verifyTask(task.id);
      toast.success("Task verified");
    } catch (err) {
      toast.error("Could not verify task", { description: err instanceof ApiError ? err.message : undefined });
    }
  };

  const submitForReview = async () => {
    setSaving(true);
    try {
      await updateTask(task.id, { status, queueStatus, remarks, blockers, verificationStatus: "pending" });
      toast.success("Submitted for review");
    } catch (err) {
      toast.error("Could not submit task", { description: err instanceof ApiError ? err.message : undefined });
    } finally {
      setSaving(false);
    }
  };

  const applyReview = async (reviewStatus: ReviewStatus) => {
    try {
      await reviewTask(task.id, reviewStatus);
      toast.success(`Task ${reviewStatus.replace("_", " ")}`, { description: assignee?.name });
    } catch (err) {
      toast.error("Could not update review", { description: err instanceof ApiError ? err.message : undefined });
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-xl">
        {/* Header */}
        <div className="border-b p-5">
          <div className="flex items-start justify-between gap-3 pr-8">
            <div className="flex items-center gap-3">
              {assignee && <UserAvatar employee={assignee} className="size-11" />}
              <div>
                <p className="font-semibold">{assignee?.name}</p>
                <p className="text-xs text-muted-foreground">Assigned by {assignedBy?.name ?? "—"}</p>
              </div>
            </div>
            <Badge variant={PRIORITY_META[task.priority].variant}>{PRIORITY_META[task.priority].label}</Badge>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-primary/10 px-2 py-1 text-xs font-medium text-primary">{task.project}</span>
            <span className="rounded-md bg-muted px-2 py-1 text-xs">{task.section}</span>
            <span className="rounded-md bg-muted px-2 py-1 text-xs">{task.module}</span>
            <WorkStatusBadge status={task.status} />
            <QueueStatusBadge status={task.queueStatus} />
            <ReviewStatusBadge status={task.reviewStatus} />
          </div>
        </div>

        <ScrollArea className="flex-1">
          <div className="space-y-6 p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">{task.feature}</p>
              <h3 className="mt-0.5 text-base font-semibold">{task.featureName}</h3>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Start", value: formatDate(task.startDate, { day: "numeric", month: "short" }) },
                { label: "Due", value: formatDate(task.dueDate, { day: "numeric", month: "short" }) },
                { label: "End", value: task.endDate ? formatDate(task.endDate, { day: "numeric", month: "short" }) : "—" },
              ].map((m) => (
                <div key={m.label} className="rounded-lg border bg-muted/30 p-3">
                  <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Clock className="size-3" /> {m.label}
                  </div>
                  <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums">{m.value}</p>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between rounded-lg border bg-muted/30 p-3">
              <span className="text-sm font-medium">Verification</span>
              <VerificationStatusBadge status={task.verificationStatus} />
            </div>

            {verifier && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <ShieldCheck className="size-4 text-success" />
                Verified by <span className="font-medium text-foreground">{verifier.name}</span>
                {task.verifiedAt && <span>· {formatDate(task.verifiedAt, { day: "numeric", month: "short" })}</span>}
              </div>
            )}

            <Separator />

            {isAssignee && !isManager ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-muted-foreground">Status</p>
                    <Select value={status} onValueChange={(v) => setStatus(v as WorkStatus)}>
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
                    <p className="text-xs font-medium text-muted-foreground">Queue status</p>
                    <Select value={queueStatus} onValueChange={(v) => setQueueStatus(v as QueueStatus)}>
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
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">Blockers</p>
                  <Textarea value={blockers} onChange={(e) => setBlockers(e.target.value)} rows={2} placeholder="Anything blocking progress…" />
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">Remarks</p>
                  <Textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} rows={2} placeholder="Notes for the person who assigned this…" />
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <Field icon={ShieldAlert} label="Blockers" value={task.blockers} tone="warning" />
                <Field icon={TriangleAlert} label="Remarks" value={task.remarks} />
              </div>
            )}

            <Separator />

            <CommentThread
              comments={task.comments}
              onSubmit={(body, parentId) => addTaskComment(task.id, body, parentId)}
            />
          </div>
        </ScrollArea>

        {/* Footer actions */}
        <div className="border-t p-4">
          {isManager ? (
            <div className="space-y-2">
              {canReview && (
                <>
                  <p className="text-xs font-medium text-muted-foreground">Review this task</p>
                  <div className="grid grid-cols-2 gap-2">
                    {REVIEW_ACTIONS.map((a) => (
                      <Button
                        key={a.status}
                        variant={a.variant as "success" | "outline" | "destructive"}
                        size="sm"
                        onClick={() => applyReview(a.status)}
                        disabled={task.reviewStatus === a.status}
                      >
                        <a.icon className="size-4" /> {a.label}
                      </Button>
                    ))}
                  </div>
                </>
              )}
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" onClick={() => onEdit?.(task)}>
                  <Pencil className="size-4" /> Edit task
                </Button>
                {canVerify ? (
                  <Button variant="success" onClick={runVerify}>
                    <CheckCircle2 className="size-4" /> Verify
                  </Button>
                ) : (
                  <div className="flex items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground">
                    <ShieldCheck className="mr-1.5 size-3.5 text-success" /> Verified
                  </div>
                )}
              </div>
            </div>
          ) : isAssignee ? (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={saveProgress} disabled={saving}>
                {saving ? "Saving…" : "Save progress"}
              </Button>
              {canSubmit ? (
                <Button onClick={submitForReview} disabled={saving}>
                  <SendHorizontal className="size-4" /> Submit for review
                </Button>
              ) : (
                <div className="flex items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground">
                  {task.verificationStatus === "verified" ? "Verified" : "Awaiting review"}
                </div>
              )}
            </div>
          ) : (
            <p className="text-center text-xs text-muted-foreground">
              Due {formatDate(task.dueDate, { day: "numeric", month: "short", year: "numeric" })}
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
