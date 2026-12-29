import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { MezonOAuthUrlDto } from './dto/mezon-oauth.dto';

export interface MezonUserInfo {
  user_id: string;
  username: string;
  email?: string;
  avatar?: string;
}

const REQUEST_TIMEOUT = 10_000;

/** See https://mezon.ai/docs/developer/oauth2/authorization-code-flow */
@Injectable()
export class MezonOAuthService {
  private readonly logger = new Logger(MezonOAuthService.name);

  constructor(private configService: ConfigService) {}

  private getConfig() {
    const clientId = this.configService.get('MEZON_OAUTH_CLIENT_ID');
    const clientSecret = this.configService.get('MEZON_OAUTH_CLIENT_SECRET');
    const redirectUri = this.configService.get('MEZON_OAUTH_REDIRECT_URI');
    if (!clientId || !clientSecret || !redirectUri) {
      throw new ServiceUnavailableException({
        message: 'Login with Mezon is not configured',
      });
    }
    const baseUrl =
      this.configService.get('MEZON_OAUTH_URL') || 'https://oauth2.mezon.ai';
    return { clientId, clientSecret, redirectUri, baseUrl };
  }

  getAuthorizeUrl({ state, codeChallenge }: MezonOAuthUrlDto) {
    const { clientId, redirectUri, baseUrl } = this.getConfig();
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid',
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });
    return `${baseUrl}/oauth2/auth?${params.toString()}`;
  }

  async getUserInfo(code: string, codeVerifier: string) {
    const { clientId, clientSecret, redirectUri, baseUrl } = this.getConfig();
    try {
      const { data: token } = await axios.post(
        `${baseUrl}/oauth2/token`,
        new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirectUri,
          client_id: clientId,
          client_secret: clientSecret,
          code_verifier: codeVerifier,
        }),
        { timeout: REQUEST_TIMEOUT },
      );
      const { data: userInfo } = await axios.get<MezonUserInfo>(
        `${baseUrl}/userinfo`,
        {
          timeout: REQUEST_TIMEOUT,
          headers: { Authorization: `Bearer ${token.access_token}` },
        },
      );
      if (!userInfo?.user_id || !userInfo?.username) {
        throw new BadGatewayException({
          message: 'Mezon did not return the user information',
        });
      }
      return userInfo;
    } catch (error) {
      if (!axios.isAxiosError(error)) throw error;
      // Never log the request itself: it contains the client secret
      this.logger.warn(
        `Mezon OAuth failed: ${error.response?.status ?? error.code} ${JSON.stringify(error.response?.data ?? '')}`,
      );
      if (error.response?.status >= 400 && error.response?.status < 500) {
        throw new UnauthorizedException({
          message: 'Mezon login failed, please try again',
        });
      }
      throw new BadGatewayException({ message: 'Cannot connect to Mezon' });
    }
  }
}
