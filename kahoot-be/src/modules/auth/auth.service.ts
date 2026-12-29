import { SecurityOptions } from '@constants';
import { MezonHashUser } from '@modules/user/dto/socket-user.dto';
import { User } from '@modules/user/entities/user.entity';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { plainToInstance } from 'class-transformer';
import { Base64 } from 'js-base64';
import queryString from 'query-string';
import md5 from 'md5';
import { Hasher } from 'src/utils';
import { In, Repository } from 'typeorm';
import { HashData, MezonAuthDto } from './dto/mezon-auth.dto';
import { MezonOAuthLoginDto } from './dto/mezon-oauth.dto';
import { MezonOAuthService } from './mezon-oauth.service';
import { RefreshTokenService } from './refresh-token.service';
import { ResponseToken } from './types';
import { isJSON } from 'class-validator';

interface MezonProfile {
  id: string;
  username: string;
  email?: string;
  avatar?: string;
}

@Injectable()
export class AuthService {
  constructor(
    private jwtService: JwtService,
    @InjectRepository(User)
    private usersRepository: Repository<User>,
    private configService: ConfigService,
    private mezonOAuthService: MezonOAuthService,
    private refreshTokenService: RefreshTokenService,
  ) {}

  async getAccessTokenAsync(authDto: MezonAuthDto) {
    const { hashData } = authDto;
    const rawHashData = Base64.decode(hashData);
    const mezonEventData: any = queryString.parse(rawHashData, {
      sort: false,
    });

    const { hash, ...hashParams } = mezonEventData as HashData;
    if (!hash || !isJSON(hashParams?.user)) {
      throw new UnauthorizedException({
        message: 'You are not in mezon mini-app, please check and try again',
      });
    }

    const mezonUser = JSON.parse(hashParams.user) as MezonHashUser;
    // Mezon ids exceed Number.MAX_SAFE_INTEGER: read the original digits
    const mezonUserId =
      [...hashParams.user.matchAll(/"id"\s*:\s*"?(\d+)/g)]
        .map((match) => match[1])
        .find((id) => Number(id) === Number(mezonUser.id)) ??
      String(mezonUser.id);
    const hashParamsString = rawHashData.split('&hash=')[0];
    const botToken = this.configService.getOrThrow('MEZON_APP_SECRET');

    const hashedBotToken = md5(botToken);
    const secretKey = Hasher.HMAC_SHA256(hashedBotToken, 'WebAppData');
    const hashedData = Hasher.HEX(
      Hasher.HMAC_SHA256(secretKey, hashParamsString),
    );
    if (hashedData !== hash) {
      throw new UnauthorizedException({
        message:
          'You are not authorized with Mezon, please login and try again',
      });
    }

    return this.login({
      id: mezonUserId,
      username: mezonUser.username,
      email: mezonUser.email,
      avatar: mezonUser.avatar_url,
    });
  }

  async loginWithMezonOAuth({ code, codeVerifier }: MezonOAuthLoginDto) {
    const mezonUser = await this.mezonOAuthService.getUserInfo(
      code,
      codeVerifier,
    );
    return this.login({
      id: String(mezonUser.user_id),
      username: mezonUser.username,
      email: mezonUser.email,
      avatar: mezonUser.avatar,
    });
  }

  async refreshToken(refreshToken: string) {
    const userId = await this.refreshTokenService.getUserId(refreshToken);
    const user =
      userId && (await this.usersRepository.findOne({ where: { id: userId } }));
    if (!user) {
      throw new UnauthorizedException({
        message: 'Your session has expired, please login again',
      });
    }
    // Retire the old token last, so a failure here does not end the session
    const session = await this.buildSession(user);
    await this.refreshTokenService.retire(refreshToken);
    return session;
  }

  private async login(profile: MezonProfile) {
    return this.buildSession(await this.findOrCreateUser(profile));
  }

  private async findOrCreateUser({
    id,
    username,
    email,
    avatar,
  }: MezonProfile) {
    // Ids above 2^53 used to be rounded by JSON.parse before being stored
    const roundedId = String(Number(id));
    const users = await this.usersRepository.find({
      where: [{ mezonUserId: In([id, roundedId]) }, { userName: username }],
    });
    const user =
      users.find((item) => item.mezonUserId === id) ??
      users.find((item) => item.mezonUserId === roundedId) ??
      users[0];
    if (!user) {
      return this.usersRepository.save(
        this.usersRepository.create({
          mezonUserId: id,
          userName: username,
          // The email column is unique: an empty string would conflict
          email: email || undefined,
          avatar,
        }),
      );
    }
    const changes: Partial<User> = {};
    if (user.mezonUserId !== id && user.mezonUserId === roundedId) {
      changes.mezonUserId = id;
    }
    // Refreshed tokens are built from the stored user
    if (avatar && user.avatar !== avatar) changes.avatar = avatar;
    if (Object.keys(changes).length) {
      await this.usersRepository.update({ id: user.id }, changes);
    }
    return { ...user, ...changes };
  }

  private async buildSession(user: User) {
    const token = await this.buildToken(user);
    const refreshToken = await this.refreshTokenService.issue(user.id);
    return plainToInstance(
      ResponseToken,
      { ...user, ...token, refreshToken, userId: user.id },
      { excludeExtraneousValues: true },
    );
  }

  async buildToken(userInfo: User) {
    const accessToken = await this.jwtService.signAsync(
      {
        userId: userInfo.id,
        mezonUserId: userInfo.mezonUserId,
        email: userInfo.email,
        userName: userInfo.userName,
        avatar: userInfo?.avatar,
      },
      {
        expiresIn: SecurityOptions.JWT_EXPIRATION_TIME,
      },
    );
    return { accessToken };
  }
}
