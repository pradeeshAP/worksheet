import * as React from "react";
import type { Metadata } from "next";
import { WorkUpdatesView } from "@/features/work-updates/work-updates-view";

export const metadata: Metadata = { title: "Daily Work Updates" };

export default function WorkUpdatesPage() {
  return (
    <React.Suspense fallback={null}>
      <WorkUpdatesView />
    </React.Suspense>
  );
}
