import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createRemoteJWKSet, errors, jwtVerify } from 'jose';
import type { JWTPayload } from 'jose';
import { AuthenticatedUser } from './authenticated-user';

export class InvalidAccessTokenError extends Error {
  constructor() {
    super('Access token is invalid or expired');
    this.name = InvalidAccessTokenError.name;
  }
}

export class OidcProviderUnavailableError extends Error {
  constructor() {
    super('OIDC provider is unavailable');
    this.name = OidcProviderUnavailableError.name;
  }
}

function isFetchFailure(error: unknown): boolean {
  return (
    error instanceof TypeError ||
    (typeof error === 'object' &&
      error !== null &&
      'name' in error &&
      error.name === 'TypeError' &&
      'message' in error &&
      error.message === 'fetch failed')
  );
}

@Injectable()
export class OidcTokenVerifier {
  private readonly issuer: string;
  private readonly audience: string;
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;

  constructor(@Inject(ConfigService) config: ConfigService) {
    this.issuer = config.getOrThrow<string>('OIDC_ISSUER');
    this.audience = config.getOrThrow<string>('OIDC_AUDIENCE');
    this.jwks = createRemoteJWKSet(
      new URL(config.getOrThrow<string>('OIDC_JWKS_URI')),
    );
  }

  async verifyAccessToken(token: string): Promise<AuthenticatedUser> {
    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(token, this.jwks, {
        issuer: this.issuer,
        audience: this.audience,
        algorithms: ['RS256'],
      }));
    } catch (error) {
      if (
        error instanceof errors.JWKSTimeout ||
        error instanceof errors.JWKSInvalid ||
        error instanceof errors.JWKSMultipleMatchingKeys ||
        isFetchFailure(error)
      ) {
        throw new OidcProviderUnavailableError();
      }

      if (error instanceof errors.JOSEError) {
        throw new InvalidAccessTokenError();
      }

      throw error;
    }

    if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
      throw new InvalidAccessTokenError();
    }

    if (typeof payload.iss !== 'string' || payload.iss.length === 0) {
      throw new InvalidAccessTokenError();
    }

    return {
      subject: payload.sub,
      issuer: payload.iss,
      ...(typeof payload.email === 'string' ? { email: payload.email } : {}),
    };
  }
}
