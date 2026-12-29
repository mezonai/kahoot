import Button from "@/components/Button";
import ButtonBack from "@/components/ButtonBack";
import { AuthContext } from "@/providers/ContextProvider/AuthProvider";
import { useContext, useState } from "react";
import { Outlet } from "react-router-dom";

/** Asks for login before entering the page, because the login redirect would discard unsaved work. */
const RequireLogin = () => {
  const { authState, login } = useContext(AuthContext);
  const isLoggedIn = !!authState.currentUser;
  // Once entered, keep the page mounted even if the session ends, so that the draft is not lost
  const [isEntered, setIsEntered] = useState(isLoggedIn);
  if (isLoggedIn && !isEntered) setIsEntered(true);

  if (isLoggedIn || isEntered) return <Outlet />;
  return (
    <div className="flex flex-col items-center gap-6 p-5 text-center font-coiny">
      <span className="text-xl">Please login before creating a game!</span>
      <div className="flex gap-3">
        <ButtonBack />
        <Button onClick={login} className="bg-[#6B00E7]">
          Login with Mezon
        </Button>
      </div>
    </div>
  );
};

export default RequireLogin;
