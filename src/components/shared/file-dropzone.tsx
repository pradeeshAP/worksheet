"use client";

import * as React from "react";
import { FileText, Paperclip, UploadCloud, X } from "lucide-react";
import { cn, uid } from "@/lib/utils";
import type { Attachment } from "@/types";

export function FileDropzone({
  value,
  onChange,
  disabled,
}: {
  value: Attachment[];
  onChange: (files: Attachment[]) => void;
  disabled?: boolean;
}) {
  const [dragging, setDragging] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    const mapped: Attachment[] = Array.from(files).map((f) => ({
      id: uid("a"),
      name: f.name,
      size: f.size,
      type: f.type || "file",
    }));
    onChange([...value, ...mapped]);
  };

  return (
    <div className="space-y-2">
      <div
        role="button"
        tabIndex={0}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!disabled) addFiles(e.dataTransfer.files);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed py-7 text-center transition-colors",
          dragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 hover:bg-accent/40",
          disabled && "pointer-events-none opacity-60"
        )}
      >
        <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
          <UploadCloud className="size-5" />
        </div>
        <div>
          <p className="text-sm font-medium">
            Drop files here or <span className="text-primary">browse</span>
          </p>
          <p className="text-xs text-muted-foreground">PNG, PDF, DOCX up to 10MB</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => addFiles(e.target.files)}
        />
      </div>

      {value.length > 0 && (
        <div className="space-y-2">
          {value.map((f) => (
            <div key={f.id} className="flex items-center gap-2.5 rounded-lg border bg-card p-2.5">
              <div className="flex size-9 items-center justify-center rounded-md bg-muted text-muted-foreground">
                {f.type.startsWith("image") ? <Paperclip className="size-4" /> : <FileText className="size-4" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{f.name}</p>
                <p className="text-xs text-muted-foreground">{(f.size / 1024).toFixed(0)} KB</p>
              </div>
              <button
                type="button"
                onClick={() => onChange(value.filter((x) => x.id !== f.id))}
                className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              >
                <X className="size-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
