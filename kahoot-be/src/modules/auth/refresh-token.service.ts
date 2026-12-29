import { BaseCacheService } from '@base/modules/cache/redis.cache.service';
import { CACHES } from '@constants';
import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';

interface RefreshTokenData {
  userId: string;
  rotated?: boolean;
}

@Injectable()
export class RefreshTokenService extends BaseCacheService {
  // Only a hash is stored, so a Redis leak does not expose usable tokens
  private getKey(token: string) {
    const hash = createHash('sha256').update(token).digest('hex');
    return CACHES.REFRESH_TOKEN.getKey(hash);
  }

  async issue(userId: string) {
    const token = randomBytes(32).toString('base64url');
    const data: RefreshTokenData = { userId };
    await this.setCache(
      this.getKey(token),
      data,
      CACHES.REFRESH_TOKEN.exprieTime,
    );
    return token;
  }

  /** The token owner, or null if the token is not valid. */
  async getUserId(token: string): Promise<string | null> {
    const data: RefreshTokenData | null = await this.getCache(
      this.getKey(token),
    );
    return data?.userId ?? null;
  }

  /** Invalidate a replaced token, call it only once the new one is issued. */
  async retire(token: string) {
    const key = this.getKey(token);
    const data: RefreshTokenData | null = await this.getCache(key);
    // Keep the first deadline when the token is used again
    if (!data || data.rotated) return;
    // Short grace period: the client may retry after losing the response
    await this.setCache(
      key,
      { ...data, rotated: true },
      CACHES.REFRESH_TOKEN.graceTime,
    );
  }
}
