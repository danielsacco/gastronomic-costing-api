import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { OidcTokenVerifier } from './../src/auth/oidc-token-verifier';
import { configureApp } from './../src/app.setup';
import {
  BusinessRole,
  CategoryType,
  EnergyType,
} from './../src/generated/prisma/client';
import { PrismaService } from './../src/prisma/prisma.service';

type BusinessResponse = {
  id: string;
  name: string;
  currencyCode: string;
  timeZone: string;
  createdAt: string;
  role: string;
};

type CategoryResponse = {
  id: string;
  name: string;
  type: CategoryType;
};

type IngredientPriceResponse = {
  id: string;
  packageQuantity: string;
  packagePrice: string;
  unitCost: string;
  createdBySubject?: string;
  createdByIssuer?: string;
};

type IngredientResponse = {
  id: string;
  name: string;
  purchaseUnit: string;
  categoryId: string | null;
  archivedAt: string | null;
  currentPrice: IngredientPriceResponse | null;
};

type RecipeResponse = {
  id: string;
  businessId: string;
  categoryId: string | null;
  name: string;
  servingYield: string;
  archivedAt: string | null;
  imageUrl: string | null;
  ingredients: {
    ingredientId: string;
    ingredientName: string;
    quantity: string;
    unit: string;
    position: number;
  }[];
  steps: { instruction: string; position: number }[];
  expenses: { description: string; amount: string; position: number }[];
};

type EnergyRateResponse = {
  id: string;
  energyType: EnergyType;
  unit: string;
  rate: string;
  currencyCode: string;
  provider?: string;
  effectiveAt: string;
  createdAt: string;
  note?: string;
};

type CurrentEnergyRatesResponse = {
  asOf: string;
  timeZone: string;
  electricity: EnergyRateResponse | null;
  gas: EnergyRateResponse | null;
};

