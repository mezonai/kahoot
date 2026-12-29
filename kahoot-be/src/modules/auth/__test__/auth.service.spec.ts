import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Base64 } from 'js-base64';
import md5 from 'md5';
import { Hasher } from 'src/utils';
import { AuthService } from '../auth.service';
import { RefreshTokenService } from '../refresh-token.service';

const MEZON_ID = '1840678901234567890';
const ROUNDED_ID = String(Number(MEZON_ID));

const signMiniAppData = (user: string, secret = 'BOT_SECRET') => {
  const params = `query_id=q&user=${encodeURIComponent(user)}&auth_date=1&signature=s`;
  const key = Hasher.HMAC_SHA256(md5(secret), 'WebAppData');
  const hash = Hasher.HEX(Hasher.HMAC_SHA256(key, params));
  return Base64.encode(`${params}&hash=${hash}`);
};

describe('AuthService', () => {
  let users: any[];
  let store: Map<string, { value: string; ttl: number }>;
  let service: AuthService;
  const jwtService = new JwtService({ secret: 'jwt' });
  const oauth = { getUserInfo: jest.fn() };

  beforeEach(() => {
    users = [];
    store = new Map();
    const repository = {
      find: async ({ where: [{ mezonUserId }, { userName }] }) =>
        users.filter(
          (user) =>
            mezonUserId.value.includes(user.mezonUserId) ||
            user.userName === userName,
        ),
      findOne: async ({ where }) => users.find(({ id }) => id === where.id),
      create: (user) => user,
      save: async (user) => {
        const saved = { id: `user-${users.length + 1}`, ...user };
        users.push(saved);
        return saved;
      },
      update: async ({ id }, data) =>
        Object.assign(
          users.find((user) => user.id === id),
          data,
        ),
    };
    const redis = {
      get: async (key) => store.get(key)?.value ?? null,
      set: async (key, value, _, ttl) => store.set(key, { value, ttl }),
    };
    service = new AuthService(
      jwtService,
      repository as any,
      { getOrThrow: () => 'BOT_SECRET' } as any,
      oauth as any,
      new RefreshTokenService(redis as any),
    );
  });

  const miniAppLogin = (user = `{"id":${MEZON_ID},"username":"dai"}`) =>
    service.getAccessTokenAsync({ hashData: signMiniAppData(user) });
  const oauthLogin = (user = {}) => {
    oauth.getUserInfo.mockResolvedValue({
      user_id: MEZON_ID,
      username: 'dai',
      email: '',
      ...user,
    });
    return service.loginWithMezonOAuth({ code: 'c', codeVerifier: 'v' });
  };

  it('keeps every digit of the mezon id from the mini app', async () => {
    expect((await miniAppLogin()).mezonUserId).toBe(MEZON_ID);
  });

  it('rejects mini app data signed with another secret', async () => {
    const hashData = signMiniAppData('{"id":1,"username":"dai"}', 'OTHER');
    await expect(service.getAccessTokenAsync({ hashData })).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('uses the same account for both login methods', async () => {
    const miniApp = await miniAppLogin();
    const web = await oauthLogin({ username: 'renamed' });
    expect(web.userId).toBe(miniApp.userId);
    expect(users).toHaveLength(1);
  });

  it('finds and repairs accounts stored with a rounded id', async () => {
    users.push({ id: 'old', mezonUserId: ROUNDED_ID, userName: 'dai' });
    expect((await oauthLogin({ username: 'renamed' })).userId).toBe('old');
    expect(users[0].mezonUserId).toBe(MEZON_ID);
  });

  it('does not store an empty email', async () => {
    await oauthLogin();
    expect(users[0].email).toBeUndefined();
  });

  it('refreshes the session and rotates the refresh token', async () => {
    const first = await oauthLogin();
    const second = await service.refreshToken(first.refreshToken);
    expect(second.userId).toBe(first.userId);
    expect(second.refreshToken).not.toBe(first.refreshToken);
    expect(jwtService.verify(second.accessToken).userId).toBe(first.userId);
    const ttls = [...store.values()].map(({ ttl }) => ttl);
    expect(ttls).toEqual([60, 60 * 60 * 24 * 30]);
  });

  it('keeps the old refresh token when issuing a new one fails', async () => {
    const { refreshToken } = await oauthLogin();
    const issue = jest
      .spyOn(RefreshTokenService.prototype, 'issue')
      .mockRejectedValueOnce(new Error('redis down'));
    await expect(service.refreshToken(refreshToken)).rejects.toThrow('redis');
    issue.mockRestore();
    expect([...store.values()][0].ttl).toBe(60 * 60 * 24 * 30);
    await expect(service.refreshToken(refreshToken)).resolves.toBeDefined();
  });

  it('keeps the latest avatar after a refresh', async () => {
    await oauthLogin({ avatar: 'old.png' });
    const { refreshToken } = await oauthLogin({ avatar: 'new.png' });
    const session = await service.refreshToken(refreshToken);
    expect(session.avatar).toBe('new.png');
    expect(jwtService.verify(session.accessToken).avatar).toBe('new.png');
  });

  it('never stores the refresh token in plain text', async () => {
    const { refreshToken } = await oauthLogin();
    expect(JSON.stringify([...store])).not.toContain(refreshToken);
  });

  it('rejects unknown refresh tokens and access tokens', async () => {
    const { accessToken } = await oauthLogin();
    for (const token of ['unknown', accessToken]) {
      await expect(service.refreshToken(token)).rejects.toThrow(
        UnauthorizedException,
      );
    }
  });
});
