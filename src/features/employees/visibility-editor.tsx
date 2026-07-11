"use client";

import * as React from "react";
import { Building2, Check, Search, ShieldCheck, User, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { cn } from "@/lib/utils";
import type { Employee, Role, WorkVisibility, WorkVisibilityScope } from "@/types";

const SCOPES: { id: WorkVisibilityScope; label: string; desc: string; icon: React.ElementType }[] = [
  { id: "self", label: "Only themselves", desc: "Can view just their own daily updates.", icon: User },
  { id: "team", label: "Their reporting team", desc: "Everyone who reports to them (directly or indirectly).", icon: Users },
  { id: "custom", label: "Selected employees", desc: "A specific list of teammates you choose.", icon: ShieldCheck },
  { id: "all", label: "Everyone", desc: "Every employee across the whole workspace.", icon: Building2 },
];

/** Members of the reporting sub-tree rooted at `rootId`. */
function reportingTree(rootId: string, employees: Employee[]): Employee[] {
  const out: Employee[] = [];
  const walk = (mgrId: string) => {
    employees
      .filter((e) => e.reportingManagerId === mgrId)
      .forEach((e) => {
        if (!out.some((o) => o.id === e.id)) {
          out.push(e);
          walk(e.id);
        }
      });
  };
  walk(rootId);
  return out;
}

export function VisibilityEditor({
  value,
  onChange,
  employees,
  selfId,
  role,
}: {
  value: WorkVisibility;
  onChange: (next: WorkVisibility) => void;
  employees: Employee[];
  selfId?: string;
  role: Role;
}) {
  const [query, setQuery] = React.useState("");

  if (role === "SUPER_ADMIN") {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-primary/8 px-3 py-3 text-sm text-primary">
        <ShieldCheck className="size-4 shrink-0" />
        Super Admins can view every employee&apos;s work updates across the workspace.
      </div>
    );
  }

  const pickable = employees.filter((e) => e.id !== selfId);
  const team = selfId ? reportingTree(selfId, employees) : [];
  const filtered = pickable.filter((e) =>
    `${e.name} ${e.department} ${e.designation}`.toLowerCase().includes(query.toLowerCase())
  );

  const toggle = (id: string) => {
    const set = new Set(value.employeeIds);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    onChange({ ...value, employeeIds: [...set] });
  };

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-sm font-medium">Whose work updates can this person see?</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {SCOPES.map((s) => {
            const active = value.scope === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onChange({ ...value, scope: s.id })}
                className={cn(
                  "relative flex items-start gap-3 rounded-xl border-2 p-3 text-left transition-all",
                  active ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
                )}
              >
                {active && (
                  <span className="absolute right-2 top-2 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Check className="size-3" />
                  </span>
                )}
                <div className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", active ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground")}>
                  <s.icon className="size-4" />
                </div>
                <div>
                  <p className="text-sm font-medium">{s.label}</p>
                  <p className="text-xs text-muted-foreground">{s.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {value.scope === "team" && (
        <div className="rounded-lg border bg-muted/20 p-3">
          <p className="mb-2 text-xs font-medium text-muted-foreground">
            Reporting team ({team.length} {team.length === 1 ? "person" : "people"})
          </p>
          {team.length === 0 ? (
            <p className="text-sm text-muted-foreground">No one currently reports to this employee.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {team.map((e) => (
                <Badge key={e.id} variant="secondary" className="gap-1.5 pl-1">
                  <UserAvatar employee={e} className="size-4" />
                  {e.name}
                </Badge>
              ))}
            </div>
          )}
        </div>
      )}

      {value.scope === "custom" && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">
              Selected: {value.employeeIds.length} {value.employeeIds.length === 1 ? "employee" : "employees"}
            </p>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search employees to grant…" className="pl-9" />
          </div>
          <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border p-1">
            {filtered.map((e) => {
              const checked = value.employeeIds.includes(e.id);
              return (
                <label
                  key={e.id}
                  className={cn(
                    "flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 transition-colors",
                    checked ? "bg-primary/8" : "hover:bg-accent/60"
                  )}
                >
                  <Checkbox checked={checked} onCheckedChange={() => toggle(e.id)} />
                  <UserAvatar employee={e} className="size-7" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{e.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{e.designation} · {e.department}</p>
                  </div>
                </label>
              );
            })}
            {filtered.length === 0 && (
              <p className="py-4 text-center text-sm text-muted-foreground">No employees match.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
