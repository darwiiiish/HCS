import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { AppConfig } from './core/app-config';
import { setupApp, setupDocs } from './setup-app';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  await setupApp(app);
  const config = app.get(AppConfig);
  if (config.apiDocs) setupDocs(app);
  await app.listen(config.port, '0.0.0.0');
}

void bootstrap();
