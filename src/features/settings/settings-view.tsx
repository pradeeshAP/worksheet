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
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { PageHeader } from "@/components/shared/page-header";
import { UserAvatar } from "@/components/shared/user-avatar";
import { PasswordInput } from "@/components/shared/password-input";
import { RoleBadge } from "@/components/shared/badges";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useAuth } from "@/contexts/auth-context";
import { useApp } from "@/contexts/app-context";
import { PERMISSION_META } from "@/constants";
import { authApi, companyApi, type Session } from "@/services/api";
import { ApiError } from "@/services/api-client";
import { cn } from "@/lib/utils";
import type { CompanySettings } from "@/types";

const SECTIONS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "security", label: "Security", icon: ShieldCheck },
  { id: "permissions", label: "Permissions", icon: Settings2 },
  { id: "company", label: "Company Info", icon: Building2 },
] as const;

/* --------------------------------- Profile -------------------------------- */
function ProfileSection() {
  const { user, updateUser } = useAuth();
  const { updateEmployee } = useApp();
  const [form, setForm] = React.useState({
    name: user?.name ?? "",
    phone: user?.phone ?? "",
    location: user?.location ?? "",
    email: user?.email ?? "",
  });
  if (!user) return null;

  const save = async () => {
    try {
      await updateEmployee(user.id, { name: form.name, phone: form.phone, location: form.location });
      updateUser({ name: form.name, phone: form.phone, location: form.location });
      toast.success("Profile updated");
    } catch (err) {
      toast.error("Could not update profile", { description: err instanceof ApiError ? err.message : undefined });
    }
  };

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Personal Information</CardTitle></CardHeader>
      <CardContent className="space-y-5">
        <div className="flex items-center gap-4">
          <UserAvatar employee={{ name: form.name }} className="size-16" />
          <div>
            <Button variant="outline" size="sm">Change photo</Button>
            <p className="mt-1.5 text-xs text-muted-foreground">JPG, PNG or GIF · Max 2MB</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Full name</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Email</Label>
            <Input value={form.email} disabled />
          </div>
          <div className="space-y-1.5">
            <Label>Phone</Label>
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Location</Label>
            <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Designation</Label>
            <Input value={user.designation} disabled />
          </div>
          <div className="space-y-1.5">
            <Label>Department</Label>
            <Input value={user.department} disabled />
          </div>
        </div>
        <div className="flex justify-end">
          <Button onClick={save}>Save changes</Button>
        </div>
      </CardContent>
    </Card>
  );
}

/* ------------------------------- Appearance ------------------------------- */
function AppearanceSection() {
  const { theme, setTheme } = useTheme();
  const options = [
    { id: "light", label: "Light", icon: Sun },
    { id: "dark", label: "Dark", icon: Moon },
    { id: "system", label: "System", icon: Monitor },
  ];
  return (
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
  { key: "website", label: "Website", placeholder: "https://…" },
  { key: "supportEmail", label: "Support email" },
  { key: "supportPhone", label: "Support phone" },
  { key: "addressLine", label: "Address" },
  { key: "city", label: "City" },
  { key: "state", label: "State" },
  { key: "country", label: "Country" },
  { key: "postalCode", label: "Postal code" },
  { key: "timezone", label: "Timezone" },
  { key: "taxId", label: "Tax ID" },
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
