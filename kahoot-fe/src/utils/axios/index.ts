import ENV from "@/constants/Environment";
import axios, { HttpStatusCode, InternalAxiosRequestConfig } from "axios";
import { getValidAccessToken, refreshSession, UNAUTHORIZED_EVENT } from "../auth/session";
const baseURL = ENV.BACKEND_URL;

type RequestConfig = InternalAxiosRequestConfig & { sentToken?: string | null; isRetry?: boolean };

const axiosConfig = axios.create({
  baseURL: `${baseURL}/v1`,
  headers: {
    "Content-Type": "application/json",
    "Bypass-Tunnel-Reminder": "true",
    "ngrok-skip-browser-warning": "true",
  },
  withCredentials: true,
});

// Login requests carry their own credentials
const isAuthRequest = (config?: InternalAxiosRequestConfig) => !!config?.url?.startsWith("/auth/");

axiosConfig.interceptors.request.use(async (config: RequestConfig) => {
  if (isAuthRequest(config)) return config;
  config.sentToken = await getValidAccessToken();
  if (config.sentToken) {
    config.headers.Authorization = `Bearer ${config.sentToken}`;
  }
  return config;
});

axiosConfig.interceptors.response.use(
  (response) => {
    return response.data;
  },
  async (error) => {
    const config: RequestConfig | undefined = error.config;
    if (error.response?.status === HttpStatusCode.Unauthorized && config && !isAuthRequest(config)) {
      if (!config.isRetry && (await refreshSession(config.sentToken ?? null))) {
        return axiosConfig({ ...config, isRetry: true } as RequestConfig);
      }
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    return await Promise.reject(error);
  }
);
export default axiosConfig;
