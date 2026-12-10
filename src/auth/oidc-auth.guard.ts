import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedRequest } from './authenticated-user';
import { IS_PUBLIC_KEY } from './public.decorator';
import {
  InvalidAccessTokenError,
  OidcProviderUnavailableError,
  OidcTokenVerifier,
} from './oidc-token-verifier';

@Injectable()
export class OidcAuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(OidcTokenVerifier)
    private readonly tokenVerifier: OidcTokenVerifier,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    const [scheme, token, extra] = authorization?.trim().split(/\s+/) ?? [];
    if (scheme?.toLowerCase() !== 'bearer' || !token || extra) {
      throw new UnauthorizedException('Bearer access token is required');
    }

    try {
      request.user = await this.tokenVerifier.verifyAccessToken(token);
      return true;
    } catch (error) {
      if (error instanceof InvalidAccessTokenError) {
        throw new UnauthorizedException('Access token is invalid or expired');
      }

      if (error instanceof OidcProviderUnavailableError) {
        throw new ServiceUnavailableException(
          'Authentication provider is temporarily unavailable',
        );
      }

      throw error;
    }
  }
}
