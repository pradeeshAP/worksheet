"use client";

import * as React from "react";
import { toast } from "sonner";
import { Camera } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { PermissionsEditor } from "./permissions-editor";
import { VisibilityEditor } from "./visibility-editor";
import { useApp } from "@/contexts/app-context";
import {
  DEPARTMENTS,
  DESIGNATIONS,
  EMPLOYEE_DEFAULT_PERMISSIONS,
  LOCATIONS,
  SUPER_ADMIN_PERMISSIONS,
} from "@/constants";
import { avatarColor, initials } from "@/lib/utils";
import type { Employee, EmployeeStatus, Permissions, Role, WorkVisibility } from "@/types";

export function EmployeeFormDialog({
  open,
  onOpenChange,
  employee,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  employee?: Employee | null;
}) {
  const { employees, addEmployee, updateEmployee } = useApp();
  const isEdit = !!employee;

  const nextId = React.useMemo(() => {
    const nums = employees.map((e) => parseInt(e.employeeId.replace("ASC-", ""), 10)).filter((n) => !isNaN(n));
    return `ASC-${String(Math.max(0, ...nums) + 1).padStart(4, "0")}`;
  }, [employees]);

  const blank = React.useMemo(
    () => ({
      employeeId: nextId,
      name: "",
      email: "",
      phone: "+91 ",
      department: DEPARTMENTS[0] as string,
      designation: DESIGNATIONS[2] as string,
      role: "EMPLOYEE" as Role,
      joiningDate: new Date().toISOString().slice(0, 10),
      reportingManagerId: "e1" as string | null,
      status: "active" as EmployeeStatus,
      location: LOCATIONS[0] as string,
      permissions: { ...EMPLOYEE_DEFAULT_PERMISSIONS },
      workVisibility: { scope: "self", employeeIds: [] } as WorkVisibility,
    }),
    [nextId]
  );

  const [form, setForm] = React.useState(() => (employee ? { ...employee } : blank));
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    setForm(employee ? { ...employee } : blank);
    setErrors({});
  }, [employee, blank, open]);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const managers = employees.filter((e) => e.id !== employee?.id);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = "Name is required";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = "Valid email required";
    if (!form.phone.trim()) e.phone = "Phone is required";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleRole = (role: Role) => {
    setForm((f) => ({
      ...f,
      role,
      permissions: role === "SUPER_ADMIN" ? { ...SUPER_ADMIN_PERMISSIONS } : f.permissions,
    }));
  };

  const save = () => {
    if (!validate()) {
      toast.error("Please fix the highlighted fields");
      return;
    }
    const payload = {
      ...form,
      permissions: form.role === "SUPER_ADMIN" ? SUPER_ADMIN_PERMISSIONS : form.permissions,
      workVisibility:
        form.role === "SUPER_ADMIN"
          ? ({ scope: "all", employeeIds: [] } as WorkVisibility)
          : form.workVisibility,
    };
    if (isEdit && employee) {
      updateEmployee(employee.id, payload);
      toast.success("Employee updated", { description: form.name });
    } else {
      addEmployee(payload as Omit<Employee, "id">);
      toast.success("Employee created", { description: `${form.name} · ${form.employeeId}` });
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Employee" : "Create Employee"}</DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="details">
          <TabsList className="w-full">
            <TabsTrigger value="details" className="flex-1">Details</TabsTrigger>
            <TabsTrigger value="permissions" className="flex-1">Permissions</TabsTrigger>
            <TabsTrigger value="access" className="flex-1">Work Access</TabsTrigger>
          </TabsList>

          <TabsContent value="details" className="max-h-[56vh] space-y-4 overflow-y-auto pt-4 pr-1">
            <div className="flex items-center gap-4">
              <div className="relative">
                <Avatar className="size-16">
                  <AvatarFallback style={{ background: avatarColor(form.name || "New"), color: "#0b0b12" }} className="text-lg font-semibold">
                    {initials(form.name || "N A")}
                  </AvatarFallback>
                </Avatar>
                <button className="absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground" type="button">
                  <Camera className="size-3" />
                </button>
              </div>
              <div className="grid flex-1 grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Employee ID</Label>
                  <Input value={form.employeeId} onChange={(e) => set("employeeId", e.target.value)} className="font-mono" />
                </div>
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <Select value={form.status} onValueChange={(v) => set("status", v as EmployeeStatus)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="on_leave">On Leave</SelectItem>
                      <SelectItem value="invited">Invited</SelectItem>
                      <SelectItem value="inactive">Deactivated</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Full Name</Label>
                <Input value={form.name} onChange={(e) => set("name", e.target.value)} aria-invalid={!!errors.name} placeholder="Jordan Ellis" />
                {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} aria-invalid={!!errors.email} placeholder="name@ascending.io" />
                {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input value={form.phone} onChange={(e) => set("phone", e.target.value)} aria-invalid={!!errors.phone} />
                {errors.phone && <p className="text-xs text-destructive">{errors.phone}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Location</Label>
                <Select value={form.location} onValueChange={(v) => set("location", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {LOCATIONS.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Department</Label>
                <Select value={form.department} onValueChange={(v) => set("department", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Designation</Label>
                <Select value={form.designation} onValueChange={(v) => set("designation", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {DESIGNATIONS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Role</Label>
                <Select value={form.role} onValueChange={(v) => handleRole(v as Role)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="EMPLOYEE">Employee</SelectItem>
                    <SelectItem value="SUPER_ADMIN">Super Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Joining Date</Label>
                <Input type="date" value={form.joiningDate} onChange={(e) => set("joiningDate", e.target.value)} />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label>Reporting Manager</Label>
                <Select value={form.reportingManagerId ?? "none"} onValueChange={(v) => set("reportingManagerId", v === "none" ? null : v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No manager</SelectItem>
                    {managers.map((m) => (
                      <SelectItem key={m.id} value={m.id}>{m.name} · {m.designation}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="permissions" className="max-h-[56vh] overflow-y-auto pt-4 pr-1">
            <PermissionsEditor
              value={form.permissions}
              locked={form.role === "SUPER_ADMIN"}
              onChange={(p: Permissions) => set("permissions", p)}
            />
          </TabsContent>

          <TabsContent value="access" className="max-h-[56vh] overflow-y-auto pt-4 pr-1">
            <VisibilityEditor
              value={form.workVisibility}
              onChange={(v: WorkVisibility) => set("workVisibility", v)}
              employees={employees}
              selfId={employee?.id}
              role={form.role}
            />
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save}>{isEdit ? "Save changes" : "Create employee"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
