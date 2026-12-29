import { ApiResponseType } from '@base/decorators/response-swagger.decorator';
import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { MezonAuthDto } from './dto/mezon-auth.dto';
import {
  MezonOAuthLoginDto,
  MezonOAuthUrlDto,
  RefreshTokenDto,
} from './dto/mezon-oauth.dto';
import { MezonOAuthService } from './mezon-oauth.service';
import { ResponseToken } from './types';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly mezonOAuthService: MezonOAuthService,
  ) {}
  @ApiResponseType(ResponseToken)
  @Post('get-token')
  async getAccessToken(@Body() authDto: MezonAuthDto) {
    return await this.authService.getAccessTokenAsync(authDto);
  }

  @Get('mezon/url')
  getMezonAuthorizeUrl(@Query() query: MezonOAuthUrlDto) {
    return { url: this.mezonOAuthService.getAuthorizeUrl(query) };
  }

  @ApiResponseType(ResponseToken)
  @Post('mezon/login')
  async loginWithMezon(@Body() loginDto: MezonOAuthLoginDto) {
    return await this.authService.loginWithMezonOAuth(loginDto);
  }

  @ApiResponseType(ResponseToken)
  @Post('refresh')
  async refreshToken(@Body() { refreshToken }: RefreshTokenDto) {
    return await this.authService.refreshToken(refreshToken);
  }
}
