import { z } from "zod";

/**
 * Validated at boot in main.ts. Fails fast (process exits) if any required
 * variable is missing or malformed instead of surfacing an obscure runtime
 * error later.
 */
export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),

  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

  // Frontend origin allow-listed for CORS; also used to build activation links.
  FRONTEND_ORIGIN: z.string().url(),
  APP_DOMAIN: z.string().min(1, "APP_DOMAIN is required (used to build activation links)"),

  JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
  JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
  JWT_ACCESS_EXPIRES_IN_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  JWT_REFRESH_SECRET: z.string().min(32, "JWT_REFRESH_SECRET must be at least 32 characters"),
  JWT_REFRESH_EXPIRES_IN_MS: z.coerce.number().int().positive().default(30 * 24 * 60 * 60 * 1000),

  COOKIE_DOMAIN: z.string().optional(),
  CSRF_SECRET: z.string().min(32, "CSRF_SECRET must be at least 32 characters"),

  ACTIVATION_TOKEN_TTL_HOURS: z.coerce.number().int().positive().default(48),

  // Only "console" (dev, logs the link) and "resend" (real delivery) are actually
  // implemented — see mail.module.ts. Add an "smtp" branch there before adding it here.
  MAIL_PROVIDER: z.enum(["console", "resend"]).default("console"),
  MAIL_FROM: z.string().default("ASCENDING DWMS <no-reply@ascending.io>"),
  RESEND_API_KEY: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    // eslint-disable-next-line no-console
    console.error(`Invalid environment configuration:\n${issues}`);
    process.exit(1);
  }
  return parsed.data;
}
