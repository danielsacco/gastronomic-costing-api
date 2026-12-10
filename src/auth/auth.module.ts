import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller';
import { OidcAuthGuard } from './oidc-auth.guard';
import { OidcTokenVerifier } from './oidc-token-verifier';

@Module({
  controllers: [AuthController],
  providers: [
    OidcTokenVerifier,
    {
      provide: APP_GUARD,
      useClass: OidcAuthGuard,
    },
  ],
})
export class AuthModule {}
