"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Ban,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Lightbulb,
  Paperclip,
  Pencil,
  RotateCcw,
  ShieldAlert,
  Target,
  TriangleAlert,
  Trophy,
} from "lucide-react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { UserAvatar } from "@/components/shared/user-avatar";
import { QueueStatusBadge, ReviewStatusBadge, VerificationStatusBadge, WorkStatusBadge } from "@/components/shared/badges";
import { CommentThread } from "./comment-thread";
import { useApp } from "@/contexts/app-context";
import { useAuth } from "@/contexts/auth-context";
import { usePermissions } from "@/hooks/use-permissions";
import { cn, formatDate } from "@/lib/utils";
import type { ReviewStatus, WorkUpdate } from "@/types";
import { apiClient } from "@/services/api-client";
import { workUpdatesApi } from "@/services/api";

function Field({
  icon: Icon,
  label,
  value,
  tone = "default",
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  tone?: "default" | "warning" | "success" | "info";
}) {
  if (!value) return null;
  const tones = {
    default: "text-muted-foreground",
    warning: "text-warning",
    success: "text-success",
    info: "text-info",
  };
  return (
    <div>
      <div className={cn("mb-1 flex items-center gap-1.5 text-xs font-medium", tones[tone])}>
        <Icon className="size-3.5" /> {label}
      </div>
      <p className="whitespace-pre-wrap text-sm text-foreground/90">{value}</p>
    </div>
  );
}

const REVIEW_ACTIONS: { status: ReviewStatus; label: string; icon: React.ElementType; variant: string }[] = [
  { status: "approved", label: "Approve", icon: CheckCircle2, variant: "success" },
  { status: "needs_changes", label: "Needs Changes", icon: RotateCcw, variant: "outline" },
  { status: "rejected", label: "Reject", icon: Ban, variant: "destructive" },
  { status: "reviewed", label: "Mark Reviewed", icon: Eye, variant: "outline" },
];

export function WorkUpdateDrawer({
  work,
  open,
  onOpenChange,
}: {
  work: WorkUpdate | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { getEmployee, setReviewStatus, addComment } = useApp();
  const { user } = useAuth();
  const { can } = usePermissions();
  const router = useRouter();

  if (!work) return null;
  const emp = getEmployee(work.employeeId);
  const isOwner = user?.id === work.employeeId;
  const canReview = can("canReviewWork") && !isOwner;

  const applyReview = async (status: ReviewStatus) => {
    await setReviewStatus(work.id, status);
    toast.success(`Update ${status.replace("_", " ")}`, {
      description: `${emp?.name}'s update on ${work.project}.`,
    });
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-xl">
        {/* Header */}
        <div className="border-b p-5">
          <div className="flex items-start justify-between gap-3 pr-8">
            <div className="flex items-center gap-3">
              {emp && <UserAvatar employee={emp} className="size-11" />}
              <div>
                <p className="font-semibold">{emp?.name}</p>
                <p className="text-xs text-muted-foreground">
                  {emp?.designation} · {emp?.employeeId}
                </p>
              </div>
            </div>
            {work.isDraft ? <Badge variant="muted">Draft</Badge> : <ReviewStatusBadge status={work.reviewStatus} />}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-primary/10 px-2 py-1 text-xs font-medium text-primary">
              {work.project}
            </span>
            <span className="rounded-md bg-muted px-2 py-1 text-xs">{work.module}</span>
            <WorkStatusBadge status={work.status} />
            <QueueStatusBadge status={work.queueStatus} />
            <span className="ml-auto text-xs text-muted-foreground">{formatDate(work.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
          </div>
        </div>

        <ScrollArea className="flex-1">
          <div className="space-y-6 p-5">
            {/* Task */}
            <div>
              <h3 className="text-base font-semibold">{work.task}</h3>
              <p className="mt-1.5 whitespace-pre-wrap text-sm text-muted-foreground">{work.description}</p>
            </div>

            {/* Meta grid */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Start", value: formatDate(work.startDate, { day: "numeric", month: "short" }) },
                { label: "Due", value: formatDate(work.dueDate, { day: "numeric", month: "short" }) },
                { label: "End", value: work.endDate ? formatDate(work.endDate, { day: "numeric", month: "short" }) : "—" },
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
              <VerificationStatusBadge status={work.verificationStatus} />
            </div>

            <Separator />

            <div className="space-y-5">
              <Field icon={TriangleAlert} label="Issues" value={work.issues} tone="warning" />
              <Field icon={ShieldAlert} label="Blockers" value={work.blockers} tone="warning" />
              <Field icon={Lightbulb} label="Solutions" value={work.solutions} tone="info" />
              <Field icon={Trophy} label="Achievements" value={work.achievements} tone="success" />
              <Field icon={Target} label="Tomorrow's Plan" value={work.tomorrowPlan} />
            </div>

            {work.attachments.length > 0 && (
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Paperclip className="size-3.5" /> Attachments ({work.attachments.length})
                </div>
                <div className="space-y-2">
                  {work.attachments.map((a) => (
                    <div key={a.id} className="flex items-center gap-2.5 rounded-lg border bg-card p-2.5">
                      <div className="flex size-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                        <FileText className="size-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{a.name}</p>
                        <p className="text-xs text-muted-foreground">{(a.size / 1024).toFixed(0)} KB</p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={async () => {
                          const res = await apiClient.getRaw(workUpdatesApi.attachmentDownloadUrl(work.id, a.id));
                          const blob = await res.blob();
                          const url = URL.createObjectURL(blob);
                          const link = document.createElement("a");
                          link.href = url;
                          link.download = a.name;
                          link.click();
                          URL.revokeObjectURL(url);
                        }}
                      >
                        Download
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <Separator />

            <CommentThread
              comments={work.comments}
              onSubmit={(body, parentId) => user && addComment(work.id, user.id, body, parentId)}
            />
          </div>
        </ScrollArea>

        {/* Footer actions */}
        <div className="border-t p-4">
          {canReview ? (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Review this update</p>
              <div className="grid grid-cols-2 gap-2">
                {REVIEW_ACTIONS.map((a) => (
                  <Button
                    key={a.status}
                    variant={a.variant as "success" | "outline" | "destructive"}
                    size="sm"
                    onClick={() => applyReview(a.status)}
                    disabled={work.reviewStatus === a.status}
                  >
                    <a.icon className="size-4" /> {a.label}
                  </Button>
                ))}
              </div>
            </div>
          ) : isOwner && can("canEditOwnWork") ? (
            <Button
              className="w-full"
              onClick={() => {
                onOpenChange(false);
                router.push(`/work-updates/new?edit=${work.id}`);
              }}
            >
              <Pencil className="size-4" /> Edit this update
            </Button>
          ) : (
            <p className="text-center text-xs text-muted-foreground">
              Submitted on {formatDate(work.submittedAt ?? work.date, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
