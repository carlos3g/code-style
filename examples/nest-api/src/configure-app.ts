import { ValidationPipe, VersioningType, type INestApplication } from '@nestjs/common';

/**
 * App-wide HTTP setup, shared by `main.ts` and the e2e test server so the tests
 * exercise the same validation and routes as production.
 */
export const configureApp = (app: INestApplication): void => {
  app.enableVersioning({ type: VersioningType.URI });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
};
