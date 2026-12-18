import { existsSync, chmodSync, unlinkSync } from 'node:fs';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });

  app.setGlobalPrefix('api');
  app.enableCors();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  const socketPath = process.env.SOCKET_PATH;
  if (socketPath) {
    if (existsSync(socketPath)) {
      unlinkSync(socketPath);
    }
    await app.listen(socketPath);
    chmodSync(socketPath, 0o777);
  } else {
    await app.listen(process.env.PORT ?? 3000);
  }
}
await bootstrap();
