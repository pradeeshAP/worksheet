"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { toast } from "sonner";
import {
  Ban,
  CheckCircle2,
  KeyRound,
  LayoutGrid,
  Mail,
  MoreHorizontal,
  Pencil,
  Phone,
  Plus,
  Rows3,
  Search,
  Send,
  Trash2,
  UserPlus,
  Users,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Pagination } from "@/components/shared/pagination";
import { UserAvatar } from "@/components/shared/user-avatar";
import { EmployeeStatusBadge, RoleBadge } from "@/components/shared/badges";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmployeeFormDialog } from "./employee-form-dialog";
import { useApp } from "@/contexts/app-context";
import { usePermissions } from "@/hooks/use-permissions";
import { useVisibility } from "@/hooks/use-visibility";
import { DEPARTMENTS } from "@/constants";
import { authApi } from "@/services/api";
import { ApiError } from "@/services/api-client";
import type { Employee } from "@/types";

const PAGE_SIZE = 8;

export function EmployeesView() {
  const { employees, getEmployee, deleteEmployee, setEmployeeStatus, resendInvite } = useApp();
  const { can, isSuperAdmin } = usePermissions();
  const { viewableEmployees } = useVisibility();
  const router = useRouter();
  const canManage = can("canManageEmployees");

  // Admins & managers see everyone; scoped managers see just their team.
  const baseList = isSuperAdmin || canManage ? employees : viewableEmployees;

  const [view, setView] = React.useState<"table" | "cards">("table");
  const [query, setQuery] = React.useState("");
  const [dept, setDept] = React.useState("all");
  const [role, setRole] = React.useState("all");
  const [status, setStatus] = React.useState("all");
  const [page, setPage] = React.useState(1);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Employee | null>(null);
  const [confirm, setConfirm] = React.useState<{ type: "delete" | "reset"; emp: Employee } | null>(null);

  const filtered = React.useMemo(
    () =>
      baseList.filter((e) => {
        if (query) {
          const hay = `${e.name} ${e.email} ${e.employeeId} ${e.designation} ${e.department}`.toLowerCase();
          if (!hay.includes(query.toLowerCase())) return false;
        }
        if (dept !== "all" && e.department !== dept) return false;
        if (role !== "all" && e.role !== role) return false;
        if (status !== "all" && e.status !== status) return false;
        return true;
      }),
    [baseList, query, dept, role, status]
  );

  React.useEffect(() => setPage(1), [query, dept, role, status]);

  const pageCount = Math.ceil(filtered.length / PAGE_SIZE);
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (e: Employee) => {
    setEditing(e);
    setFormOpen(true);
  };

  const toggleStatus = (e: Employee) => {
    const next = e.status === "inactive" ? "active" : "inactive";
    setEmployeeStatus(e.id, next);
    toast.success(next === "inactive" ? "Employee deactivated" : "Employee reactivated", { description: e.name });
  };

  const runConfirm = async () => {
    if (!confirm) return;
    if (confirm.type === "delete") {
      deleteEmployee(confirm.emp.id);
      toast.success("Employee deleted", { description: confirm.emp.name });
      return;
    }
    try {
      await authApi.forgotPassword(confirm.emp.email);
      toast.success("Password reset link sent", { description: confirm.emp.email });
    } catch (err) {
      toast.error("Could not send reset link", { description: err instanceof ApiError ? err.message : undefined });
    }
  };

  const runResendInvite = async (e: Employee) => {
    try {
      await resendInvite(e.id);
      toast.success("Invite resent", { description: e.email });
    } catch (err) {
      toast.error("Could not resend invite", { description: err instanceof ApiError ? err.message : undefined });
    }
  };

  const RowActions = ({ e }: { e: Employee }) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" onClick={(ev) => ev.stopPropagation()}>
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={() => router.push(`/employees/${e.id}`)}>
          <Users /> View profile
        </DropdownMenuItem>
        {canManage && (
          <>
            <DropdownMenuItem onClick={() => openEdit(e)}>
              <Pencil /> Edit
            </DropdownMenuItem>
            {e.status === "invited" ? (
              <DropdownMenuItem onClick={() => runResendInvite(e)}>
                <Send /> Resend invite
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onClick={() => setConfirm({ type: "reset", emp: e })}>
                <KeyRound /> Reset password
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => toggleStatus(e)}>
              {e.status === "inactive" ? <CheckCircle2 /> : <Ban />}
              {e.status === "inactive" ? "Reactivate" : "Deactivate"}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => setConfirm({ type: "delete", emp: e })}>
              <Trash2 /> Delete
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employees"
        description={`${employees.length} people across ${new Set(employees.map((e) => e.department)).size} departments.`}
        icon={Users}
        actions={
          canManage && (
            <Button onClick={openCreate}>
              <UserPlus className="size-4" /> Create Employee
            </Button>
          )
        }
      />

      <Card>
        <CardContent className="flex flex-col gap-3 py-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, email, ID…" className="pl-9" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={dept} onValueChange={setDept}>
              <SelectTrigger size="sm" className="w-[150px]"><SelectValue placeholder="Department" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All departments</SelectItem>
                {DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger size="sm" className="w-[130px]"><SelectValue placeholder="Role" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All roles</SelectItem>
                <SelectItem value="SUPER_ADMIN">Super Admin</SelectItem>
                <SelectItem value="EMPLOYEE">Employee</SelectItem>
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger size="sm" className="w-[130px]"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="on_leave">On Leave</SelectItem>
                <SelectItem value="invited">Invited</SelectItem>
                <SelectItem value="inactive">Deactivated</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex items-center gap-1 rounded-lg border p-1">
              <Button variant={view === "table" ? "secondary" : "ghost"} size="icon-sm" onClick={() => setView("table")} aria-label="Table view">
                <Rows3 className="size-4" />
              </Button>
              <Button variant={view === "cards" ? "secondary" : "ghost"} size="icon-sm" onClick={() => setView("cards")} aria-label="Card view">
                <LayoutGrid className="size-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState icon={Users} title="No employees found" description="Try adjusting your search or filters." />
      ) : view === "table" ? (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Designation</TableHead>
                <TableHead>Manager</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {paged.map((e) => {
                const mgr = e.reportingManagerId ? getEmployee(e.reportingManagerId) : null;
                return (
                  <TableRow key={e.id} className="cursor-pointer" onClick={() => router.push(`/employees/${e.id}`)}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <UserAvatar employee={e} className="size-9" />
                        <div className="min-w-0">
                          <p className="font-medium">{e.name}</p>
                          <p className="text-xs text-muted-foreground">{e.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">{e.department}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{e.designation}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{mgr?.name.split(" ")[0] ?? "—"}</TableCell>
                    <TableCell><RoleBadge role={e.role} /></TableCell>
                    <TableCell><EmployeeStatusBadge status={e.status} /></TableCell>
                    <TableCell onClick={(ev) => ev.stopPropagation()}><RowActions e={e} /></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {paged.map((e, i) => {
            const mgr = e.reportingManagerId ? getEmployee(e.reportingManagerId) : null;
            return (
              <motion.div key={e.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.03, 0.3) }}>
                <Card className="group relative gap-0 p-5 text-center transition-shadow hover:shadow-md">
                  <div className="absolute right-2 top-2" onClick={(ev) => ev.stopPropagation()}>
                    <RowActions e={e} />
                  </div>
                  <button className="flex w-full flex-col items-center" onClick={() => router.push(`/employees/${e.id}`)}>
                    <UserAvatar employee={e} className="size-16" ring />
                    <p className="mt-3 font-semibold">{e.name}</p>
                    <p className="text-xs text-muted-foreground">{e.designation}</p>
                    <div className="mt-2 flex items-center gap-1.5">
                      <RoleBadge role={e.role} />
                      <EmployeeStatusBadge status={e.status} />
                    </div>
                    <div className="mt-4 w-full space-y-1.5 border-t pt-3 text-left text-xs text-muted-foreground">
                      <p className="flex items-center gap-1.5 truncate"><Mail className="size-3.5" /> {e.email}</p>
                      <p className="flex items-center gap-1.5"><Phone className="size-3.5" /> {e.phone}</p>
                      <p className="flex items-center gap-1.5"><Users className="size-3.5" /> {mgr ? mgr.name : "No manager"}</p>
                    </div>
                  </button>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      {filtered.length > 0 && (
        <Pagination page={page} pageCount={pageCount} onPageChange={setPage} total={filtered.length} pageSize={PAGE_SIZE} />
      )}

      {canManage && <EmployeeFormDialog open={formOpen} onOpenChange={setFormOpen} employee={editing} />}
      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(v) => !v && setConfirm(null)}
        title={confirm?.type === "delete" ? "Delete employee?" : "Reset password?"}
        description={
          confirm?.type === "delete"
            ? `This permanently removes ${confirm?.emp.name} and their records from the workspace.`
            : `Send a password reset link to ${confirm?.emp.email}? They'll be prompted to set a new password.`
        }
        confirmLabel={confirm?.type === "delete" ? "Delete" : "Send reset link"}
        destructive={confirm?.type === "delete"}
        onConfirm={runConfirm}
      />
    </div>
  );
}
