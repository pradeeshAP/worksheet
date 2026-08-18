"use client";

import * as React from "react";
import { toast } from "sonner";
import { Camera, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import { Textarea } from "@/components/ui/textarea";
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
import type { EmergencyContact, Employee, EmployeeStatus, EmploymentType, Permissions, Role, WorkMode, WorkVisibility } from "@/types";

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
      bio: "" as string | null,
      skills: [] as string[],
      dateOfBirth: "" as string | null,
      gender: "" as string | null,
      bloodGroup: "" as string | null,
      maritalStatus: "" as string | null,
      address: "" as string | null,
      emergencyContact: null as EmergencyContact | null,
      workMode: null as WorkMode | null,
      employmentType: null as EmploymentType | null,
      shift: "" as string | null,
      experienceYears: null as number | null,
      github: "" as string | null,
      linkedin: "" as string | null,
      website: "" as string | null,
    }),
    [nextId]
  );

  const [form, setForm] = React.useState(() => (employee ? { ...blank, ...employee } : blank));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [skillInput, setSkillInput] = React.useState("");

  React.useEffect(() => {
    setForm(employee ? { ...blank, ...employee } : blank);
    setErrors({});
    setSkillInput("");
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
            <TabsTrigger value="profile" className="flex-1">Profile</TabsTrigger>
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

          <TabsContent value="profile" className="max-h-[56vh] space-y-5 overflow-y-auto pt-4 pr-1">
            <div className="space-y-1.5">
              <Label>Bio</Label>
              <Textarea
                value={form.bio ?? ""}
                onChange={(e) => set("bio", e.target.value)}
                placeholder="A short introduction…"
                rows={3}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Skills</Label>
              <div className="flex flex-wrap gap-1.5 rounded-lg border p-2">
                {(form.skills ?? []).map((s) => (
                  <Badge key={s} variant="muted" className="gap-1 pr-1">
                    {s}
                    <button
                      type="button"
                      onClick={() => set("skills", (form.skills ?? []).filter((x) => x !== s))}
                      className="rounded-full p-0.5 hover:bg-foreground/10"
                    >
                      <X className="size-3" />
                    </button>
                  </Badge>
                ))}
                <input
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.key === "Enter" || e.key === ",") && skillInput.trim()) {
                      e.preventDefault();
                      const next = skillInput.trim();
                      if (!(form.skills ?? []).includes(next)) set("skills", [...(form.skills ?? []), next]);
                      setSkillInput("");
                    }
                  }}
                  placeholder="Type a skill and press Enter…"
                  className="min-w-[140px] flex-1 border-0 bg-transparent p-1 text-sm outline-none placeholder:text-muted-foreground"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Date of Birth</Label>
                <Input type="date" value={form.dateOfBirth ?? ""} onChange={(e) => set("dateOfBirth", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Gender</Label>
                <Select value={form.gender ?? "unspecified"} onValueChange={(v) => set("gender", v === "unspecified" ? null : v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unspecified">Prefer not to say</SelectItem>
                    <SelectItem value="Male">Male</SelectItem>
                    <SelectItem value="Female">Female</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Blood Group</Label>
                <Select value={form.bloodGroup ?? "unspecified"} onValueChange={(v) => set("bloodGroup", v === "unspecified" ? null : v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unspecified">Not set</SelectItem>
                    {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((b) => (
                      <SelectItem key={b} value={b}>{b}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Marital Status</Label>
                <Select value={form.maritalStatus ?? "unspecified"} onValueChange={(v) => set("maritalStatus", v === "unspecified" ? null : v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unspecified">Not set</SelectItem>
                    <SelectItem value="Single">Single</SelectItem>
                    <SelectItem value="Married">Married</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Work Mode</Label>
                <Select value={form.workMode ?? "unspecified"} onValueChange={(v) => set("workMode", v === "unspecified" ? null : (v as WorkMode))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unspecified">Not set</SelectItem>
                    <SelectItem value="onsite">Onsite</SelectItem>
                    <SelectItem value="remote">Remote</SelectItem>
                    <SelectItem value="hybrid">Hybrid</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Employment Type</Label>
                <Select
                  value={form.employmentType ?? "unspecified"}
                  onValueChange={(v) => set("employmentType", v === "unspecified" ? null : (v as EmploymentType))}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unspecified">Not set</SelectItem>
                    <SelectItem value="full_time">Full-time</SelectItem>
                    <SelectItem value="part_time">Part-time</SelectItem>
                    <SelectItem value="contract">Contract</SelectItem>
                    <SelectItem value="intern">Intern</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Shift</Label>
                <Input value={form.shift ?? ""} onChange={(e) => set("shift", e.target.value)} placeholder="9 AM – 6 PM" />
              </div>
              <div className="space-y-1.5">
                <Label>Experience (years)</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.experienceYears ?? ""}
                  onChange={(e) => set("experienceYears", e.target.value === "" ? null : Number(e.target.value))}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Address</Label>
              <Textarea value={form.address ?? ""} onChange={(e) => set("address", e.target.value)} rows={2} />
            </div>

            <div className="space-y-2">
              <Label>Emergency Contact</Label>
              <div className="grid grid-cols-3 gap-3">
                <Input
                  placeholder="Name"
                  value={form.emergencyContact?.name ?? ""}
                  onChange={(e) => set("emergencyContact", { name: e.target.value, relation: form.emergencyContact?.relation ?? "", phone: form.emergencyContact?.phone ?? "" })}
                />
                <Input
                  placeholder="Relation"
                  value={form.emergencyContact?.relation ?? ""}
                  onChange={(e) => set("emergencyContact", { name: form.emergencyContact?.name ?? "", relation: e.target.value, phone: form.emergencyContact?.phone ?? "" })}
                />
                <Input
                  placeholder="Phone"
                  value={form.emergencyContact?.phone ?? ""}
                  onChange={(e) => set("emergencyContact", { name: form.emergencyContact?.name ?? "", relation: form.emergencyContact?.relation ?? "", phone: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>GitHub</Label>
                <Input value={form.github ?? ""} onChange={(e) => set("github", e.target.value)} placeholder="https://github.com/…" />
              </div>
              <div className="space-y-1.5">
                <Label>LinkedIn</Label>
                <Input value={form.linkedin ?? ""} onChange={(e) => set("linkedin", e.target.value)} placeholder="https://linkedin.com/in/…" />
              </div>
              <div className="space-y-1.5">
                <Label>Website</Label>
                <Input value={form.website ?? ""} onChange={(e) => set("website", e.target.value)} placeholder="https://…" />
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
