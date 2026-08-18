import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { Logger } from "nestjs-pino";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { configuration } from "./config/configuration";
import { doubleCsrfProtection } from "./common/csrf";

async function bootstrap() {
  const env = configuration();
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  app.useLogger(app.get(Logger));
  // CORS must be the very first middleware: if anything registered after it
  // (helmet, CSRF) rejects a request and short-circuits the Express chain,
  // middleware registered later never runs — so the response would go out
  // with no Access-Control-Allow-Origin header at all, and the browser
  // reports a misleading "blocked by CORS policy" instead of surfacing the
  // real 401/403. Caught live: a real CSRF rejection during testing showed
  // up in the browser as a CORS error, not the actual auth failure.
  app.enableCors({ origin: env.FRONTEND_ORIGIN, credentials: true });
  app.use(helmet());
  app.use(cookieParser());
  app.use(doubleCsrfProtection);
  app.getHttpAdapter().getInstance().set("trust proxy", 1);

  await app.listen(env.PORT);
  // eslint-disable-next-line no-console
  console.log(`ASCENDING DWMS API listening on :${env.PORT}`);
}

bootstrap();
