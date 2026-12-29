import { ROUTES } from "@/routes/routePath";
import authServices from "@/services/authServices";
import { Base64 } from "js-base64";

const PENDING_LOGIN_KEY = "mezonLogin";

const randomString = () => Base64.fromUint8Array(crypto.getRandomValues(new Uint8Array(32)), true);

/** Current page, without the Mezon mini app data: it would log in again with the old account. */
const getReturnPath = () => {
  const params = new URLSearchParams(window.location.search);
  params.delete("data");
  const search = params.toString();
  return window.location.pathname + (search ? `?${search}` : "");
};

/** Redirect to the Mezon login page. */
export const startMezonLogin = async () => {
  const state = randomString();
  const codeVerifier = randomString();
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(codeVerifier));
  const codeChallenge = Base64.fromUint8Array(new Uint8Array(hash), true);
  const { data } = await authServices.getMezonLoginUrl(state, codeChallenge);
  sessionStorage.setItem(PENDING_LOGIN_KEY, JSON.stringify({ state, codeVerifier, returnPath: getReturnPath() }));
  window.location.assign(data.url);
};

/** Exchange the code Mezon sent to the callback page. Each login attempt can only be used once. */
export const finishMezonLogin = async (params: URLSearchParams) => {
  const pendingLogin = JSON.parse(sessionStorage.getItem(PENDING_LOGIN_KEY) ?? "null");
  sessionStorage.removeItem(PENDING_LOGIN_KEY);
  const code = params.get("code");
  if (!code || !pendingLogin || pendingLogin.state !== params.get("state")) {
    throw new Error(params.get("error_description") ?? "Invalid login response");
  }
  const { data: token } = await authServices.loginWithMezon(code, pendingLogin.codeVerifier);
  return { token, returnPath: (pendingLogin.returnPath as string) || ROUTES.HOME };
};
