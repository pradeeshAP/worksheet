"use client";

import * as React from "react";
import { toast } from "sonner";
import { Camera, Loader2 } from "lucide-react";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { employeesApi } from "@/services/api";
import { ApiError } from "@/services/api-client";
import type { Employee } from "@/types";

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED = ["image/png", "image/jpeg", "image/webp", "image/gif"];

/**
 * Real employee-photo upload. Needs a persisted employee id, so in create flows
 * (no id yet) it renders disabled with a hint. On success it calls `onUploaded`
 * with the updated Employee so callers can refresh their own state.
 */
export function AvatarUpload({
  employeeId,
  name,
  avatar,
  size = "size-16",
  onUploaded,
}: {
  employeeId?: string | null;
  name: string;
  avatar?: string | null;
  size?: string;
  onUploaded?: (employee: Employee) => void;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);

  const pick = () => inputRef.current?.click();

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!file || !employeeId) return;
    if (!ACCEPTED.includes(file.type)) {
      toast.error("Photo must be a PNG, JPEG, WebP or GIF image.");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("Photo must be 5MB or smaller.");
      return;
    }
    setBusy(true);
    try {
      const updated = await employeesApi.uploadAvatar(employeeId, file);
      onUploaded?.(updated);
      toast.success("Photo updated");
    } catch (err) {
      toast.error("Could not upload photo", { description: err instanceof ApiError ? err.message : undefined });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-4">
      <div className="relative">
        <UserAvatar employee={{ name, avatar }} className={size} />
        <button
          type="button"
          onClick={pick}
          disabled={!employeeId || busy}
          className="absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground disabled:opacity-50"
        >
          {busy ? <Loader2 className="size-3 animate-spin" /> : <Camera className="size-3" />}
        </button>
      </div>
      <div>
        <Button type="button" variant="outline" size="sm" onClick={pick} disabled={!employeeId || busy}>
          {busy ? "Uploading…" : "Change photo"}
        </Button>
        <p className="mt-1.5 text-xs text-muted-foreground">
          {employeeId ? "JPG, PNG, WebP or GIF · Max 5MB" : "Save the employee first, then add a photo."}
        </p>
      </div>
      <input ref={inputRef} type="file" accept={ACCEPTED.join(",")} className="hidden" onChange={onFile} />
    </div>
  );
}
