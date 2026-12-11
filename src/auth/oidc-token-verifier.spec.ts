import { createServer, Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { ConfigService } from '@nestjs/config';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import {
  InvalidAccessTokenError,
  OidcProviderUnavailableError,
  OidcTokenVerifier,
} from './oidc-token-verifier';

type TokenOptions = {
  issuer?: string;
  audience?: string;
  subject?: string;
  email?: string;
  omitEmail?: boolean;
  expiration?: string | number;
};

describe('OidcTokenVerifier', () => {
  const issuer = 'http://issuer.test/realm';
  const audience = 'gastronomic-costing-api';
  let server: Server;
  let jwksUri: string;
  let signToken: (options?: TokenOptions) => Promise<string>;

  beforeAll(async () => {
    const { privateKey, publicKey } = await generateKeyPair('RS256', {
      modulusLength: 2048,
    });
    const publicJwk = await exportJWK(publicKey);
    publicJwk.kid = 'test-key';
    publicJwk.alg = 'RS256';
    publicJwk.use = 'sig';

    server = createServer((_request, response) => {
      response.writeHead(200, {
        'content-type': 'application/json',
        'cache-control': 'public, max-age=60',
      });
      response.end(JSON.stringify({ keys: [publicJwk] }));
    });
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });

    const address = server.address() as AddressInfo;
    jwksUri = `http://127.0.0.1:${address.port}/jwks`;
    signToken = async ({
      issuer: tokenIssuer = issuer,
      audience: tokenAudience = audience,
      subject = 'local-user',
      email = 'chef@example.test',
      omitEmail = false,
      expiration = '5m',
    } = {}) =>
      new SignJWT(omitEmail ? {} : { email })
        .setProtectedHeader({ alg: 'RS256', kid: 'test-key' })
        .setIssuer(tokenIssuer)
        .setAudience(tokenAudience)
        .setSubject(subject)
        .setIssuedAt()
        .setExpirationTime(expiration)
        .sign(privateKey);
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  });

  function createVerifier(uri = jwksUri): OidcTokenVerifier {
    return new OidcTokenVerifier(
      new ConfigService({
        OIDC_ISSUER: issuer,
        OIDC_AUDIENCE: audience,
        OIDC_JWKS_URI: uri,
      }),
    );
  }

  it('verifies the signature, issuer, audience, and required subject', async () => {
    const token = await signToken();

    await expect(createVerifier().verifyAccessToken(token)).resolves.toEqual({
      subject: 'local-user',
      issuer,
      email: 'chef@example.test',
    });
  });

  it('accepts a valid token without an email claim', async () => {
    const token = await signToken({ omitEmail: true });

    await expect(createVerifier().verifyAccessToken(token)).resolves.toEqual({
      subject: 'local-user',
      issuer,
    });
  });

  it.each([
    ['issuer', { issuer: 'http://other-issuer.test/realm' }],
    ['audience', { audience: 'another-api' }],
    ['expiration', { expiration: Math.floor(Date.now() / 1000) - 1 }],
    ['subject', { subject: '' }],
  ])('rejects tokens with an invalid %s claim', async (_name, options) => {
    const token = await signToken(options);

    await expect(
      createVerifier().verifyAccessToken(token),
    ).rejects.toBeInstanceOf(InvalidAccessTokenError);
  });

  it('rejects a token with an invalid signature', async () => {
    const { privateKey } = await generateKeyPair('RS256', {
      modulusLength: 2048,
    });
    const token = await new SignJWT({ email: 'chef@example.test' })
      .setProtectedHeader({ alg: 'RS256', kid: 'test-key' })
      .setIssuer(issuer)
      .setAudience(audience)
      .setSubject('local-user')
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey);

    await expect(
      createVerifier().verifyAccessToken(token),
    ).rejects.toBeInstanceOf(InvalidAccessTokenError);
  });

  it('reports an unavailable JWKS endpoint distinctly from invalid tokens', async () => {
    const token = await signToken();

    await expect(
      createVerifier('http://127.0.0.1:1/jwks').verifyAccessToken(token),
    ).rejects.toBeInstanceOf(OidcProviderUnavailableError);
  });
});
