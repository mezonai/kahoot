import ENV from "@/constants/Environment";
import { IAppResponseBase } from "@/interfaces/appTypes";
import { ICurrentUser, IGetTokenResponse } from "@/interfaces/authTypes";
import axios, { HttpStatusCode } from "axios";
import { Base64 } from "js-base64";
import { getFromLocalStorage, removeFromLocalStorage, setToLocalStorage } from "../localStorage";

export const ACCESS_TOKEN_KEY = "accessToken";
const REFRESH_TOKEN_KEY = "refreshToken";
/** Fired when the session is rejected and cannot be refreshed. */
export const UNAUTHORIZED_EVENT = "auth:unauthorized";
/** Refresh a little early so the token does not expire while a request is in flight. */
const EXPIRY_MARGIN = 60 * 1000;

type TokenPayload = Omit<ICurrentUser, "accessToken"> & { exp: number };

const decodeToken = (accessToken: string): TokenPayload | null => {
  try {
    const payload = JSON.parse(Base64.decode(accessToken.split(".")[1]));
    return payload.userId ? payload : null;
  } catch {
    return null;
  }
};

const isUsable = (accessToken: string) => {
  const payload = decodeToken(accessToken);
  return !!payload && payload.exp * 1000 - EXPIRY_MARGIN > Date.now();
};

export const saveSession = (token: IGetTokenResponse) => {
  if (token.refreshToken) {
    setToLocalStorage(REFRESH_TOKEN_KEY, token.refreshToken);
  } else {
    removeFromLocalStorage(REFRESH_TOKEN_KEY);
  }
  // Written last: other tabs listen to this key
  setToLocalStorage(ACCESS_TOKEN_KEY, token.accessToken);
};

export const clearSession = () => {
  removeFromLocalStorage(ACCESS_TOKEN_KEY);
  removeFromLocalStorage(REFRESH_TOKEN_KEY);
};

/** Rebuild the current user from the stored tokens, dropping them when they can no longer be used. */
export const restoreSession = (): ICurrentUser | undefined => {
  const accessToken = getFromLocalStorage(ACCESS_TOKEN_KEY);
  if (!accessToken) return undefined;
  const payload = decodeToken(accessToken);
  if (!payload || (!isUsable(accessToken) && !getFromLocalStorage(REFRESH_TOKEN_KEY))) {
    clearSession();
    return undefined;
  }
  return {
    userId: payload.userId,
    mezonUserId: payload.mezonUserId,
    userName: payload.userName,
    avatar: payload.avatar,
    email: payload.email,
    accessToken,
  };
};

const requestNewToken = async (staleToken: string | null): Promise<string | null> => {
  // Another request or tab may have refreshed or logged in while this one was waiting
  const storedToken = getFromLocalStorage(ACCESS_TOKEN_KEY);
  if (storedToken && storedToken !== staleToken && isUsable(storedToken)) return storedToken;

  const refreshToken = getFromLocalStorage(REFRESH_TOKEN_KEY);
  if (!refreshToken) {
    clearSession();
    return null;
  }
  try {
    // Plain axios: the shared instance would try to refresh again
    const response = await axios.post<IAppResponseBase<IGetTokenResponse>>(`${ENV.BACKEND_URL}/v1/auth/refresh`, {
      refreshToken,
    });
    // A login that finished in the meantime wins
    if (getFromLocalStorage(REFRESH_TOKEN_KEY) === refreshToken) saveSession(response.data.data);
    return getFromLocalStorage(ACCESS_TOKEN_KEY);
  } catch (error) {
    // Keep the session on network or server errors, it may still be valid
    if (!axios.isAxiosError(error) || error.response?.status !== HttpStatusCode.Unauthorized) throw error;
    if (getFromLocalStorage(REFRESH_TOKEN_KEY) !== refreshToken) return getFromLocalStorage(ACCESS_TOKEN_KEY);
    clearSession();
    return null;
  }
};

let pendingRefresh: Promise<string | null> | null = null;

/** Replace `staleToken`, sharing one request between all callers and, where supported, all tabs. */
export const refreshSession = (staleToken: string | null): Promise<string | null> => {
  pendingRefresh ??= (
    navigator.locks
      ? navigator.locks.request("refresh-session", () => requestNewToken(staleToken))
      : requestNewToken(staleToken)
  ).finally(() => {
    pendingRefresh = null;
  });
  return pendingRefresh;
};

/** The stored access token, refreshed first when it is about to expire. Null when not logged in. */
export const getValidAccessToken = async (): Promise<string | null> => {
  const accessToken = getFromLocalStorage(ACCESS_TOKEN_KEY);
  if (!accessToken || isUsable(accessToken)) return accessToken;
  return refreshSession(accessToken);
};
