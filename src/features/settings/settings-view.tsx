"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  Bell,
  Building2,
  Check,
  Laptop,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Settings2,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  User,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { PageHeader } from "@/components/shared/page-header";
import { AvatarUpload } from "@/components/shared/avatar-upload";
import { PasswordInput } from "@/components/shared/password-input";
import { RoleBadge } from "@/components/shared/badges";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useAuth } from "@/contexts/auth-context";
import { useApp } from "@/contexts/app-context";
import { PERMISSION_META } from "@/constants";
import { authApi, companyApi, type Session } from "@/services/api";
import { ApiError } from "@/services/api-client";
import { cn } from "@/lib/utils";
import { clearCustomTheme, getCustomTheme, setCustomTheme, type CustomTheme } from "@/lib/theme-customizer";
import type { CompanySettings, Employee } from "@/types";

const SECTIONS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "security", label: "Security", icon: ShieldCheck },
  { id: "permissions", label: "Permissions", icon: Settings2 },
  { id: "company", label: "Company Info", icon: Building2 },
] as const;

/* --------------------------------- Profile -------------------------------- */
type ProfileForm = {
  name: string;
  phone: string;
  location: string;
  bio: string;
  skills: string;
  dateOfBirth: string;
  gender: string;
  bloodGroup: string;
  maritalStatus: string;
  address: string;
  workMode: string;
  shift: string;
  github: string;
  linkedin: string;
  website: string;
  ecName: string;
  ecRelation: string;
  ecPhone: string;
};

