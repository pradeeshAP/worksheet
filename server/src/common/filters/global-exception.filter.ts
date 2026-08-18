import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from "@nestjs/common";
import type { Request, Response } from "express";

interface NormalizedBody {
  message: string;
  errors?: unknown;
}

function normalize(exception: unknown): { status: number; body: NormalizedBody } {
  if (exception instanceof HttpException) {
    const response = exception.getResponse();
    if (typeof response === "string") {
      return { status: exception.getStatus(), body: { message: response } };
    }
    const asObject = response as Record<string, unknown>;
    return {
      status: exception.getStatus(),
      body: {
        message: (asObject.message as string) ?? exception.message,
        errors: asObject.errors,
      },
    };
  }

  // Non-Nest errors — e.g. the csrf-csrf library's own rejection — still
  // carry a real HTTP status on `.status`/`.statusCode`. Mapping every one
  // of these to an opaque 500 (the naive `instanceof HttpException` check)
  // hid the real error behind a useless "Internal server error". Found
  // live: a CSRF rejection surfaced as a 500 during testing, not the 403 it
  // actually was.
  const maybeStatus = (exception as { status?: number; statusCode?: number } | undefined)?.status ??
    (exception as { statusCode?: number } | undefined)?.statusCode;
  const status = typeof maybeStatus === "number" ? maybeStatus : HttpStatus.INTERNAL_SERVER_ERROR;
  const message = status === HttpStatus.INTERNAL_SERVER_ERROR ? "Internal server error" : (exception as Error)?.message || "Unexpected error";
  return { status, body: { message } };
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger("ExceptionFilter");

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const { status, body } = normalize(exception);

    if (status >= 500) {
      this.logger.error(`${request.method} ${request.url} -> ${status}: ${body.message}`, (exception as Error)?.stack);
    }

    response.status(status).json({
      statusCode: status,
      message: body.message,
      path: request.url,
      timestamp: new Date().toISOString(),
      ...(body.errors ? { errors: body.errors } : {}),
    });
  }
}
