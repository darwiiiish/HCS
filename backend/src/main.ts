import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { AppConfig } from './config/app-config';
import { setupApp } from './setup-app';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  setupApp(app);

  // The contract the YOLO pipelines and the clients are built against.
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

  await app.listen(app.get(AppConfig).port, '0.0.0.0');
}

void bootstrap();
