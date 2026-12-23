import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { WsAdapter } from '@nestjs/platform-ws';
import { AppModule } from './app.module';
import { SECURITY_CONFIG } from './common/constants/domain.constants';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  const port = Number(configService.get<string>('PORT') || SECURITY_CONFIG.DEFAULT_PORT);

  app.enableCors();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    })
  );
  app.useWebSocketAdapter(new WsAdapter(app));

  await app.listen(port, '0.0.0.0');
  console.log(`School Transport NestJS API listening on http://localhost:${port}`);
}

void bootstrap();