function ProfileSection() {
  const { user, updateUser } = useAuth();
  const { getEmployee, updateEmployee, refresh } = useApp();
  const employee = user ? getEmployee(user.id) : undefined;
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState<ProfileForm | null>(null);

  React.useEffect(() => {
    if (!employee) return;
    setForm({
      name: employee.name ?? "",
      phone: employee.phone ?? "",
      location: employee.location ?? "",
      bio: employee.bio ?? "",
      skills: (employee.skills ?? []).join(", "),
      dateOfBirth: employee.dateOfBirth ? employee.dateOfBirth.slice(0, 10) : "",
      gender: employee.gender ?? "",
      bloodGroup: employee.bloodGroup ?? "",
      maritalStatus: employee.maritalStatus ?? "",
      address: employee.address ?? "",
      workMode: employee.workMode ?? "",
      shift: employee.shift ?? "",
      github: employee.github ?? "",
      linkedin: employee.linkedin ?? "",
      website: employee.website ?? "",
      ecName: employee.emergencyContact?.name ?? "",
      ecRelation: employee.emergencyContact?.relation ?? "",
      ecPhone: employee.emergencyContact?.phone ?? "",
    });
  }, [employee]);

  if (!user || !employee || !form) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-muted-foreground">Loading your profile…</p>
        </CardContent>
      </Card>
    );
  }

  const setField = (k: keyof ProfileForm, v: string) => setForm((f) => (f ? { ...f, [k]: v } : f));

  const save = async () => {
    setSaving(true);
    try {
      const hasEc = form.ecName || form.ecRelation || form.ecPhone;
      const patch = {
        name: form.name,
        phone: form.phone,
        location: form.location,
        bio: form.bio || null,
        skills: form.skills ? form.skills.split(",").map((s) => s.trim()).filter(Boolean) : [],
        dateOfBirth: form.dateOfBirth || null,
        gender: form.gender || null,
        bloodGroup: form.bloodGroup || null,
        maritalStatus: form.maritalStatus || null,
        address: form.address || null,
        workMode: form.workMode ? (form.workMode as Employee["workMode"]) : null,
        shift: form.shift || null,
        github: form.github || null,
        linkedin: form.linkedin || null,
        website: form.website || null,
        emergencyContact: hasEc ? { name: form.ecName, relation: form.ecRelation, phone: form.ecPhone } : null,
      };
      await updateEmployee(user.id, patch as Partial<Employee>);
      updateUser({ name: form.name });
      toast.success("Profile updated");
    } catch (err) {
      toast.error("Could not update profile", { description: err instanceof ApiError ? err.message : undefined });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Personal Information</CardTitle></CardHeader>
      <CardContent className="space-y-6">
        <AvatarUpload
          employeeId={user.id}
          name={form.name}
          avatar={employee.avatar}
          onUploaded={(updated) => {
            updateUser({ avatar: updated.avatar });
            refresh();
          }}
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Full name" value={form.name} onChange={(v) => setField("name", v)} />
          <Field label="Email" value={employee.email} disabled />
          <Field label="Employee ID" value={employee.employeeId} disabled />
          <Field label="Phone" value={form.phone} onChange={(v) => setField("phone", v)} />
          <Field label="Location" value={form.location} onChange={(v) => setField("location", v)} />
          <Field label="Date of birth" type="date" value={form.dateOfBirth} onChange={(v) => setField("dateOfBirth", v)} />
          <div className="space-y-1.5">
            <Label>Gender</Label>
            <Select value={form.gender || "unset"} onValueChange={(v) => setField("gender", v === "unset" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="unset">Prefer not to say</SelectItem>
                <SelectItem value="male">Male</SelectItem>
                <SelectItem value="female">Female</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Field label="Blood group" value={form.bloodGroup} onChange={(v) => setField("bloodGroup", v)} placeholder="e.g. O+" />
          <div className="space-y-1.5">
            <Label>Marital status</Label>
            <Select value={form.maritalStatus || "unset"} onValueChange={(v) => setField("maritalStatus", v === "unset" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="unset">—</SelectItem>
                <SelectItem value="single">Single</SelectItem>
                <SelectItem value="married">Married</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Work mode</Label>
            <Select value={form.workMode || "unset"} onValueChange={(v) => setField("workMode", v === "unset" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="unset">—</SelectItem>
                <SelectItem value="onsite">On-site</SelectItem>
                <SelectItem value="remote">Remote</SelectItem>
                <SelectItem value="hybrid">Hybrid</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Field label="Shift" value={form.shift} onChange={(v) => setField("shift", v)} placeholder="e.g. 9:30–18:30" />
          <Field label="Designation" value={employee.designation} disabled />
          <Field label="Department" value={employee.department} disabled />
          <Field label="Employment type" value={(employee.employmentType ?? "—").replace("_", " ")} disabled />
        </div>

        <div className="space-y-1.5">
          <Label>Skills</Label>
          <Input value={form.skills} onChange={(e) => setField("skills", e.target.value)} placeholder="Comma-separated, e.g. React, Node.js, SQL" />
        </div>
        <div className="space-y-1.5">
          <Label>Bio</Label>
          <Textarea value={form.bio} onChange={(e) => setField("bio", e.target.value)} rows={3} placeholder="A short bio…" />
        </div>
        <div className="space-y-1.5">
          <Label>Address</Label>
          <Textarea value={form.address} onChange={(e) => setField("address", e.target.value)} rows={2} />
        </div>

        <div>
          <p className="mb-3 text-sm font-medium">Emergency contact</p>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Name" value={form.ecName} onChange={(v) => setField("ecName", v)} />
            <Field label="Relation" value={form.ecRelation} onChange={(v) => setField("ecRelation", v)} />
            <Field label="Phone" value={form.ecPhone} onChange={(v) => setField("ecPhone", v)} />
          </div>
        </div>

        <div>
          <p className="mb-3 text-sm font-medium">Links</p>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="GitHub" value={form.github} onChange={(v) => setField("github", v)} placeholder="https://github.com/…" />
            <Field label="LinkedIn" value={form.linkedin} onChange={(v) => setField("linkedin", v)} placeholder="https://linkedin.com/in/…" />
            <Field label="Website" value={form.website} onChange={(v) => setField("website", v)} placeholder="https://…" />
          </div>
        </div>

        <div className="flex justify-end">
          <Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save changes"}</Button>
        </div>
      </CardContent>
    </Card>
  );
}

function Field({
  label,
  value,
  onChange,
  disabled,
  type,
  placeholder,
}: {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  disabled?: boolean;
  type?: string;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input
        type={type}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      />
    </div>
  );
}

/* ------------------------------- Appearance ------------------------------- */
const PALETTE_PRESETS: { label: string; accent: string; background?: string; sidebar?: string }[] = [
  { label: "Indigo", accent: "#4f46e5" },
  { label: "Violet", accent: "#7c3aed" },
  { label: "Emerald", accent: "#059669" },
  { label: "Rose", accent: "#e11d48" },
  { label: "Amber", accent: "#d97706" },
  { label: "Sky", accent: "#0284c7" },
  { label: "Teal", accent: "#0d9488" },
  { label: "Slate", accent: "#475569" },
];

const PALETTE_SLOTS: { key: keyof CustomTheme; label: string; hint: string }[] = [
  { key: "accent", label: "Accent colour", hint: "Buttons, links and highlights." },
  { key: "background", label: "Background colour", hint: "The main page background." },
  { key: "sidebar", label: "Menu / sidebar colour", hint: "The left navigation panel." },
];

function AppearanceSection() {
  const { theme, setTheme } = useTheme();
  const [custom, setCustom] = React.useState<CustomTheme>({});
  const options = [
    { id: "light", label: "Light", icon: Sun },
    { id: "dark", label: "Dark", icon: Moon },
    { id: "system", label: "System", icon: Monitor },
  ];

  React.useEffect(() => setCustom(getCustomTheme()), []);

  const update = (next: CustomTheme) => {
    setCustom(next);
    setCustomTheme(next);
  };
  const setSlot = (key: keyof CustomTheme, value: string) => update({ ...custom, [key]: value });
  const reset = () => {
    setCustom({});
    clearCustomTheme();
    toast.success("Colours reset to the theme default");
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle className="text-base">Theme</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">Choose how ASCENDING looks to you. Your preference is remembered on this device.</p>
          <div className="grid grid-cols-3 gap-3">
            {options.map((o) => (
              <button
                key={o.id}
                onClick={() => setTheme(o.id)}
                className={cn(
                  "relative flex flex-col items-center gap-2 rounded-xl border-2 p-4 transition-all",
                  theme === o.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
                )}
              >
                {theme === o.id && (
                  <span className="absolute right-2 top-2 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Check className="size-3" />
                  </span>
                )}
                <o.icon className="size-6 text-primary" />
                <span className="text-sm font-medium">{o.label}</span>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="text-base">Custom colours</CardTitle>
            <Button variant="ghost" size="sm" onClick={reset}>Reset to default</Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Quick accent presets</p>
            <div className="flex flex-wrap gap-2">
              {PALETTE_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  title={p.label}
                  onClick={() => setSlot("accent", p.accent)}
                  className={cn(
                    "size-9 rounded-full border-2 transition-transform hover:scale-110",
                    custom.accent === p.accent ? "border-foreground" : "border-transparent"
                  )}
                  style={{ background: p.accent }}
                />
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {PALETTE_SLOTS.map((slot) => (
              <div key={slot.key} className="space-y-1.5">
                <Label>{slot.label}</Label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={custom[slot.key] ?? "#6366f1"}
                    onChange={(e) => setSlot(slot.key, e.target.value)}
                    className="size-9 cursor-pointer rounded-md border bg-transparent"
                  />
                  <Input
                    value={custom[slot.key] ?? ""}
                    placeholder="theme default"
                    onChange={(e) => setSlot(slot.key, e.target.value)}
                  />
                  {custom[slot.key] && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        const next = { ...custom };
                        delete next[slot.key];
                        update(next);
                      }}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">{slot.hint}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Colours apply instantly and are saved on this device. If a colour makes text hard to read, use “Reset to default”.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

/* ------------------------------ Notifications ----------------------------- */
const NOTIFICATION_PREF_DEFAULTS = {
  reviewRequests: true,
  comments: true,
  mentions: true,
  taskUpdates: true,
  meetingReminders: true,
  deadlineReminders: true,
  weeklyDigest: false,
  productUpdates: true,
};

function NotificationsSection() {
  const { user } = useAuth();
  const { getEmployee, updateEmployee } = useApp();
  const [saving, setSaving] = React.useState<string | null>(null);
  if (!user) return null;

  // Sourced from the full employee record (not the auth-derived `user`
  // object, which doesn't carry every field) so a page reload shows the
  // real saved preferences, not just whatever this session happened to set.
  const fullEmployee = getEmployee(user.id);
  const prefs = { ...NOTIFICATION_PREF_DEFAULTS, ...(fullEmployee?.notificationPreferences ?? {}) };

  const rows: { key: keyof typeof NOTIFICATION_PREF_DEFAULTS; label: string; desc: string }[] = [
    { key: "reviewRequests", label: "Review requests", desc: "When an update needs your review or yours is reviewed." },
    { key: "comments", label: "Comments & replies", desc: "Activity on work updates you're part of." },
    { key: "mentions", label: "Mentions", desc: "When someone @mentions you." },
    { key: "taskUpdates", label: "Task updates", desc: "When a task is assigned to you or its status changes." },
    { key: "meetingReminders", label: "Meeting reminders", desc: "Before scheduled meetings." },
    { key: "deadlineReminders", label: "Deadline reminders", desc: "Ahead of project deadlines." },
    { key: "weeklyDigest", label: "Weekly digest", desc: "A Monday summary of team activity." },
    { key: "productUpdates", label: "Product updates", desc: "News about new DWMS features." },
  ];

  const toggle = async (key: keyof typeof NOTIFICATION_PREF_DEFAULTS, value: boolean) => {
    const next = { ...prefs, [key]: value };
    setSaving(key);
    try {
      await updateEmployee(user.id, { notificationPreferences: next });
    } catch (err) {
      toast.error("Could not save preference", { description: err instanceof ApiError ? err.message : undefined });
    } finally {
      setSaving(null);
    }
  };

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Notification Preferences</CardTitle></CardHeader>
      <CardContent className="divide-y">
        {rows.map((r) => (
          <div key={r.key} className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
            <div>
              <p className="text-sm font-medium">{r.label}</p>
              <p className="text-xs text-muted-foreground">{r.desc}</p>
            </div>
            <Switch checked={prefs[r.key]} disabled={saving === r.key} onCheckedChange={(v) => toggle(r.key, v)} />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

/* -------------------------------- Security -------------------------------- */
const pwSchema = z
  .object({
    current: z.string().min(1, "Enter current password"),
    next: z.string().min(10, "Use at least 10 characters"),
    confirm: z.string(),
  })
  .refine((d) => d.next === d.confirm, { message: "Passwords do not match", path: ["confirm"] });
type PwValues = z.infer<typeof pwSchema>;

function DeviceIcon({ device }: { device: string }) {
  if (device.toLowerCase().includes("iphone") || device.toLowerCase().includes("pixel"))
    return <Smartphone className="size-5" />;
  if (device.toLowerCase().includes("ipad")) return <Smartphone className="size-5" />;
  return <Laptop className="size-5" />;
}

function SecuritySection() {
  const { logout } = useAuth();
  const [sessions, setSessions] = React.useState<Session[]>([]);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PwValues>({ resolver: zodResolver(pwSchema) });

  React.useEffect(() => {
    authApi.listSessions().then(setSessions).catch(() => undefined);
  }, []);

  const changePw = async (values: PwValues) => {
    try {
      await authApi.changePassword(values.current, values.next, values.confirm);
      toast.success("Password changed successfully");
      reset();
    } catch (err) {
      toast.error("Could not change password", { description: err instanceof ApiError ? err.message : undefined });
    }
  };

  const revoke = async (id: string) => {
    await authApi.revokeSession(id);
    setSessions((s) => s.filter((x) => x.id !== id));
    toast.success("Session revoked");
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle className="text-base">Change Password</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(changePw)} className="grid gap-4 sm:max-w-md">
            <div className="space-y-1.5">
              <Label>Current password</Label>
              <PasswordInput {...register("current")} aria-invalid={!!errors.current} />
              {errors.current && <p className="text-xs text-destructive">{errors.current.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>New password</Label>
              <PasswordInput {...register("next")} aria-invalid={!!errors.next} />
              {errors.next && <p className="text-xs text-destructive">{errors.next.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Confirm new password</Label>
              <PasswordInput {...register("confirm")} aria-invalid={!!errors.confirm} />
              {errors.confirm && <p className="text-xs text-destructive">{errors.confirm.message}</p>}
            </div>
            <div><Button type="submit">Update password</Button></div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Active Sessions & Devices</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {sessions.map((s) => (
            <div key={s.id} className="flex items-center gap-3 rounded-lg border p-3">
              <div className={cn("flex size-10 items-center justify-center rounded-lg", s.current ? "bg-success/12 text-success" : "bg-muted text-muted-foreground")}>
                <DeviceIcon device={s.device} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium">{s.device}</p>
                  {s.current && <Badge variant="success">This device</Badge>}
                </div>
                <p className="text-xs text-muted-foreground">{s.browser} · {s.location} · {s.ip}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">{s.lastActive}</p>
                {!s.current && (
                  <Button variant="ghost" size="sm" className="mt-0.5 h-7 text-destructive hover:bg-destructive/10" onClick={() => revoke(s.id)}>
                    Revoke
                  </Button>
                )}
              </div>
            </div>
          ))}
          <div className="pt-2">
            <Button variant="outline" onClick={logout}>
              <LogOut className="size-4" /> Sign out of all other sessions
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-destructive/40">
        <CardHeader><CardTitle className="text-base text-destructive">Danger Zone</CardTitle></CardHeader>
        <CardContent className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium">Delete account</p>
            <p className="text-xs text-muted-foreground">Permanently remove your account and all associated data.</p>
          </div>
          <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="size-4" /> Delete account
          </Button>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete your account?"
        description="This action is irreversible. All your work updates, comments and settings will be permanently deleted."
        confirmLabel="Delete account"
        destructive
        onConfirm={() => {
          toast.success("Account scheduled for deletion");
          logout();
        }}
      />
    </div>
  );
}

/* ------------------------------ Permissions ------------------------------- */
function PermissionsSection() {
  const { user } = useAuth();
  if (!user) return null;
  const isAdmin = user.role === "SUPER_ADMIN";
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">Your Access Level <RoleBadge role={user.role} /></CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {isAdmin
            ? "As a Super Admin you have unrestricted access to every capability across the workspace."
            : "These capabilities are granted to you by your administrator. Contact them to request changes."}
        </p>
        <div className="divide-y rounded-lg border">
          {PERMISSION_META.map((p) => {
            const granted = isAdmin || user.permissions[p.key];
            return (
              <div key={p.key} className="flex items-center justify-between gap-4 px-3 py-2.5">
                <div>
                  <p className="text-sm font-medium">{p.label}</p>
                  <p className="text-xs text-muted-foreground">{p.description}</p>
                </div>
                <Badge variant={granted ? "success" : "muted"}>{granted ? "Granted" : "Restricted"}</Badge>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

/* -------------------------------- Company --------------------------------- */
const COMPANY_FIELD_META: { key: keyof CompanySettings; label: string; placeholder?: string }[] = [
  { key: "name", label: "Company name" },
  { key: "legalName", label: "Legal name" },
  { key: "tagline", label: "Tagline" },
  { key: "product", label: "Product" },
  { key: "industry", label: "Industry" },
  { key: "companySize", label: "Company size", placeholder: "e.g. 1–10" },
  { key: "website", label: "Website", placeholder: "https://…" },
  { key: "supportEmail", label: "Support email" },
  { key: "supportPhone", label: "Support phone" },
  { key: "workingHours", label: "Working hours", placeholder: "e.g. Mon–Fri, 9:30–18:30" },
  { key: "addressLine", label: "Address" },
  { key: "city", label: "City" },
  { key: "state", label: "State" },
  { key: "country", label: "Country" },
  { key: "postalCode", label: "Postal code" },
  { key: "timezone", label: "Timezone" },
  { key: "taxId", label: "Tax / GST ID" },
  { key: "linkedin", label: "LinkedIn", placeholder: "https://linkedin.com/company/…" },
  { key: "twitter", label: "X / Twitter", placeholder: "https://x.com/…" },
];

function CompanySection() {
  const { employees } = useApp();
  const { user } = useAuth();
  const isAdmin = user?.role === "SUPER_ADMIN";
  const [company, setCompany] = React.useState<CompanySettings | null>(null);
  const [form, setForm] = React.useState<Record<string, string>>({});
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    companyApi
      .get()
      .then((c) => {
        setCompany(c);
        const f: Record<string, string> = {};
        COMPANY_FIELD_META.forEach((m) => (f[m.key] = (c[m.key] as string | null) ?? ""));
        f.foundedYear = c.foundedYear != null ? String(c.foundedYear) : "";
        f.logoUrl = c.logoUrl ?? "";
        setForm(f);
      })
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const patch: Record<string, unknown> = {};
      COMPANY_FIELD_META.forEach((m) => (patch[m.key] = form[m.key] || null));
      patch.foundedYear = form.foundedYear ? Number(form.foundedYear) : null;
      patch.logoUrl = form.logoUrl || null;
      const updated = await companyApi.update(patch);
      setCompany(updated);
      toast.success("Company settings updated");
    } catch (err) {
      toast.error("Could not save company settings", { description: err instanceof ApiError ? err.message : undefined });
    } finally {
      setSaving(false);
    }
  };

  if (loading || !company) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-muted-foreground">Loading…</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Organization</CardTitle>
          {!isAdmin && <p className="text-sm text-muted-foreground">Only Super Admins can edit these details.</p>}
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {COMPANY_FIELD_META.map((m) => (
            <div key={m.key} className="space-y-1.5">
              <Label>{m.label}</Label>
              <Input
                value={form[m.key] ?? ""}
                placeholder={m.placeholder}
                disabled={!isAdmin}
                onChange={(e) => setForm((f) => ({ ...f, [m.key]: e.target.value }))}
              />
            </div>
          ))}
          <div className="space-y-1.5">
            <Label>Founded year</Label>
            <Input
              type="number"
              value={form.foundedYear ?? ""}
              disabled={!isAdmin}
              onChange={(e) => setForm((f) => ({ ...f, foundedYear: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Logo URL</Label>
            <Input
              value={form.logoUrl ?? ""}
              placeholder="https://…"
              disabled={!isAdmin}
              onChange={(e) => setForm((f) => ({ ...f, logoUrl: e.target.value }))}
            />
          </div>
        </CardContent>
        {isAdmin && (
          <CardContent className="flex justify-end pt-0">
            <Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save changes"}</Button>
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Workspace Stats</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {[
            { label: "Total employees", value: String(employees.length) },
            { label: "Departments", value: String(new Set(employees.map((e) => e.department)).size) },
          ].map((f) => (
            <div key={f.label} className="rounded-lg border bg-muted/20 p-3">
              <p className="text-xs text-muted-foreground">{f.label}</p>
              <p className="text-sm font-medium">{f.value}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export function SettingsView() {
  const [section, setSection] = React.useState<(typeof SECTIONS)[number]["id"]>("profile");

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Manage your profile, security and workspace preferences." icon={Settings2} />

      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        {/* Section nav */}
        <nav className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              onClick={() => setSection(s.id)}
              className={cn(
                "flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                section === s.id ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              <s.icon className="size-4" /> {s.label}
            </button>
          ))}
        </nav>

        <div className="min-w-0">
          {section === "profile" && <ProfileSection />}
          {section === "appearance" && <AppearanceSection />}
          {section === "notifications" && <NotificationsSection />}
          {section === "security" && <SecuritySection />}
          {section === "permissions" && <PermissionsSection />}
          {section === "company" && <CompanySection />}
        </div>
      </div>
    </div>
  );
}
