import { INestApplication, ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { AppConfig } from './config/app-config';

/**
 * Everything main.ts puts around the module, kept apart so the e2e tests
 * run the same app the server does.
 */
export function setupApp(app: INestApplication): void {
  const config = app.get(AppConfig);
  // JSON API only; CSP would just break the /docs page.
  app.use(helmet({ contentSecurityPolicy: false }));
  const allowed = new Set(config.corsOrigins);
  // In development the Flutter web build and the admin site run on
  // whichever localhost port their dev servers pick.
  const localDev = process.env.NODE_ENV !== 'production';
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (error: Error | null, allow?: boolean) => void,
    ) =>
      callback(
        null,
        !origin ||
          allowed.has(origin) ||
          (localDev && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)),
      ),
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableShutdownHooks();
}
