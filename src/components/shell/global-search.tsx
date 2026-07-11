"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  ListChecks,
  MessageSquare,
  Search,
  Users,
  FolderKanban,
} from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { useApp } from "@/contexts/app-context";
import { formatDate } from "@/lib/utils";

export function GlobalSearch() {
  const [open, setOpen] = React.useState(false);
  const router = useRouter();
  const { employees, projects, workUpdates, events, getEmployee } = useApp();

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const comments = workUpdates
    .flatMap((w) => w.comments.map((c) => ({ ...c, work: w })))
    .slice(0, 6);

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        className="h-9 w-full max-w-xs justify-start gap-2 px-3 text-muted-foreground sm:w-64"
      >
        <Search className="size-4" />
        <span className="flex-1 text-left text-sm">Search everything…</span>
        <kbd className="pointer-events-none hidden select-none items-center gap-0.5 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium sm:inline-flex">
          ⌘K
        </kbd>
      </Button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Search employees, projects, work updates, events…" />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>

          <CommandGroup heading="Employees">
            {employees.slice(0, 6).map((e) => (
              <CommandItem
                key={e.id}
                value={`emp ${e.name} ${e.email} ${e.department} ${e.designation}`}
                onSelect={() => go(`/employees/${e.id}`)}
              >
                <Users />
                <span className="flex-1">{e.name}</span>
                <span className="text-xs text-muted-foreground">{e.designation}</span>
              </CommandItem>
            ))}
          </CommandGroup>

          <CommandGroup heading="Projects">
            {projects.map((p) => (
              <CommandItem
                key={p.id}
                value={`project ${p.name} ${p.code}`}
                onSelect={() => go("/work-updates")}
              >
                <FolderKanban />
                <span className="flex-1">{p.name}</span>
                <CommandShortcut>{p.code}</CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>

          <CommandGroup heading="Work Updates">
            {workUpdates.slice(0, 6).map((w) => (
              <CommandItem
                key={w.id}
                value={`work ${w.task} ${w.project} ${getEmployee(w.employeeId)?.name}`}
                onSelect={() => go(`/work-updates?id=${w.id}`)}
              >
                <ListChecks />
                <span className="flex-1 truncate">{w.task}</span>
                <span className="text-xs text-muted-foreground">
                  {getEmployee(w.employeeId)?.name.split(" ")[0]}
                </span>
              </CommandItem>
            ))}
          </CommandGroup>

          <CommandGroup heading="Events">
            {events.slice(0, 5).map((e) => (
              <CommandItem
                key={e.id}
                value={`event ${e.title} ${e.category}`}
                onSelect={() => go("/calendar")}
              >
                <CalendarDays />
                <span className="flex-1 truncate">{e.title}</span>
                <span className="text-xs text-muted-foreground">{formatDate(e.start)}</span>
              </CommandItem>
            ))}
          </CommandGroup>

          {comments.length > 0 && (
            <CommandGroup heading="Comments">
              {comments.map((c) => (
                <CommandItem
                  key={c.id}
                  value={`comment ${c.body}`}
                  onSelect={() => go(`/work-updates?id=${c.work.id}`)}
                >
                  <MessageSquare />
                  <span className="flex-1 truncate">{c.body}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
}
