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
  app.enableCors({
    origin: config.corsOrigins.length ? config.corsOrigins : false,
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
