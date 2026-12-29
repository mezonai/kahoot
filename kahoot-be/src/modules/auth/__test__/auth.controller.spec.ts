import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthController } from '../auth.controller';
import { MezonOAuthService } from '../mezon-oauth.service';

describe('AuthController', () => {
  const createController = (config: Record<string, string>) =>
    new AuthController(
      {} as any,
      new MezonOAuthService({
        get: (key: string) => config[key],
      } as unknown as ConfigService),
    );
  const query = { state: 's'.repeat(43), codeChallenge: 'c'.repeat(43) };

  it('builds the Mezon authorize url without the client secret', () => {
    const { url } = createController({
      MEZON_OAUTH_CLIENT_ID: 'client',
      MEZON_OAUTH_CLIENT_SECRET: 'top-secret',
      MEZON_OAUTH_REDIRECT_URI: 'https://app.test/login/callback',
    }).getMezonAuthorizeUrl(query);
    expect(url).toContain('https://oauth2.mezon.ai/oauth2/auth?');
    expect(new URL(url).searchParams.get('redirect_uri')).toBe(
      'https://app.test/login/callback',
    );
    expect(url).not.toContain('top-secret');
  });

  it('reports when login with Mezon is not configured', () => {
    expect(() => createController({}).getMezonAuthorizeUrl(query)).toThrow(
      ServiceUnavailableException,
    );
  });
});
