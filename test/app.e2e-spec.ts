import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { OidcTokenVerifier } from './../src/auth/oidc-token-verifier';
import { configureApp } from './../src/app.setup';
import { PrismaService } from './../src/prisma/prisma.service';

type BusinessResponse = {
  id: string;
  name: string;
  currencyCode: string;
  createdAt: string;
  role: string;
};

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(OidcTokenVerifier)
      .useValue({
        verifyAccessToken: (token: string) =>
          Promise.resolve({
            subject: token,
            issuer: 'https://identity.example.test/realm',
          }),
      })
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    await app.get(PrismaService).business.deleteMany();
  });

  it('/api/v1/health/live (GET)', () => {
    return request(app.getHttpServer())
      .get('/api/v1/health/live')
      .expect(200)
      .expect({ status: 'ok' });
  });

  it('/api/v1/health/ready (GET)', () => {
    return request(app.getHttpServer())
      .get('/api/v1/health/ready')
      .expect(200)
      .expect({ status: 'ready' });
  });

  it('/api/v1/auth/me (GET) requires a valid access token', () => {
    return request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
  });

  it('creates a business and lists only businesses for the authenticated user', async () => {
    const owner = 'owner-one';
    const otherOwner = 'owner-two';
    const firstBusiness = await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', `Bearer ${owner}`)
      .send({ name: '  First bakery  ', currencyCode: ' ars ' })
      .expect(201);
    const firstBusinessBody = firstBusiness.body as BusinessResponse;
    const secondBusiness = await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', `Bearer ${otherOwner}`)
      .send({ name: 'Second bakery', currencyCode: 'ARS' })
      .expect(201);
    const secondBusinessBody = secondBusiness.body as BusinessResponse;

    expect(firstBusinessBody).toEqual(
      expect.objectContaining({
        name: 'First bakery',
        currencyCode: 'ARS',
        role: 'ADMINISTRATOR',
      }),
    );
    expect(firstBusinessBody.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(firstBusinessBody).not.toHaveProperty('createdBySubject');
    expect(firstBusinessBody).not.toHaveProperty('createdByIssuer');
    await expect(
      app.get(PrismaService).business.findUnique({
        where: { id: firstBusinessBody.id },
        select: { createdBySubject: true, createdByIssuer: true },
      }),
    ).resolves.toEqual({
      createdBySubject: owner,
      createdByIssuer: 'https://identity.example.test/realm',
    });

    await request(app.getHttpServer())
      .get('/api/v1/businesses')
      .set('Authorization', `Bearer ${owner}`)
      .expect(200)
      .expect([firstBusinessBody]);

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${secondBusinessBody.id}`)
      .set('Authorization', `Bearer ${owner}`)
      .expect(404);

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${firstBusinessBody.id}`)
      .set('Authorization', `Bearer ${owner}`)
      .expect(200)
      .expect(firstBusinessBody);
  });

  it('validates business names and rejects unknown fields', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', 'Bearer owner-one')
      .send({ name: '   ' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', 'Bearer owner-one')
      .send({ name: 'Bakery' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', 'Bearer owner-one')
      .send({ name: 'Bakery', currencyCode: 'ARS', role: 'ADMINISTRATOR' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', 'Bearer owner-one')
      .send({
        name: 'Bakery',
        currencyCode: 'ARS',
        createdBySubject: 'spoofed-user',
        createdByIssuer: 'https://spoofed.example.test',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', 'Bearer owner-one')
      .send({ name: 'Bakery', currencyCode: 'XYZ' })
      .expect(400);
  });

  it('/api/openapi.json (GET)', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/openapi.json')
      .expect(200);

    expect(response.text).toContain('"/api/v1/health/live"');
    expect(response.text).toContain('"/api/v1/health/ready"');
    expect(response.text).toContain('"/api/v1/auth/me"');
    expect(response.text).toContain('"/api/v1/businesses"');
    expect(response.text).toContain('"requestBody"');
    expect(response.text).toContain('"currencyCode"');
    expect(response.text).toContain('"bearer"');
  });

  afterEach(async () => {
    await app.close();
  });
});
