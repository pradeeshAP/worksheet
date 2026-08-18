import * as dotenv from "dotenv";
import { validateEnv, type Env } from "./env.schema";

// Loaded explicitly, before anything else reads process.env — including
// main.ts's own top-level `configuration()` call, which runs before Nest's
// own ConfigModule has had a chance to wire anything up. Without this,
// env validation ran against whatever the shell happened to export, not
// what's actually in .env. (Real bug, found live — see BACKEND_SETUP.md.)
dotenv.config();

export function configuration(): Env {
  return validateEnv(process.env);
}
