import LoadingOverlay from "@/components/LoadingOverlay";
import { AuthContext } from "@/providers/ContextProvider/AuthProvider";
import { ROUTES } from "@/routes/routePath";
import { finishMezonLogin } from "@/utils/auth/mezonOAuth";
import { useContext, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";

const LoginCallbackPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { completeLogin } = useContext(AuthContext);
  const isHandled = useRef(false);

  useEffect(() => {
    // The code can only be exchanged once
    if (isHandled.current) return;
    isHandled.current = true;
    finishMezonLogin(searchParams)
      .then(({ token, returnPath }) => {
        completeLogin(token);
        navigate(returnPath, { replace: true });
      })
      .catch((error) => {
        console.error("Mezon login failed", error);
        toast.error("Mezon login failed. Please try again!", { toastId: "login-failed" });
        navigate(ROUTES.HOME, { replace: true });
      });
  }, [searchParams, completeLogin, navigate]);

  return <LoadingOverlay title={<span>Logging in with Mezon...</span>} />;
};

export default LoginCallbackPage;
