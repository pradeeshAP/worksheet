import { Injectable } from "@nestjs/common";
import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import { join } from "path";
import { StorageService } from "./storage.service";

const UPLOAD_ROOT = join(process.cwd(), "uploads");

@Injectable()
export class LocalDiskStorageService extends StorageService {
  private async ensureRoot() {
    await mkdir(UPLOAD_ROOT, { recursive: true });
  }

  private pathFor(key: string): string {
    return join(UPLOAD_ROOT, key);
  }

  async save(key: string, buffer: Buffer): Promise<void> {
    await this.ensureRoot();
    await writeFile(this.pathFor(key), buffer);
  }

  async read(key: string): Promise<Buffer> {
    return readFile(this.pathFor(key));
  }

  async remove(key: string): Promise<void> {
    await unlink(this.pathFor(key)).catch(() => undefined);
  }
}
