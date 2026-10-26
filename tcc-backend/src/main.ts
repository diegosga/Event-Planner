import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import cookieParser from 'cookie-parser';
async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // O documento do aditivo (HTML) é enviado no corpo da requisição.
  app.useBodyParser('json', { limit: '2mb' });
  app.use(cookieParser());
  app.enableCors({
    origin: 'http://localhost:5173',
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials:true,
    
  });
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
