"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  CalendarDays,
  Clock,
  KeyRound,
  Mail,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  Send,
  ShieldCheck,
  UserCog,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { UserAvatar } from "@/components/shared/user-avatar";
import { MiniCalendar } from "@/components/shared/mini-calendar";
import {
  EmployeeStatusBadge,
  ReviewStatusBadge,
  RoleBadge,
  WorkStatusBadge,
} from "@/components/shared/badges";
import { PermissionsEditor } from "./permissions-editor";
import { VisibilityEditor } from "./visibility-editor";
import { EmployeeFormDialog } from "./employee-form-dialog";
import { WorkUpdateDrawer } from "@/features/work-updates/work-update-drawer";
import { useApp } from "@/contexts/app-context";
import { usePermissions } from "@/hooks/use-permissions";
import { PERMISSION_META } from "@/constants";
import { describeVisibility } from "@/lib/visibility";
import { cn, formatDate, timeAgo } from "@/lib/utils";
import { authApi } from "@/services/api";
import { ApiError } from "@/services/api-client";
import type { Permissions, WorkUpdate } from "@/types";

export function EmployeeDetailView({ employeeId }: { employeeId: string }) {
  const router = useRouter();
  const { employees, workUpdates, events, getEmployee, updateEmployee, resendInvite } = useApp();
  const { can, isSuperAdmin } = usePermissions();
  const canManage = can("canManageEmployees");

  const employee = getEmployee(employeeId);
  const [editOpen, setEditOpen] = React.useState(false);
  const [drawer, setDrawer] = React.useState<WorkUpdate | null>(null);
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  if (!employee) {
    return (
      <EmptyState
        icon={UserCog}
        title="Employee not found"
        description="This profile may have been removed."
        action={<Button onClick={() => router.push("/employees")}>Back to Employees</Button>}
      />
    );
  }

  const manager = employee.reportingManagerId ? getEmployee(employee.reportingManagerId) : null;
  const reports = employees.filter((e) => e.reportingManagerId === employee.id);
  const empUpdates = workUpdates
    .filter((w) => w.employeeId === employee.id && !w.isDraft)
    .sort((a, b) => +new Date(b.date) - +new Date(a.date));
  const empComments = workUpdates
    .flatMap((w) => w.comments.filter((c) => c.authorId === employee.id).map((c) => ({ ...c, work: w })))
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  const empEvents = events.filter(
    (e) => e.ownerId === employee.id || e.attendees?.includes(employee.id)
  );

  const completedCount = empUpdates.filter((w) => w.status === "completed").length;
  const avgCompletion = empUpdates.length ? Math.round((completedCount / empUpdates.length) * 100) : 0;
  const approved = empUpdates.filter((w) => w.reviewStatus === "approved").length;
  const verified = empUpdates.filter((w) => w.verificationStatus === "verified").length;

  const openUpdate = (w: WorkUpdate) => {
    setDrawer(w);
    setDrawerOpen(true);
  };

  const infoRows = [
    { icon: Mail, label: "Email", value: employee.email },
    { icon: Phone, label: "Phone", value: employee.phone },
    { icon: MapPin, label: "Location", value: employee.location },
    { icon: Building2, label: "Department", value: employee.department },
    { icon: Briefcase, label: "Designation", value: employee.designation },
    { icon: CalendarDays, label: "Joined", value: formatDate(employee.joiningDate, { day: "numeric", month: "long", year: "numeric" }) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={() => router.push("/employees")}>
          <ArrowLeft className="size-4" /> All Employees
        </Button>
        {canManage && (
          <div className="flex gap-2">
            {employee.status === "invited" ? (
              <Button
                variant="outline"
                onClick={async () => {
                  try {
                    await resendInvite(employee.id);
                    toast.success("Invite resent", { description: employee.email });
                  } catch (err) {
                    toast.error("Could not resend invite", { description: err instanceof ApiError ? err.message : undefined });
                  }
                }}
              >
                <Send className="size-4" /> Resend Invite
              </Button>
            ) : (
              <Button
                variant="outline"
                onClick={async () => {
                  try {
                    await authApi.forgotPassword(employee.email);
                    toast.success("Reset link sent", { description: employee.email });
                  } catch (err) {
                    toast.error("Could not send reset link", { description: err instanceof ApiError ? err.message : undefined });
                  }
                }}
              >
                <KeyRound className="size-4" /> Reset Password
              </Button>
            )}
            <Button onClick={() => setEditOpen(true)}>
              <Pencil className="size-4" /> Edit
            </Button>
          </div>
        )}
      </div>

      {/* Profile header */}
      <Card className="overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-primary/80 via-violet-500/70 to-indigo-500/70" />
        <CardContent className="pt-0">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <UserAvatar employee={employee} className="-mt-10 size-24 ring-4 ring-card" />
            <div className="flex-1 pb-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-tight">{employee.name}</h1>
                <RoleBadge role={employee.role} />
                <EmployeeStatusBadge status={employee.status} />
              </div>
              <p className="text-sm text-muted-foreground">
                {employee.designation} · {employee.department} · {employee.employeeId}
              </p>
            </div>
            <div className="flex gap-6 pb-1 text-center">
              {[
                { label: "Updates", value: empUpdates.length },
                { label: "Verified", value: verified },
                { label: "Approved", value: approved },
              ].map((s) => (
                <div key={s.label}>
                  <p className="text-xl font-semibold tabular-nums">{s.value}</p>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="profile">
        <TabsList className="flex-wrap">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="work">Work History</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="comments">Comments</TabsTrigger>
          <TabsTrigger value="calendar">Calendar</TabsTrigger>
          <TabsTrigger value="permissions">Permissions</TabsTrigger>
        </TabsList>

        {/* Profile */}
        <TabsContent value="profile" className="space-y-6 pt-5">
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <Card>
                <CardHeader><CardTitle className="text-base">Contact & Employment</CardTitle></CardHeader>
                <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {infoRows.map((r) => (
                    <div key={r.label} className="flex items-center gap-3 rounded-lg border bg-muted/20 p-3">
                      <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <r.icon className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">{r.label}</p>
                        <p className="truncate text-sm font-medium">{r.value}</p>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {employee.bio && (
                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-base">About</CardTitle></CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">{employee.bio}</p>
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader><CardTitle className="text-base">Personal & Professional Details</CardTitle></CardHeader>
                <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {[
                    { label: "Date of birth", value: employee.dateOfBirth ? formatDate(employee.dateOfBirth, { day: "numeric", month: "long", year: "numeric" }) : null },
                    { label: "Gender", value: employee.gender },
                    { label: "Blood group", value: employee.bloodGroup },
                    { label: "Marital status", value: employee.maritalStatus },
                    { label: "Work mode", value: employee.workMode ? employee.workMode.replace("_", " ") : null },
                    { label: "Employment type", value: employee.employmentType ? employee.employmentType.replace("_", " ") : null },
                    { label: "Shift", value: employee.shift },
                    { label: "Experience", value: employee.experienceYears != null ? `${employee.experienceYears} years` : null },
                    { label: "Address", value: employee.address },
                  ].map((f) => (
                    <div key={f.label} className="rounded-lg border bg-muted/20 p-3">
                      <p className="text-xs text-muted-foreground">{f.label}</p>
                      <p className="truncate text-sm font-medium capitalize">{f.value ?? "—"}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {employee.skills && employee.skills.length > 0 && (
                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-base">Skills</CardTitle></CardHeader>
                  <CardContent className="flex flex-wrap gap-2">
                    {employee.skills.map((s) => (
                      <Badge key={s} variant="muted">{s}</Badge>
                    ))}
                  </CardContent>
                </Card>
              )}

              <div className="grid gap-6 sm:grid-cols-2">
                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-base">Emergency Contact</CardTitle></CardHeader>
                  <CardContent>
                    {employee.emergencyContact ? (
                      <div className="grid grid-cols-1 gap-3">
                        <div>
                          <p className="text-xs text-muted-foreground">Name</p>
                          <p className="text-sm font-medium">{employee.emergencyContact.name || "—"}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Relation</p>
                          <p className="text-sm font-medium">{employee.emergencyContact.relation || "—"}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Phone</p>
                          <p className="text-sm font-medium">{employee.emergencyContact.phone || "—"}</p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">Not provided.</p>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-base">Links</CardTitle></CardHeader>
                  <CardContent className="space-y-2">
                    {[
                      { label: "GitHub", value: employee.github },
                      { label: "LinkedIn", value: employee.linkedin },
                      { label: "Website", value: employee.website },
                    ].map((l) => (
                      <div key={l.label} className="flex items-center justify-between gap-3 text-sm">
                        <span className="text-muted-foreground">{l.label}</span>
                        {l.value ? (
                          <a href={l.value} target="_blank" rel="noreferrer" className="truncate font-medium text-primary hover:underline">
                            {l.value}
                          </a>
                        ) : (
                          <span className="font-medium text-muted-foreground">—</span>
                        )}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>
            </div>

            <div className="space-y-6">
              <Card>
                <CardHeader><CardTitle className="text-base">Reporting</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="mb-2 text-xs font-medium text-muted-foreground">Reports to</p>
                    {manager ? (
                      <Link href={`/employees/${manager.id}`} className="flex items-center gap-2.5 rounded-lg border p-2 transition-colors hover:bg-accent/60">
                        <UserAvatar employee={manager} className="size-9" />
                        <div>
                          <p className="text-sm font-medium">{manager.name}</p>
                          <p className="text-xs text-muted-foreground">{manager.designation}</p>
                        </div>
                      </Link>
                    ) : (
                      <p className="text-sm text-muted-foreground">No reporting manager</p>
                    )}
                  </div>
                  <Separator />
                  <div>
                    <p className="mb-2 text-xs font-medium text-muted-foreground">Direct reports ({reports.length})</p>
                    <div className="space-y-1.5">
                      {reports.length === 0 && <p className="text-sm text-muted-foreground">None</p>}
                      {reports.map((r) => (
                        <Link key={r.id} href={`/employees/${r.id}`} className="flex items-center gap-2.5 rounded-lg p-1.5 transition-colors hover:bg-accent/60">
                          <UserAvatar employee={r} className="size-8" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{r.name}</p>
                            <p className="truncate text-xs text-muted-foreground">{r.designation}</p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base">Avg. Completion</CardTitle></CardHeader>
                <CardContent>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="text-muted-foreground">Across {empUpdates.length} updates</span>
                    <span className="font-semibold">{avgCompletion}%</span>
                  </div>
                  <Progress value={avgCompletion} />
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* Work History */}
        <TabsContent value="work" className="space-y-3 pt-5">
          {empUpdates.length === 0 ? (
            <EmptyState icon={Clock} title="No work updates yet" />
          ) : (
            empUpdates.map((w) => (
              <button
                key={w.id}
                onClick={() => openUpdate(w)}
                className="flex w-full items-center gap-4 rounded-xl border bg-card p-4 text-left transition-shadow hover:shadow-sm"
              >
                <div className="flex size-11 shrink-0 flex-col items-center justify-center rounded-lg border">
                  <span className="text-sm font-bold leading-none">{new Date(w.date).getDate()}</span>
                  <span className="text-[9px] uppercase text-muted-foreground">{new Date(w.date).toLocaleDateString("en-US", { month: "short" })}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{w.task}</p>
                  <p className="truncate text-xs text-muted-foreground">{w.project} · {w.module}</p>
                </div>
                <div className="hidden items-center gap-2 md:flex">
                  <WorkStatusBadge status={w.status} />
                </div>
                <ReviewStatusBadge status={w.reviewStatus} />
              </button>
            ))
          )}
        </TabsContent>

        {/* Timeline */}
        <TabsContent value="timeline" className="pt-5">
          <Card>
            <CardContent className="pt-6">
              <ol className="relative space-y-5 border-l pl-6">
                {empUpdates.slice(0, 12).map((w) => (
                  <li key={w.id} className="relative">
                    <span className={cn("absolute -left-[27px] mt-1 size-3 rounded-full border-2 border-card", w.status === "completed" ? "bg-success" : w.status === "blocked" ? "bg-destructive" : "bg-primary")} />
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">{w.task}</p>
                      <span className="text-xs text-muted-foreground">{formatDate(w.date)}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{w.project} · {w.module}</p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <WorkStatusBadge status={w.status} />
                      <ReviewStatusBadge status={w.reviewStatus} />
                    </div>
                  </li>
                ))}
                {empUpdates.length === 0 && <p className="text-sm text-muted-foreground">No activity recorded.</p>}
              </ol>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Comments */}
        <TabsContent value="comments" className="space-y-3 pt-5">
          {empComments.length === 0 ? (
            <EmptyState icon={MessageSquare} title="No comments yet" />
          ) : (
            empComments.map((c) => (
              <button key={c.id} onClick={() => openUpdate(c.work)} className="flex w-full gap-3 rounded-xl border bg-card p-4 text-left transition-shadow hover:shadow-sm">
                <UserAvatar employee={employee} className="size-9" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm">{c.body}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    on {c.work.project} · {c.work.task} · {timeAgo(c.createdAt)}
                  </p>
                </div>
              </button>
            ))
          )}
        </TabsContent>

        {/* Calendar */}
        <TabsContent value="calendar" className="pt-5">
          <div className="grid gap-6 md:grid-cols-[300px_1fr]">
            <Card><CardContent className="pt-6"><MiniCalendar events={empEvents} /></CardContent></Card>
            <Card>
              <CardHeader><CardTitle className="text-base">Events & Meetings ({empEvents.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {empEvents.length === 0 && <p className="text-sm text-muted-foreground">No events.</p>}
                {empEvents.slice(0, 10).map((e) => (
                  <div key={e.id} className="flex items-center gap-3 rounded-lg border p-2.5">
                    <div className="flex size-10 flex-col items-center justify-center rounded-lg bg-muted">
                      <span className="text-sm font-bold leading-none">{new Date(e.start).getDate()}</span>
                      <span className="text-[9px] uppercase text-muted-foreground">{new Date(e.start).toLocaleDateString("en-US", { month: "short" })}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{e.title}</p>
                      <p className="text-xs text-muted-foreground capitalize">{e.category}</p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Permissions */}
        <TabsContent value="permissions" className="pt-5">
          <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ShieldCheck className="size-4 text-primary" /> Access Control
                </CardTitle>
              </CardHeader>
              <CardContent>
                <PermissionsEditor
                  value={employee.permissions}
                  locked={employee.role === "SUPER_ADMIN"}
                  disabled={!isSuperAdmin}
                  onChange={(p: Permissions) => {
                    updateEmployee(employee.id, { permissions: p });
                    toast.success("Permissions updated");
                  }}
                />
                {!isSuperAdmin && (
                  <p className="mt-3 text-xs text-muted-foreground">Only Super Admins can modify permissions.</p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">Granted Capabilities</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {PERMISSION_META.filter((p) => employee.role === "SUPER_ADMIN" || employee.permissions[p.key]).map((p) => (
                  <Badge key={p.key} variant="success">{p.label}</Badge>
                ))}
                {employee.role !== "SUPER_ADMIN" &&
                  PERMISSION_META.filter((p) => !employee.permissions[p.key]).map((p) => (
                    <Badge key={p.key} variant="muted">{p.label}</Badge>
                  ))}
              </CardContent>
            </Card>
          </div>

          {/* Work-update visibility */}
          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="size-4 text-primary" /> Work-Update Visibility
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Currently: <span className="font-medium text-foreground">{describeVisibility(employee, employees)}</span>
              </p>
            </CardHeader>
            <CardContent>
              {isSuperAdmin ? (
                <VisibilityEditor
                  value={employee.workVisibility}
                  employees={employees}
                  selfId={employee.id}
                  role={employee.role}
                  onChange={(v) => {
                    updateEmployee(employee.id, { workVisibility: v });
                    toast.success("Work-update access updated");
                  }}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Only Super Admins can change which employees&apos; work updates this person can access.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {canManage && <EmployeeFormDialog open={editOpen} onOpenChange={setEditOpen} employee={employee} />}
      <WorkUpdateDrawer work={drawer} open={drawerOpen} onOpenChange={setDrawerOpen} />
    </div>
  );
}
