import { useEffect, useState } from "react";
import { BrowserRouter as Router, Route, Routes } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { Analytics } from "@vercel/analytics/react";
import "./index.css";
import SignIn from "./components/Auth/signin";
import SignUp from "./components/Auth/signup";
import AuthPage from "./components/Auth/AuthPage";
import Home from "./components/home";
import History from "./components/History";
import Landing from "./components/Landing";
import Message from "./components/message";
import NotFound from "./NotFoundPage";
import { getToken, subscribeAuthChange } from "./utils/auth";

function RootRoute() {
  const [hasToken, setHasToken] = useState(() => Boolean(getToken()));

  useEffect(() => {
    return subscribeAuthChange(() => setHasToken(Boolean(getToken())));
  }, []);

  return hasToken ? <Home /> : <Landing />;
}

export default function App() {
  return (
    <>
      <ToastContainer
        position="top-right"
        autoClose={3000}
        theme="dark"
        toastStyle={{
          background: "#241018",
          color: "#f5efe0",
          border: "1px solid #5a3540",
        }}
      />

      <GoogleOAuthProvider clientId={import.meta.env.VITE_APP_API_GOOGLE_CLIENT_ID || ""}>
        <Router>
          <Routes>
            <Route path="/" element={<RootRoute />} />
            <Route path="/inbox" element={<Home />} />
            <Route path="/history" element={<History />} />
            <Route path="/u/:token" element={<Message />} />
            <Route path="/signin" element={<SignIn />} />
            <Route path="/signup" element={<SignUp />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Router>
      </GoogleOAuthProvider>
      
      <Analytics />
    </>
  );
}
