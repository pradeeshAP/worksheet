import * as React from "react";
import type { Metadata } from "next";
import { ArchiveView } from "@/features/archive/archive-view";

export const metadata: Metadata = { title: "Archive" };

export default function ArchivePage() {
  return (
    <React.Suspense fallback={null}>
      <ArchiveView />
    </React.Suspense>
  );
}
