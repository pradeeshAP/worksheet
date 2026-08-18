import { BadRequestException, type PipeTransform } from "@nestjs/common";
import type { ZodType } from "zod";

/**
 * Applied per-parameter (`@Body(new ZodValidationPipe(schema)) body: Dto`),
 * never as a method-level `@UsePipes(schema)` — a method-level pipe runs
 * against *every* handler argument, including route params and query,
 * validating them all against the body schema and rejecting perfectly
 * valid requests. Found live, not by inspection.
 */
export class ZodValidationPipe implements PipeTransform {
  constructor(private readonly schema: ZodType) {}

  transform(value: unknown) {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException({
        message: "Validation failed",
        errors: result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
      });
    }
    return result.data;
  }
}
