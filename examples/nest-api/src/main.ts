import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { configureApp } from '@app/configure-app';
import { QuotesModule } from '@app/quotes/quotes.module';

const bootstrap = async (): Promise<void> => {
  const app = await NestFactory.create(QuotesModule);
  configureApp(app);
  await app.listen(process.env.PORT ?? 3000);
};

void bootstrap();
