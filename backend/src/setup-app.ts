import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { json, NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { AppConfig } from './core/app-config';
import { RedisIoAdapter } from './realtime/redis-io.adapter';

/**
 * Everything main.ts puts around the module, kept apart so the e2e tests
 * run the same app the server does.
 */
export async function setupApp(app: INestApplication): Promise<void> {
  const config = app.get(AppConfig);
  trustGateway(app, config);
  secureHttp(app, config);
  // Brevo's webhooks (MailController): a received email can be large. Kept
  // in a wrapper: Nest skips its own JSON parser for every route if it
  // finds one named jsonParser already in place.
  const mailJson = json({ limit: '10mb' });
  app.use('/mail', (req: Request, res: Response, next: NextFunction) => mailJson(req, res, next));
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await shareSocketsThroughRedis(app, config);
  app.enableShutdownHooks();
}

/**
 * The contract the YOLO pipelines and the clients are built against, at
 * /docs. Off in production unless API_DOCS=true, since it lists every
 * endpoint.
 */
export function setupDocs(app: INestApplication): void {
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('H_C_S Stable API')
      .setDescription(
        'Members, horses, stalls, vision ingest. Real-time updates over Socket.IO.',
      )
      .addBearerAuth()
      .addApiKey({ type: 'apiKey', in: 'header', name: 'x-api-key' }, 'vision')
      .build(),
  );
  SwaggerModule.setup('docs', app, document);
}

/**
 * Behind the gateway every request arrives from the gateway's address;
 * trusting its X-Forwarded-For gives each caller their own rate limit.
 */
function trustGateway(app: INestApplication, config: AppConfig): void {
  if (config.trustProxy !== undefined) {
    app.getHttpAdapter().getInstance().set('trust proxy', config.trustProxy);
  }
}

/** Security headers, and which browser origins may call the API. */
function secureHttp(app: INestApplication, config: AppConfig): void {
  // JSON API only; CSP would just break the /docs page.
  app.use(helmet({ contentSecurityPolicy: false }));
  const allowed = isAllowedOrigin(config);
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (error: Error | null, allow?: boolean) => void,
    ) => callback(null, allowed(origin)),
    credentials: true,
  });
}

/**
 * CORS_ORIGINS, plus (in development) any localhost port: the Flutter web
 * build and the admin site run on whichever port their dev servers pick.
 * Requests with no origin (the app, curl) are not browsers' to restrict.
 */
function isAllowedOrigin(config: AppConfig): (origin: string | undefined) => boolean {
  const allowed = new Set(config.corsOrigins);
  const localDev = config.corsAllowLocalhost;
  return (origin) =>
    !origin ||
    allowed.has(origin) ||
    (localDev && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin));
}

/** With REDIS_URL, Socket.IO events reach sockets on every copy of the API. */
async function shareSocketsThroughRedis(
  app: INestApplication,
  config: AppConfig,
): Promise<void> {
  if (!config.redisUrl) return;
  const adapter = new RedisIoAdapter(app);
  await adapter.connect(config.redisUrl);
  app.useWebSocketAdapter(adapter);
}
