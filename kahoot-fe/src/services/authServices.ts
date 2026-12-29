import { IAppResponseBase } from "@/interfaces/appTypes";
import { IGetTokenDTO, IGetTokenResponse } from "@/interfaces/authTypes";
import axiosConfig from "@/utils/axios";

const getToken = async (getTokenData: IGetTokenDTO): Promise<IAppResponseBase<IGetTokenResponse>> => {
  return axiosConfig.post("/auth/get-token", getTokenData);
};

const getMezonLoginUrl = async (state: string, codeChallenge: string): Promise<IAppResponseBase<{ url: string }>> => {
  return axiosConfig.get("/auth/mezon/url", { params: { state, codeChallenge } });
};

const loginWithMezon = async (code: string, codeVerifier: string): Promise<IAppResponseBase<IGetTokenResponse>> => {
  return axiosConfig.post("/auth/mezon/login", { code, codeVerifier });
};

const authServices = {
  // add other functions here to export
  getToken,
  getMezonLoginUrl,
  loginWithMezon,
};
export default authServices;
