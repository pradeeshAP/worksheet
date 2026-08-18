"use client";

import * as React from "react";
import { toast } from "sonner";
import { Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { apiClient, ApiError } from "@/services/api-client";
import type { BulkImportResult } from "@/services/api";

export function BulkImportDialog({
  open,
  onOpenChange,
  title,
  description,
  templateUrl,
  templateName,
  onImport,
  onDone,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description: string;
  templateUrl: string;
  templateName: string;
  onImport: (file: File) => Promise<BulkImportResult>;
  onDone?: () => void;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [result, setResult] = React.useState<BulkImportResult | null>(null);

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setFile(null);
      setResult(null);
      setBusy(false);
    }
    onOpenChange(next);
  };

  const downloadTemplate = async () => {
    try {
      const res = await apiClient.getRaw(templateUrl);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = templateName;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Could not download the template");
    }
  };

  const runImport = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const res = await onImport(file);
      setResult(res);
      if (res.created > 0) {
        toast.success(`Imported ${res.created} row${res.created === 1 ? "" : "s"}`);
        onDone?.();
      } else {
        toast.warning("No rows were imported", { description: "Check the errors below." });
      }
    } catch (err) {
      toast.error("Import failed", { description: err instanceof ApiError ? err.message : undefined });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Button variant="outline" size="sm" onClick={downloadTemplate} className="w-full">
            <Download className="size-4" /> Download the .xlsx template
          </Button>

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition-colors hover:border-primary/50 hover:bg-accent/40"
          >
            <FileSpreadsheet className="size-8 text-muted-foreground" />
            {file ? (
              <p className="text-sm font-medium">{file.name}</p>
            ) : (
              <p className="text-sm text-muted-foreground">Click to choose an Excel (.xlsx / .csv) file</p>
            )}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="hidden"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setResult(null);
              e.target.value = "";
            }}
          />

          {result && (
            <div className="rounded-lg border bg-muted/30 p-3 text-sm">
              <p className="font-medium">
                {result.created} created · {result.skipped} skipped
              </p>
              {result.errors.length > 0 && (
                <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-xs text-muted-foreground">
                  {result.errors.slice(0, 50).map((e, i) => (
                    <li key={i}>Row {e.row}: {e.reason}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => handleOpenChange(false)}>Close</Button>
            <Button onClick={runImport} disabled={!file || busy}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
              {busy ? "Importing…" : "Import"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
