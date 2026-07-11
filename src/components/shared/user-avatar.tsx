"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn, initials, avatarColor } from "@/lib/utils";
import type { Employee } from "@/types";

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
      {employee.avatar && <AvatarImage src={employee.avatar} alt={employee.name} />}
      <AvatarFallback
        style={{ background: avatarColor(employee.name), color: "#0b0b12" }}
        className="font-semibold"
      >
        {initials(employee.name)}
      </AvatarFallback>
    </Avatar>
  );
}
