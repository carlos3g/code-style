import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { QuotesModule } from '@app/quotes/quotes.module';
import { createTestApp } from '@test/create-test-app';

/** E2E: the real module over HTTP, next to the controller it covers. */

describe('QuotesController (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp({ imports: [QuotesModule] });
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /quotes/favorite favorites an existing quote', async () => {
    await request(app.getHttpServer())
      .post('/quotes/favorite')
      .send({ quoteUuid: '6f9619ff-8b86-d011-b42d-00cf4fc964ff' })
      .expect(201);
  });
});
