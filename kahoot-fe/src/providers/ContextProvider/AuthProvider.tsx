import ENV from "@/constants/Environment";
import { AppActionType } from "@/interfaces/appTypes";
import { ICurrentUser, IGetTokenDTO, IGetTokenResponse } from "@/interfaces/authTypes";
import authServices from "@/services/authServices";
import AuthActions, { AUTH_TYPE } from "@/stores/authStore/authAction";
import AuthReducer, { AuthState, initAuthState } from "@/stores/authStore/authReducer";
import { startMezonLogin } from "@/utils/auth/mezonOAuth";
import { ACCESS_TOKEN_KEY, restoreSession, saveSession, UNAUTHORIZED_EVENT } from "@/utils/auth/session";
import { Base64 } from "js-base64";
import React, { Dispatch, createContext, useCallback, useEffect, useReducer, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";

type AuthDispatch = Dispatch<AppActionType<AUTH_TYPE>>;

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext<{ authState: AuthState; authDispatch: AuthDispatch; login: () => void; completeLogin: (token: IGetTokenResponse) => void }>({
  authState: initAuthState,
  authDispatch: () => {},
  login: () => {},
  completeLogin: () => {},
});

const openMezonLogin = async () => {
  try {
    await startMezonLogin();
  } catch (error) {
    console.error("Cannot start Mezon login", error);
    toast.error(
      <span>
        Login is not available right now. You can also open Quizz from its app channel in{" "}
        <a href={`https://${ENV.MEZON_URL}`} target="_blank" rel="noreferrer" className="underline font-bold">
          Mezon
        </a>
        .
      </span>,
      { toastId: "login-unavailable", autoClose: 10000 }
    );
  }
};

const showLoginRequired = () => {
  toast.info(
    <span>
      You are not logged in.{" "}
      <button type="button" onClick={openMezonLogin} className="underline font-bold">
        Login with Mezon
      </button>
    </span>,
    { toastId: "login-required", autoClose: 10000 }
  );
};

const AuthProvider = ({ children }: { children: React.ReactNode }): JSX.Element => {
  const [searchParams] = useSearchParams();
  // Signed user data that Mezon appends to the app url when it opens a channel app
  const miniAppData = searchParams.get("data");
  const [authState, authDispatch] = useReducer(AuthReducer, initAuthState, (state) => ({
    ...state,
    // Data from Mezon wins over the stored session: it may belong to another account
    currentUser: miniAppData ? undefined : restoreSession(),
  }));
  const isLoggingIn = useRef(false);
  const isLoggedIn = !!authState.currentUser;

  const completeLogin = useCallback((token: IGetTokenResponse) => {
    saveSession(token);
    const currentUser: ICurrentUser = {
      userId: token.userId,
      mezonUserId: token.mezonUserId,
      userName: token.userName,
      avatar: token.avatar,
      accessToken: token.accessToken,
      email: token.email,
    };
    authDispatch(AuthActions.changeCurrentUser(currentUser));
  }, []);

  const loginWithMezonData = useCallback(async (data: string) => {
    if (isLoggingIn.current) return;
    isLoggingIn.current = true;
    try {
      const getTokenData: IGetTokenDTO = { hashData: Base64.encode(data) };
      const { data: token } = await authServices.getToken(getTokenData);
      completeLogin(token);
    } catch (error) {
      console.error("Mezon login failed", error);
      authDispatch(AuthActions.changeCurrentUser(restoreSession()));
      toast.error("Mezon login failed. Please reopen the app from Mezon and try again!", { toastId: "login-failed" });
    } finally {
      isLoggingIn.current = false;
    }
  }, [completeLogin]);

  useEffect(() => {
    if (miniAppData) {
      loginWithMezonData(miniAppData);
    }
  }, [miniAppData, loginWithMezonData]);

  useEffect(() => {
    const handleUnauthorized = () => {
      // Requests sent before the auto login completes are expected to fail
      if (isLoggingIn.current) return;
      authDispatch(AuthActions.changeCurrentUser(undefined));
      showLoginRequired();
    };
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
  }, []);

  // Pick up a login from another tab or from a window opened by Mezon, so unsaved work in this tab can still be saved
  useEffect(() => {
    if (isLoggedIn) return;
    const handleStorage = (event: StorageEvent) => {
      if (event.key === ACCESS_TOKEN_KEY && event.newValue) {
        authDispatch(AuthActions.changeCurrentUser(restoreSession()));
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [isLoggedIn]);

  return <AuthContext.Provider value={{ authState, authDispatch, login: openMezonLogin, completeLogin }}>{children}</AuthContext.Provider>;
};

export default AuthProvider;
