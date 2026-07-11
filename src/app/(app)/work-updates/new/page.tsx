import * as React from "react";
import type { Metadata } from "next";
import { WorkUpdateForm } from "@/features/work-updates/work-update-form";

export const metadata: Metadata = { title: "New Work Update" };

export default function NewWorkUpdatePage() {
  return (
    <React.Suspense fallback={null}>
      <WorkUpdateForm />
    </React.Suspense>
  );
}
