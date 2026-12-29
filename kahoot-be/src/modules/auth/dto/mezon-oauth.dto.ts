import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class MezonOAuthUrlDto {
  @ApiProperty({ description: 'Random CSRF token, at least 32 characters' })
  @Matches(/^[\w-]{32,128}$/)
  state: string;

  @ApiProperty({ description: 'PKCE S256 code challenge' })
  @Matches(/^[\w-]{43}$/)
  codeChallenge: string;
}

export class MezonOAuthLoginDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  code: string;

  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  codeVerifier: string;
}

export class RefreshTokenDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  refreshToken: string;
}
