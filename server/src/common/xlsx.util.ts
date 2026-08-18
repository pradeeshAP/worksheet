/**
 * Shared spreadsheet parsing for the bulk-import feature (tasks + work updates).
 * Reads the first sheet of an uploaded .xlsx/.csv into row objects keyed by a
 * normalized header, and provides tolerant date / enum coercion so a human-made
 * sheet (mixed date formats, "In Progress" vs "in_progress", etc.) imports cleanly.
 */
import * as XLSX from "xlsx";

/** lowercase, strip spaces/underscores/punctuation so "Feature Name" ≡ "featurename" ≡ "feature_name". */
export function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[\s_]+/g, "").replace(/[^a-z0-9]/g, "");
}

export type SheetRow = Record<string, unknown>;

export function parseWorkbook(buffer: Buffer): SheetRow[] {
  const wb = XLSX.read(buffer, { type: "buffer", cellDates: true });
  const first = wb.SheetNames[0];
  const sheet = first ? wb.Sheets[first] : undefined;
  if (!sheet) return [];
  const raw = XLSX.utils.sheet_to_json<SheetRow>(sheet, { defval: "" });
  return raw.map((r) => {
    const out: SheetRow = {};
    for (const [k, v] of Object.entries(r)) out[normalizeHeader(k)] = v;
    return out;
  });
}

/** First non-empty value among a list of accepted header aliases. */
export function pick(row: SheetRow, ...keys: string[]): unknown {
  for (const k of keys) {
    const v = row[normalizeHeader(k)];
    if (v !== undefined && v !== null && String(v).trim() !== "") return v;
  }
  return undefined;
}

export function cellString(v: unknown): string {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString();
  return String(v).trim();
}

/** Handles JS Dates (cellDates), Excel serial numbers, ISO, and DD-MM-YYYY / DD/MM/YYYY strings. */
export function parseCellDate(v: unknown): Date | null {
  if (v == null || v === "") return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  if (typeof v === "number") {
    // Excel serial date (epoch 1899-12-30).
    const d = new Date(Math.round((v - 25569) * 86400 * 1000));
    return isNaN(d.getTime()) ? null : d;
  }
  const s = String(v).trim();
  if (!s) return null;
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = dmy[3].length === 2 ? 2000 + Number(dmy[3]) : Number(dmy[3]);
    const d = new Date(year, month - 1, day);
    return isNaN(d.getTime()) ? null : d;
  }
  const iso = new Date(s);
  return !isNaN(iso.getTime()) && /\d{4}/.test(s) ? iso : null;
}

/** Coerce a free-text cell to one of `allowed`, matching on the normalized form. Returns fallback if unmatched. */
export function coerceEnum<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  const n = normalizeHeader(cellString(v));
  if (!n) return fallback;
  const hit = allowed.find((a) => normalizeHeader(a) === n);
  return hit ?? fallback;
}

/** Build an xlsx file buffer from an array of row objects (used for the downloadable templates). */
export function buildTemplate(headers: string[], sample: Record<string, string>): Buffer {
  const ws = XLSX.utils.json_to_sheet([sample], { header: headers });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Template");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}
