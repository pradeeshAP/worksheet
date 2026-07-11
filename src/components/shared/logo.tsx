import { cn } from "@/lib/utils";
import { COMPANY } from "@/constants";

export function LogoMark({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-violet-500 text-primary-foreground shadow-sm",
        className
      )}
    >
      <svg viewBox="0 0 24 24" fill="none" className="size-5" aria-hidden>
        <path
          d="M4 18L10 8l3 5 3-5 4 10"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function Logo({ collapsed }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark />
      {!collapsed && (
        <div className="leading-tight">
          <div className="text-sm font-bold tracking-tight">{COMPANY.name}</div>
          <div className="text-[10.5px] font-medium uppercase tracking-wide text-muted-foreground">
            {COMPANY.product}
          </div>
        </div>
      )}
    </div>
  );
}
