import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import Joi from 'joi';
import { AuthModule } from './auth/auth.module';
import { BusinessesModule } from './businesses/businesses.module';
import { CategoriesModule } from './categories/categories.module';
import { EnergyRatesModule } from './energy-rates/energy-rates.module';
import { HealthModule } from './health/health.module';
import { IngredientsModule } from './ingredients/ingredients.module';
import { PrismaModule } from './prisma/prisma.module';
import { RecipesModule } from './recipes/recipes.module';

const httpsOrLoopbackHttp = Joi.string()
  .uri({ scheme: ['http', 'https'] })
  .custom((value: string, helpers) => {
    const { hostname, protocol } = new URL(value);
    if (
      protocol === 'http:' &&
      !['localhost', '127.0.0.1', '[::1]'].includes(hostname)
    ) {
      return helpers.error('any.invalid');
    }
    return value;
  });

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: Joi.object({
        DATABASE_URL: Joi.string()
          .uri({ scheme: ['postgresql', 'postgres'] })
          .required(),
        PORT: Joi.number().port().default(3000),
        OIDC_ISSUER: httpsOrLoopbackHttp.required(),
        OIDC_JWKS_URI: httpsOrLoopbackHttp.required(),
        OIDC_AUDIENCE: Joi.string().min(1).required(),
        WEB_ORIGIN: httpsOrLoopbackHttp.required(),
      }),
    }),
    PrismaModule,
    AuthModule,
    BusinessesModule,
    CategoriesModule,
    EnergyRatesModule,
    IngredientsModule,
    RecipesModule,
    HealthModule,
  ],
})
export class AppModule {}
