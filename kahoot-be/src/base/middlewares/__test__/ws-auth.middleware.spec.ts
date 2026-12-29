import { JwtService } from '@nestjs/jwt';
import { WSAuthMiddleware } from '../ws-auth.middleware';

const USER_ID = '11111111-1111-4111-8111-111111111111';

describe('WSAuthMiddleware', () => {
  const jwtService = new JwtService({ secret: 'jwt' });
  const connect = async (handshake: any) => {
    const client: any = { handshake: { headers: {}, auth: {}, ...handshake } };
    const next = jest.fn();
    const repository: any = { findOne: async () => ({ id: USER_ID }) };
    await WSAuthMiddleware(repository, jwtService)(client, next);
    return { client, next };
  };

  it.each(['auth', 'header'])('accepts a valid token from %s', async (from) => {
    const token = jwtService.sign({ userId: USER_ID });
    const { client, next } = await connect(
      from === 'auth'
        ? { auth: { token } }
        : { headers: { authorization: `Bearer ${token}` } },
    );
    expect(next.mock.calls).toEqual([[]]);
    expect(client.user.userId).toBe(USER_ID);
  });

  it('rejects a token signed with another secret', async () => {
    const token = new JwtService({ secret: 'x' }).sign({ userId: USER_ID });
    const { client, next } = await connect({ auth: { token } });
    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0]).toBeInstanceOf(Error);
    expect(client.user).toBeUndefined();
  });
});
