import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  QUEUE_STATUS_META,
  REVIEW_STATUS_META,
  VERIFICATION_STATUS_META,
  WORK_STATUS_META,
} from "@/constants";
import type { EmployeeStatus, QueueStatus, ReviewStatus, VerificationStatus, WorkStatus } from "@/types";

type BadgeVariant = React.ComponentProps<typeof Badge>["variant"];

export function QueueStatusBadge({ status }: { status: QueueStatus }) {
  const meta = QUEUE_STATUS_META[status];
  return <Badge variant={meta.badge as BadgeVariant}>{meta.label}</Badge>;
}

export function VerificationStatusBadge({ status }: { status: VerificationStatus }) {
  const meta = VERIFICATION_STATUS_META[status];
  return (
    <Badge variant={meta.badge as BadgeVariant} className="gap-1.5">
      <span className={cn("size-1.5 rounded-full", meta.dot)} />
      {meta.label}
    </Badge>
  );
}

export function WorkStatusBadge({ status }: { status: WorkStatus }) {
  const meta = WORK_STATUS_META[status];
  return <Badge variant={meta.badge as BadgeVariant}>{meta.label}</Badge>;
}

export function ReviewStatusBadge({ status }: { status: ReviewStatus }) {
  const meta = REVIEW_STATUS_META[status];
  return <Badge variant={meta.badge as BadgeVariant}>{meta.label}</Badge>;
}

const EMPLOYEE_STATUS_META: Record<EmployeeStatus, { label: string; variant: BadgeVariant; dot: string }> = {
  active: { label: "Active", variant: "success", dot: "bg-success" },
  inactive: { label: "Deactivated", variant: "destructive", dot: "bg-destructive" },
  on_leave: { label: "On Leave", variant: "warning", dot: "bg-warning" },
  invited: { label: "Invited", variant: "info", dot: "bg-info" },
};

export function EmployeeStatusBadge({ status }: { status: EmployeeStatus }) {
  const meta = EMPLOYEE_STATUS_META[status];
  return (
    <Badge variant={meta.variant} className="gap-1.5">
      <span className={cn("size-1.5 rounded-full", meta.dot)} />
      {meta.label}
    </Badge>
  );
}

export function RoleBadge({ role }: { role: "SUPER_ADMIN" | "EMPLOYEE" }) {
  return role === "SUPER_ADMIN" ? (
    <Badge variant="default" className="gap-1">
      Super Admin
    </Badge>
  ) : (
    <Badge variant="muted">Employee</Badge>
  );
}
