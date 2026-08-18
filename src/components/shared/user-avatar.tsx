"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn, initials, avatarColor } from "@/lib/utils";
import { API_BASE_URL } from "@/services/api-client";
import type { Employee } from "@/types";

/** Server-stored avatars are relative paths (e.g. /employees/avatars/…); external ones are absolute. */
export function resolveAvatarUrl(avatar?: string | null): string | undefined {
  if (!avatar) return undefined;
  return avatar.startsWith("/") ? `${API_BASE_URL}${avatar}` : avatar;
}

export function UserAvatar({
  employee,
  className,
  ring,
}: {
  employee: Pick<Employee, "name" | "avatar">;
  className?: string;
  ring?: boolean;
}) {
  return (
    <Avatar className={cn(ring && "ring-2 ring-background", className)}>
      {employee.avatar && <AvatarImage src={resolveAvatarUrl(employee.avatar)} alt={employee.name} />}
      <AvatarFallback
        style={{ background: avatarColor(employee.name), color: "#0b0b12" }}
        className="font-semibold"
      >
        {initials(employee.name)}
      </AvatarFallback>
    </Avatar>
  );
}
