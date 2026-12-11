import { jest } from '@jest/globals';
import {
  ExecutionContext,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedRequest, AuthenticatedUser } from './authenticated-user';
import { OidcAuthGuard } from './oidc-auth.guard';
import {
  InvalidAccessTokenError,
  OidcProviderUnavailableError,
  OidcTokenVerifier,
} from './oidc-token-verifier';

describe('OidcAuthGuard', () => {
  const reflector = {
    getAllAndOverride: jest.fn(),
  } as unknown as Reflector;
  const verifyAccessToken = jest.fn();
  const tokenVerifier = { verifyAccessToken } as unknown as OidcTokenVerifier;
  const authenticatedUser: AuthenticatedUser = {
    subject: 'local-user',
    issuer: 'http://issuer.test/realm',
    email: 'chef@example.test',
  };
  let guard: OidcAuthGuard;
  let request: AuthenticatedRequest;

  beforeEach(() => {
    jest.clearAllMocks();
    reflector.getAllAndOverride = jest.fn().mockReturnValue(false);
    verifyAccessToken.mockReset();
    request = { headers: {} } as AuthenticatedRequest;
    guard = new OidcAuthGuard(reflector, tokenVerifier);
  });

  function createContext(): ExecutionContext {
    return {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
  }

  it('allows public routes without checking a token', async () => {
    reflector.getAllAndOverride = jest.fn().mockReturnValue(true);

    await expect(guard.canActivate(createContext())).resolves.toBe(true);
    expect(verifyAccessToken).not.toHaveBeenCalled();
  });

  it.each([undefined, 'Basic token', 'Bearer token extra'])(
    'rejects a missing or malformed authorization header: %s',
    async (authorization) => {
      request.headers.authorization = authorization;

      await expect(guard.canActivate(createContext())).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    },
  );

  it('attaches the verified identity to the request', async () => {
    request.headers.authorization = 'Bearer signed-token';
    verifyAccessToken.mockResolvedValue(authenticatedUser);

    await expect(guard.canActivate(createContext())).resolves.toBe(true);
    expect(request.user).toEqual(authenticatedUser);
  });

  it('maps invalid tokens to unauthorized responses', async () => {
    request.headers.authorization = 'Bearer invalid-token';
    verifyAccessToken.mockRejectedValue(new InvalidAccessTokenError());

    await expect(guard.canActivate(createContext())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('maps provider failures to service unavailable responses', async () => {
    request.headers.authorization = 'Bearer signed-token';
    verifyAccessToken.mockRejectedValue(new OidcProviderUnavailableError());

    await expect(guard.canActivate(createContext())).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
