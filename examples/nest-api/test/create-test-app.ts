import type { INestApplication, ModuleMetadata } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types';
import { configureApp } from '@app/configure-app';

/**
 * Test server bootstrap, shared by every e2e spec — `test/` at the app root
 * holds helpers like this one, factories and seeders.
 */
export const createTestApp = async (metadata: ModuleMetadata): Promise<INestApplication<App>> => {
  const moduleRef = await Test.createTestingModule(metadata).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  configureApp(app);
  await app.init();
  return app;
};