type OpenApiDocument = {
  paths: Record<
    string,
    {
      get?: {
        parameters?: { name: string; in: string }[];
      };
    }
  >;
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
    const prisma = app.get(PrismaService);
    await prisma.ingredientPrice.deleteMany();
    await prisma.recipe.deleteMany();
    await prisma.business.deleteMany();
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

  it('creates, lists, and renames tenant-scoped categories', async () => {
    const business = await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', 'Bearer category-owner')
      .send({ name: 'Category bakery', currencyCode: 'ARS' })
      .expect(201);
    const businessId = (business.body as BusinessResponse).id;
    const ingredientCategory = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/categories`)
      .set('Authorization', 'Bearer category-owner')
      .send({ name: '  Dry goods  ', type: CategoryType.INGREDIENT })
      .expect(201);

    const ingredientCategoryBody = ingredientCategory.body as CategoryResponse;
    expect(ingredientCategoryBody).toMatchObject({
      name: 'Dry goods',
      type: CategoryType.INGREDIENT,
    });

    const recipeCategory = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/categories`)
      .set('Authorization', 'Bearer category-owner')
      .send({ name: 'Breads', type: CategoryType.RECIPE })
      .expect(201);
    const recipeCategoryBody = recipeCategory.body as CategoryResponse;

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/categories?type=RECIPE`)
      .set('Authorization', 'Bearer category-owner')
      .expect(200)
      .expect([recipeCategoryBody]);

    await request(app.getHttpServer())
      .patch(
        `/api/v1/businesses/${businessId}/categories/${ingredientCategoryBody.id}`,
      )
      .set('Authorization', 'Bearer category-owner')
      .send({ name: 'Baking supplies' })
      .expect(200)
      .expect((response) =>
        expect(response.body as CategoryResponse).toMatchObject({
          name: 'Baking supplies',
          type: CategoryType.INGREDIENT,
        }),
      );

    await request(app.getHttpServer())
      .get(
        `/api/v1/businesses/${businessId}/categories/${ingredientCategoryBody.id}`,
      )
      .set('Authorization', 'Bearer category-owner')
      .expect(200)
      .expect((response) =>
        expect(response.body as CategoryResponse).toMatchObject({
          name: 'Baking supplies',
        }),
      );

    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/categories`)
      .set('Authorization', 'Bearer category-owner')
      .send({ name: 'Baking supplies', type: CategoryType.INGREDIENT })
      .expect(409);
  });

  it('creates and updates recipes with tenant-safe relationships and exact decimal values', async () => {
    const business = await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', 'Bearer recipe-owner')
      .send({ name: 'Recipe bakery', currencyCode: 'ARS' })
      .expect(201);
    const businessId = (business.body as BusinessResponse).id;
    const prisma = app.get(PrismaService);
    await prisma.businessMembership.create({
      data: {
        businessId,
        userSubject: 'recipe-viewer',
        role: BusinessRole.VIEWER,
      },
    });

    const category = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/categories`)
      .set('Authorization', 'Bearer recipe-owner')
      .send({ name: 'Breads', type: CategoryType.RECIPE })
      .expect(201);
    const ingredient = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/ingredients`)
      .set('Authorization', 'Bearer recipe-owner')
      .send({
        name: 'Flour',
        purchaseUnit: 'kg',
        packageQuantity: '1',
        packagePrice: '100',
      })
      .expect(201);

    const created = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/recipes`)
      .set('Authorization', 'Bearer recipe-owner')
      .send({
        name: '  Country bread  ',
        description: 'A simple loaf',
        servingYield: '8',
        categoryId: (category.body as CategoryResponse).id,
        notes: 'Keep covered',
        ingredients: [
          {
            ingredientId: (ingredient.body as IngredientResponse).id,
            quantity: '250.125',
            unit: 'g',
          },
        ],
        steps: [{ instruction: 'Mix ingredients.' }, { instruction: 'Bake.' }],
        expenses: [{ description: 'Packaging', amount: '0' }],
      })
      .expect(201);
    const recipe = created.body as RecipeResponse;
    expect(recipe).toMatchObject({
      name: 'Country bread',
      categoryId: (category.body as CategoryResponse).id,
      servingYield: '8',
      imageUrl: null,
      ingredients: [
        {
          ingredientName: 'Flour',
          quantity: '250.125',
          unit: 'g',
          position: 0,
        },
      ],
      steps: [
        { instruction: 'Mix ingredients.', position: 0 },
        { instruction: 'Bake.', position: 1 },
      ],
      expenses: [{ description: 'Packaging', amount: '0', position: 0 }],
    });

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/recipes`)
      .set('Authorization', 'Bearer recipe-viewer')
      .expect(200)
      .expect([recipe]);
    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/recipes`)
      .set('Authorization', 'Bearer recipe-viewer')
      .send({
        name: 'Viewer recipe',
        description: 'Viewer description',
        servingYield: '1',
        ingredients: [],
        steps: [],
        expenses: [],
      })
      .expect(403);
    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/recipes/${recipe.id}`)
      .set('Authorization', 'Bearer unrelated-recipe-user')
      .expect(404);

    await request(app.getHttpServer())
      .patch(`/api/v1/businesses/${businessId}/recipes/${recipe.id}`)
      .set('Authorization', 'Bearer recipe-owner')
      .send({
        servingYield: '0',
        ingredients: [
          {
            ingredientId: (ingredient.body as IngredientResponse).id,
            quantity: '1',
            unit: 'L',
          },
        ],
      })
      .expect(400);

    await request(app.getHttpServer())
      .patch(`/api/v1/businesses/${businessId}/recipes/${recipe.id}`)
      .set('Authorization', 'Bearer recipe-owner')
      .send({
        name: 'Country bread, updated',
        servingYield: '10',
        expenses: [{ description: 'Box', amount: '12.25' }],
      })
      .expect(200)
      .expect((response) => {
        expect(response.body as RecipeResponse).toMatchObject({
          name: 'Country bread, updated',
          servingYield: '10',
          ingredients: recipe.ingredients,
          expenses: [{ description: 'Box', amount: '12.25', position: 0 }],
        });
      });

    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/recipes/${recipe.id}/archive`)
      .set('Authorization', 'Bearer recipe-owner')
      .expect(200)
      .expect((response) => {
        expect((response.body as RecipeResponse).archivedAt).not.toBeNull();
      });
    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/recipes`)
      .set('Authorization', 'Bearer recipe-owner')
      .expect(200)
      .expect([]);
    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/recipes?includeArchived=true`)
      .set('Authorization', 'Bearer recipe-owner')
      .expect(200)
      .expect((response) => {
        expect((response.body as RecipeResponse[]).map(({ id }) => id)).toEqual(
          [recipe.id],
        );
      });
    await request(app.getHttpServer())
      .patch(`/api/v1/businesses/${businessId}/recipes/${recipe.id}`)
      .set('Authorization', 'Bearer recipe-owner')
      .send({ name: 'Cannot edit' })
      .expect(400);
  });

  it('validates expenses and keeps recipe images private to business members', async () => {
    const business = await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', 'Bearer image-owner')
      .send({ name: 'Image bakery', currencyCode: 'ARS' })
      .expect(201);
    const businessId = (business.body as BusinessResponse).id;
    await app.get(PrismaService).businessMembership.create({
      data: {
        businessId,
        userSubject: 'image-viewer',
        role: BusinessRole.VIEWER,
      },
    });

    const invalidRecipeResponse = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/recipes`)
      .set('Authorization', 'Bearer image-owner')
      .send({
        name: 'Image recipe',
        description: 'Image description',
        servingYield: '1',
        ingredients: [],
        steps: [],
        expenses: [{ description: 'Cost', amount: '-0.01' }],
      })
      .expect(400);
    expect(
      (invalidRecipeResponse.body as { message: string[] }).message,
    ).toEqual(
      expect.arrayContaining([expect.stringContaining('NUMERIC(38,18)')]),
    );

    const created = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/recipes`)
      .set('Authorization', 'Bearer image-owner')
      .send({
        name: 'Image recipe',
        description: 'Image description',
        servingYield: '1',
        ingredients: [],
        steps: [],
        expenses: [],
      })
      .expect(201);
    const recipeId = (created.body as RecipeResponse).id;
    const png = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
    ]);

    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/recipes/${recipeId}/image`)
      .set('Authorization', 'Bearer image-owner')
      .attach('image', png, {
        filename: 'recipe.png',
        contentType: 'image/png',
      })
      .expect(201)
      .expect((response) => {
        expect((response.body as RecipeResponse).imageUrl).toContain(
          `/recipes/${recipeId}/image`,
        );
      });
    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/recipes/${recipeId}/image`)
      .expect(401);
    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/recipes/${recipeId}/image`)
      .set('Authorization', 'Bearer unrelated-image-user')
      .expect(404);
    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/recipes/${recipeId}/image`)
      .set('Authorization', 'Bearer image-viewer')
      .expect(200)
      .expect('Content-Type', /image\/png/)
      .expect(png);
    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/recipes/${recipeId}/image/remove`)
      .set('Authorization', 'Bearer image-owner')
      .expect(200);
  });

  it('enforces business membership and viewer write restrictions', async () => {
    const business = await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', 'Bearer access-owner')
      .send({ name: 'Access bakery', currencyCode: 'ARS' })
      .expect(201);
    const businessId = (business.body as BusinessResponse).id;
    const prisma = app.get(PrismaService);
    await prisma.businessMembership.create({
      data: {
        businessId,
        userSubject: 'catalog-viewer',
        role: BusinessRole.VIEWER,
      },
    });
    await prisma.businessMembership.create({
      data: {
        businessId,
        userSubject: 'catalog-operator',
        role: BusinessRole.OPERATOR,
      },
    });

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/categories`)
      .set('Authorization', 'Bearer catalog-viewer')
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/categories`)
      .set('Authorization', 'Bearer catalog-viewer')
      .send({ name: 'Viewer category', type: CategoryType.INGREDIENT })
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/categories`)
      .set('Authorization', 'Bearer catalog-operator')
      .send({ name: 'Operator category', type: CategoryType.INGREDIENT })
      .expect(201);

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/categories`)
      .set('Authorization', 'Bearer unrelated-user')
      .expect(404);
  });

  it('creates ingredients with initial prices and selects historical versions', async () => {
    const business = await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', 'Bearer ingredient-owner')
      .send({ name: 'Ingredient bakery', currencyCode: 'ARS' })
      .expect(201);
    const businessId = (business.body as BusinessResponse).id;
    const category = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/categories`)
      .set('Authorization', 'Bearer ingredient-owner')
      .send({ name: 'Flours', type: CategoryType.INGREDIENT })
      .expect(201);
    const categoryBody = category.body as CategoryResponse;
    const initialEffectiveAt = new Date(Date.now() - 60_000).toISOString();
    const ingredient = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/ingredients`)
      .set('Authorization', 'Bearer ingredient-owner')
      .send({
        name: 'Bread flour',
        code: 'FLOUR-01',
        brand: 'Local mill',
        categoryId: categoryBody.id,
        purchaseUnit: 'kg',
        packageQuantity: '3',
        packagePrice: '10',
        effectiveAt: initialEffectiveAt,
        source: 'Invoice 1',
      })
      .expect(201);
    const ingredientBody = ingredient.body as IngredientResponse;
    const ingredientId = ingredientBody.id;

    expect(ingredientBody).toMatchObject({
      name: 'Bread flour',
      categoryId: categoryBody.id,
      currentPrice: {
        purchaseUnit: 'kg',
        packageQuantity: '3',
        packagePrice: '10',
        unitCost: '3.333333333333333333',
        currencyCode: 'ARS',
      },
    });
    expect(ingredientBody.currentPrice).not.toHaveProperty('createdBySubject');
    expect(ingredientBody.currentPrice).not.toHaveProperty('createdByIssuer');

    const futureEffectiveAt = new Date(
      Date.now() + 60 * 60 * 1000,
    ).toISOString();
    const futurePrice = await request(app.getHttpServer())
      .post(
        `/api/v1/businesses/${businessId}/ingredients/${ingredientId}/prices`,
      )
      .set('Authorization', 'Bearer ingredient-owner')
      .send({
        purchaseUnit: 'kg',
        packageQuantity: '2',
        packagePrice: '12',
        effectiveAt: futureEffectiveAt,
        note: 'Future supplier price',
      })
      .expect(201);
    expect(futurePrice.body as IngredientPriceResponse).toMatchObject({
      packageQuantity: '2',
      packagePrice: '12',
      unitCost: '6',
    });

    const asOfNow = new Date().toISOString();
    await request(app.getHttpServer())
      .get(
        `/api/v1/businesses/${businessId}/ingredients/${ingredientId}?asOf=${encodeURIComponent(asOfNow)}`,
      )
      .set('Authorization', 'Bearer ingredient-owner')
      .expect(200)
      .expect((response) =>
        expect(
          (response.body as IngredientResponse).currentPrice?.packagePrice,
        ).toBe('10'),
      );

    const afterFuturePrice = new Date(
      Date.now() + 2 * 60 * 60 * 1000,
    ).toISOString();
    await request(app.getHttpServer())
      .get(
        `/api/v1/businesses/${businessId}/ingredients/${ingredientId}?asOf=${encodeURIComponent(afterFuturePrice)}`,
      )
      .set('Authorization', 'Bearer ingredient-owner')
      .expect(200)
      .expect((response) =>
        expect(
          (response.body as IngredientResponse).currentPrice?.packagePrice,
        ).toBe('12'),
      );

    const history = await request(app.getHttpServer())
      .get(
        `/api/v1/businesses/${businessId}/ingredients/${ingredientId}/prices`,
      )
      .set('Authorization', 'Bearer ingredient-owner')
      .expect(200);
    const historyRows = history.body as IngredientPriceResponse[];
    expect(historyRows).toHaveLength(2);
    expect(historyRows[0]).not.toHaveProperty('createdBySubject');
    expect(historyRows[0]).not.toHaveProperty('createdByIssuer');

    const auditRows = await app.get(PrismaService).ingredientPrice.findMany({
      where: { ingredientId },
      orderBy: { effectiveAt: 'asc' },
    });
    expect(auditRows).toHaveLength(2);
    expect(auditRows[0]).toMatchObject({
      createdBySubject: 'ingredient-owner',
      createdByIssuer: 'https://identity.example.test/realm',
      currencyCode: 'ARS',
    });
  });

  it('rejects invalid quantities, amounts, and incompatible category types', async () => {
    const business = await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', 'Bearer validation-owner')
      .send({ name: 'Validation bakery', currencyCode: 'ARS' })
      .expect(201);
    const businessId = (business.body as BusinessResponse).id;
    const recipeCategory = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/categories`)
      .set('Authorization', 'Bearer validation-owner')
      .send({ name: 'Recipe category', type: CategoryType.RECIPE })
      .expect(201);
    const recipeCategoryBody = recipeCategory.body as CategoryResponse;
    const ingredientUrl = `/api/v1/businesses/${businessId}/ingredients`;

    for (const invalidPrice of [
      { packageQuantity: '0', packagePrice: '10' },
      { packageQuantity: '1', packagePrice: '-0.01' },
      { packageQuantity: '1.0000000000000000001', packagePrice: '10' },
      { packageQuantity: '1', packagePrice: '1e3' },
    ]) {
      await request(app.getHttpServer())
        .post(ingredientUrl)
        .set('Authorization', 'Bearer validation-owner')
        .send({
          name: 'Invalid ingredient',
          purchaseUnit: 'kg',
          ...invalidPrice,
        })
        .expect(400);
    }

    await request(app.getHttpServer())
      .post(ingredientUrl)
      .set('Authorization', 'Bearer validation-owner')
      .send({
        name: 'Wrong category',
        purchaseUnit: 'oz',
        packageQuantity: '1',
        packagePrice: '10',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post(ingredientUrl)
      .set('Authorization', 'Bearer validation-owner')
      .send({
        name: 'Wrong category',
        purchaseUnit: 'kg',
        packageQuantity: '1',
        packagePrice: '10',
        categoryId: recipeCategoryBody.id,
      })
      .expect(404);
  });

  it('filters ingredients by category and updates descriptive fields only', async () => {
    const business = await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', 'Bearer update-owner')
      .send({ name: 'Update bakery', currencyCode: 'ARS' })
      .expect(201);
    const businessId = (business.body as BusinessResponse).id;
    const category = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/categories`)
      .set('Authorization', 'Bearer update-owner')
      .send({ name: 'Grains', type: CategoryType.INGREDIENT })
      .expect(201);
    const categoryBody = category.body as CategoryResponse;
    const ingredient = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/ingredients`)
      .set('Authorization', 'Bearer update-owner')
      .send({
        name: 'Rye flour',
        purchaseUnit: 'kg',
        packageQuantity: '1',
        packagePrice: '5',
        categoryId: categoryBody.id,
      })
      .expect(201);
    const ingredientId = (ingredient.body as IngredientResponse).id;

    await request(app.getHttpServer())
      .get(
        `/api/v1/businesses/${businessId}/ingredients?categoryId=${categoryBody.id}`,
      )
      .set('Authorization', 'Bearer update-owner')
      .expect(200)
      .expect((response) =>
        expect(
          (response.body as IngredientResponse[]).map(({ id }) => id),
        ).toEqual([ingredientId]),
      );

    await request(app.getHttpServer())
      .patch(`/api/v1/businesses/${businessId}/ingredients/${ingredientId}`)
      .set('Authorization', 'Bearer update-owner')
      .send({ name: 'Organic rye flour', categoryId: null })
      .expect(200)
      .expect((response) => {
        expect((response.body as IngredientResponse).name).toBe(
          'Organic rye flour',
        );
        expect((response.body as IngredientResponse).categoryId).toBeNull();
      });
  });

  it('enforces compatible package units and supports ingredient archiving and restoration', async () => {
    const business = await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', 'Bearer archive-owner')
      .send({ name: 'Archive bakery', currencyCode: 'ARS' })
      .expect(201);
    const businessId = (business.body as BusinessResponse).id;

    await app.get(PrismaService).businessMembership.create({
      data: {
        businessId,
        userSubject: 'archive-viewer',
        role: BusinessRole.VIEWER,
      },
    });

    const ingredient = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessId}/ingredients`)
      .set('Authorization', 'Bearer archive-owner')
      .send({
        name: 'Whole milk',
        purchaseUnit: 'L',
        packageQuantity: '1',
        packagePrice: '1500',
      })
      .expect(201);
    const ingredientBody = ingredient.body as IngredientResponse;
    expect(ingredientBody.purchaseUnit).toBe('L');
    expect(ingredientBody.archivedAt).toBeNull();

    await request(app.getHttpServer())
      .get(
        `/api/v1/businesses/${businessId}/ingredients/${ingredientBody.id}/compatible-units`,
      )
      .set('Authorization', 'Bearer archive-viewer')
      .expect(200)
      .expect((response) => {
        expect(response.body).toEqual({ units: ['L', 'mL', 'cm³'] });
      });

    await request(app.getHttpServer())
      .post(
        `/api/v1/businesses/${businessId}/ingredients/${ingredientBody.id}/prices`,
      )
      .set('Authorization', 'Bearer archive-owner')
      .send({
        purchaseUnit: 'kg',
        packageQuantity: '1',
        packagePrice: '1600',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post(
        `/api/v1/businesses/${businessId}/ingredients/${ingredientBody.id}/prices`,
      )
      .set('Authorization', 'Bearer archive-owner')
      .send({
        purchaseUnit: 'mL',
        packageQuantity: '500',
        packagePrice: '800',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(
        `/api/v1/businesses/${businessId}/ingredients/${ingredientBody.id}/archive`,
      )
      .set('Authorization', 'Bearer archive-viewer')
      .expect(403);

    const archived = await request(app.getHttpServer())
      .post(
        `/api/v1/businesses/${businessId}/ingredients/${ingredientBody.id}/archive`,
      )
      .set('Authorization', 'Bearer archive-owner')
      .expect(200);
    expect((archived.body as IngredientResponse).archivedAt).not.toBeNull();

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/ingredients`)
      .set('Authorization', 'Bearer archive-owner')
      .expect(200)
      .expect((response) => {
        expect(response.body).toEqual([]);
      });

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/ingredients?includeArchived=true`)
      .set('Authorization', 'Bearer archive-owner')
      .expect(200)
      .expect((response) => {
        expect(
          (response.body as IngredientResponse[]).map(({ id }) => id),
        ).toEqual([ingredientBody.id]);
      });

    await request(app.getHttpServer())
      .get(
        `/api/v1/businesses/${businessId}/ingredients/${ingredientBody.id}/prices`,
      )
      .set('Authorization', 'Bearer archive-viewer')
      .expect(200)
      .expect((response) => {
        expect(response.body as IngredientPriceResponse[]).toHaveLength(2);
      });

    await request(app.getHttpServer())
      .patch(
        `/api/v1/businesses/${businessId}/ingredients/${ingredientBody.id}`,
      )
      .set('Authorization', 'Bearer archive-owner')
      .send({ name: 'Updated while archived' })
      .expect(400);

    await request(app.getHttpServer())
      .post(
        `/api/v1/businesses/${businessId}/ingredients/${ingredientBody.id}/prices`,
      )
      .set('Authorization', 'Bearer archive-owner')
      .send({
        purchaseUnit: 'L',
        packageQuantity: '1',
        packagePrice: '1700',
      })
      .expect(400);

    const restored = await request(app.getHttpServer())
      .post(
        `/api/v1/businesses/${businessId}/ingredients/${ingredientBody.id}/restore`,
      )
      .set('Authorization', 'Bearer archive-owner')
      .expect(200);
    expect((restored.body as IngredientResponse).archivedAt).toBeNull();

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessId}/ingredients`)
      .set('Authorization', 'Bearer archive-owner')
      .expect(200)
      .expect((response) => {
        expect(
          (response.body as IngredientResponse[]).map(({ id }) => id),
        ).toEqual([ingredientBody.id]);
      });
  });

  it('manages business time zone and historical electricity and gas rates for administrators only', async () => {
    const business = await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', 'Bearer energy-admin')
      .send({ name: 'Energy bakery', currencyCode: 'ARS' })
      .expect(201);
    const businessBody = business.body as BusinessResponse;
    expect(businessBody.timeZone).toBe('America/Argentina/Buenos_Aires');

    await app.get(PrismaService).businessMembership.createMany({
      data: [
        {
          businessId: businessBody.id,
          userSubject: 'energy-operator',
          role: BusinessRole.OPERATOR,
        },
        {
          businessId: businessBody.id,
          userSubject: 'energy-viewer',
          role: BusinessRole.VIEWER,
        },
      ],
    });

    await request(app.getHttpServer())
      .patch(`/api/v1/businesses/${businessBody.id}`)
      .set('Authorization', 'Bearer energy-operator')
      .send({ timeZone: 'America/Argentina/Cordoba' })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/v1/businesses/${businessBody.id}`)
      .set('Authorization', 'Bearer energy-admin')
      .send({ timeZone: 'America/Argentina/Cordoba' })
      .expect(200)
      .expect((response) => {
        expect((response.body as BusinessResponse).timeZone).toBe(
          'America/Argentina/Cordoba',
        );
      });

    for (const nonAdmin of ['energy-operator', 'energy-viewer']) {
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${businessBody.id}/energy-rates`)
        .set('Authorization', `Bearer ${nonAdmin}`)
        .send({ energyType: EnergyType.ELECTRICITY, rate: '120' })
        .expect(403);
    }

    const electricityOld = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessBody.id}/energy-rates`)
      .set('Authorization', 'Bearer energy-admin')
      .send({
        energyType: EnergyType.ELECTRICITY,
        rate: '120.50',
        provider: 'EPEC',
        effectiveAt: '2026-12-01T10:00',
        note: 'Initial tariff',
      })
      .expect(201);
    expect(electricityOld.body as EnergyRateResponse).toMatchObject({
      energyType: EnergyType.ELECTRICITY,
      unit: 'kWh',
      rate: '120.5',
      currencyCode: 'ARS',
      provider: 'EPEC',
      effectiveAt: '2026-12-01T13:00:00.000Z',
    });
    expect(electricityOld.body).not.toHaveProperty('createdBySubject');
    expect(electricityOld.body).not.toHaveProperty('createdByIssuer');

    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessBody.id}/energy-rates`)
      .set('Authorization', 'Bearer energy-admin')
      .send({
        energyType: EnergyType.ELECTRICITY,
        rate: '155.75',
        effectiveAt: '2026-12-28T00:00',
        note: 'Future increase',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${businessBody.id}/energy-rates`)
      .set('Authorization', 'Bearer energy-admin')
      .send({
        energyType: EnergyType.GAS,
        rate: '75.25',
        provider: 'Ecogas',
        effectiveAt: '2026-12-05T08:00',
      })
      .expect(201)
      .expect((response) => {
        expect((response.body as EnergyRateResponse).unit).toBe('m³');
      });

    await request(app.getHttpServer())
      .get(
        `/api/v1/businesses/${businessBody.id}/energy-rates/current?asOf=${encodeURIComponent('2026-12-15T12:00')}`,
      )
      .set('Authorization', 'Bearer energy-viewer')
      .expect(200)
      .expect((response) => {
        const body = response.body as CurrentEnergyRatesResponse;
        expect(body.timeZone).toBe('America/Argentina/Cordoba');
        expect(body.electricity?.rate).toBe('120.5');
        expect(body.gas?.rate).toBe('75.25');
      });

    await request(app.getHttpServer())
      .get(
        `/api/v1/businesses/${businessBody.id}/energy-rates/current?asOf=${encodeURIComponent('2026-12-29T00:00')}`,
      )
      .set('Authorization', 'Bearer energy-operator')
      .expect(200)
      .expect((response) => {
        const body = response.body as CurrentEnergyRatesResponse;
        expect(body.electricity?.rate).toBe('155.75');
      });

    await request(app.getHttpServer())
      .get(
        `/api/v1/businesses/${businessBody.id}/energy-rates?energyType=ELECTRICITY`,
      )
      .set('Authorization', 'Bearer energy-admin')
      .expect(200)
      .expect((response) => {
        expect(response.body as EnergyRateResponse[]).toHaveLength(2);
      });

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${businessBody.id}/energy-rates`)
      .set('Authorization', 'Bearer unrelated-user')
      .expect(404);
  });

  it('/api/openapi.json (GET)', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/openapi.json')
      .expect(200);

    expect(response.text).toContain('"/api/v1/health/live"');
    expect(response.text).toContain('"/api/v1/health/ready"');
    expect(response.text).toContain('"/api/v1/auth/me"');
    expect(response.text).toContain('"/api/v1/businesses"');
    expect(response.text).toContain(
      '"/api/v1/businesses/{businessId}/categories"',
    );
    expect(response.text).toContain(
      '"/api/v1/businesses/{businessId}/ingredients"',
    );
    expect(response.text).toContain('"requestBody"');
    expect(response.text).toContain('"currencyCode"');
    expect(response.text).toContain('"bearer"');

    const openApiDocument = response.body as OpenApiDocument;
    expect(
      openApiDocument.paths['/api/v1/businesses/{businessId}/categories'].get
        ?.parameters,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'businessId', in: 'path' }),
        expect.objectContaining({ name: 'type', in: 'query' }),
      ]),
    );
    expect(openApiDocument.paths['/api/v1/businesses'].get?.parameters).toEqual(
      [],
    );
    expect(
      openApiDocument.paths['/api/v1/businesses/{businessId}'].get?.parameters,
    ).toEqual([expect.objectContaining({ name: 'businessId', in: 'path' })]);
    expect(
      openApiDocument.paths['/api/v1/businesses/{businessId}/energy-rates'],
    ).toBeDefined();
    expect(
      openApiDocument.paths[
        '/api/v1/businesses/{businessId}/energy-rates/current'
      ].get?.parameters,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'businessId', in: 'path' }),
        expect.objectContaining({ name: 'asOf', in: 'query' }),
      ]),
    );
    expect(
      openApiDocument.paths['/api/v1/businesses/{businessId}/ingredients'].get
        ?.parameters,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'businessId', in: 'path' }),
        expect.objectContaining({ name: 'categoryId', in: 'query' }),
        expect.objectContaining({ name: 'asOf', in: 'query' }),
        expect.objectContaining({ name: 'includeArchived', in: 'query' }),
      ]),
    );
    expect(
      openApiDocument.paths[
        '/api/v1/businesses/{businessId}/ingredients/{ingredientId}/compatible-units'
      ].get?.parameters,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'businessId', in: 'path' }),
        expect.objectContaining({ name: 'ingredientId', in: 'path' }),
      ]),
    );
    expect(
      openApiDocument.paths[
        '/api/v1/businesses/{businessId}/ingredients/{ingredientId}/archive'
      ],
    ).toBeDefined();
    expect(
      openApiDocument.paths[
        '/api/v1/businesses/{businessId}/ingredients/{ingredientId}/restore'
      ],
    ).toBeDefined();
    expect(
      openApiDocument.paths['/api/v1/businesses/{businessId}/recipes'],
    ).toBeDefined();
    expect(
      openApiDocument.paths[
        '/api/v1/businesses/{businessId}/recipes/{recipeId}/image'
      ],
    ).toBeDefined();
  });

  afterEach(async () => {
    await app.close();
  });
});
