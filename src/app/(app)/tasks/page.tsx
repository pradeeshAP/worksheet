import * as React from "react";
import type { Metadata } from "next";
import { TasksView } from "@/features/tasks/tasks-view";

export const metadata: Metadata = { title: "Daily Tasks" };

export default function TasksPage() {
  return (
    <React.Suspense fallback={null}>
      <TasksView />
    </React.Suspense>
  );
}
