/**
 * Swappable storage interface — local disk today, ready for an S3 (or
 * similar) implementation later without touching any caller. Storage keys
 * are server-generated, never derived from user input (filename, content
 * type), so there's no path-traversal surface from an uploaded file name.
 */
export abstract class StorageService {
  abstract save(key: string, buffer: Buffer): Promise<void>;
  abstract read(key: string): Promise<Buffer>;
  abstract remove(key: string): Promise<void>;
}
