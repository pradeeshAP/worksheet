import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from "@nestjs/common";
import { map, type Observable } from "rxjs";

/** Never leave the server in a response body, however deeply nested. */
const SENSITIVE_KEYS = new Set(["passwordHash", "tokenHash", "storagePath"]);

function sanitize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sanitize);
  if (value instanceof Date) return value;
  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      if (SENSITIVE_KEYS.has(key)) continue;
      result[key] = sanitize(val);
    }
    return result;
  }
  return value;
}

/** Global interceptor: strips passwordHash/tokenHash/storagePath from every response body, defense-in-depth against any handler that forgets to `select` them out. */
@Injectable()
export class SanitizeResponseInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(map((data) => sanitize(data)));
  }
}
