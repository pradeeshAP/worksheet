"use client";

import { ShieldCheck } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { PERMISSION_META } from "@/constants";
import type { Permissions } from "@/types";

export function PermissionsEditor({
  value,
  onChange,
  disabled,
  locked,
}: {
  value: Permissions;
  onChange: (next: Permissions) => void;
  disabled?: boolean;
  /** When true (Super Admin), all permissions are on and immutable. */
  locked?: boolean;
}) {
  return (
    <div className="space-y-1">
      {locked && (
        <div className="mb-2 flex items-center gap-2 rounded-lg bg-primary/8 px-3 py-2 text-xs text-primary">
          <ShieldCheck className="size-4" />
          Super Admins always have full access to every capability.
        </div>
      )}
      <div className="divide-y rounded-lg border">
        {PERMISSION_META.map((p) => (
          <div key={p.key} className="flex items-center justify-between gap-4 px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-sm font-medium">{p.label}</p>
              <p className="text-xs text-muted-foreground">{p.description}</p>
            </div>
            <Switch
              checked={locked ? true : value[p.key]}
              disabled={disabled || locked}
              onCheckedChange={(v) => onChange({ ...value, [p.key]: v })}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
