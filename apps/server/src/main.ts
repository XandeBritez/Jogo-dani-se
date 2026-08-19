import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: process.env.CORS_ORIGIN ?? 'http://localhost:3000' });
  // O front do Next.js ocupa a 3000 em desenvolvimento.
  await app.listen(process.env.PORT ?? 3001);
}
bootstrap();
