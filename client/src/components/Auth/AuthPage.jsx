import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { useGoogleLogin } from "@react-oauth/google";
import { Check, Circle, Eye, EyeOff } from "lucide-react";
import GoogleLogo from "../../assets/google.png";
import { API_URL, setToken } from "../../utils/auth";

function SmallSpinner() {
  return (
    <span
      className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white"
      aria-hidden="true"
    />
  );
}

function seeded(seed) {
  const x = Math.sin(seed * 91.7 + 13.1) * 43758.5453;
  return x - Math.floor(x);
}

function evaluatePassword(value) {
  let hasUpper = false;
  let hasLower = false;
  let hasDigit = false;
  let hasSymbol = false;

  for (const ch of value) {
    if (ch >= "A" && ch <= "Z") hasUpper = true;
    else if (ch >= "a" && ch <= "z") hasLower = true;
    else if (ch >= "0" && ch <= "9") hasDigit = true;
    else hasSymbol = true;
  }

  return {
    minLen: value.length >= 5,
    bothCases: hasUpper && hasLower,
    hasDigit,
    hasSymbol,
  };
}

export default function AuthPage({ defaultMode = "signin" }) {
  const navigate = useNavigate();
  const location = useLocation();

  const [isRegister, setIsRegister] = useState(
    () => defaultMode === "signup" || location.hash === "#register"
  );
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [note, setNote] = useState("");
  const [winWidth, setWinWidth] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth : 1024
  );

  useEffect(() => {
    setIsRegister(defaultMode === "signup" || location.hash === "#register");
    setNote("");
  }, [defaultMode, location.hash]);

  useEffect(() => {
    const onResize = () => setWinWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const decoMails = useMemo(() => {
    const count = Math.ceil(winWidth / 70);
    return Array.from({ length: count }, (_, i) => ({
      left: i * 70 - 30 + seeded(i * 3 + 1) * 30,
      bottom: seeded(i * 3 + 2) * 40 - 30,
      rotate: seeded(i * 3 + 3) * 40 - 20,
    }));
  }, [winWidth]);

  const rules = evaluatePassword(password);
  const passwordValid = rules.minLen && rules.bothCases && rules.hasDigit && rules.hasSymbol;

  const switchMode = () => {
    const next = !isRegister;
    setIsRegister(next);
    setNote("");
    navigate(next ? "/signup" : "/signin", { replace: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setNote("");

    if (isRegister) {
      if (!username.trim()) {
        setNote("Username is required.");
        return;
      }
      if (!email.trim()) {
        setNote("Email is required.");
        return;
      }
      if (!passwordValid) {
        setNote("Password doesn't meet all requirements.");
        return;
      }

      setSubmitting(true);
      try {
        const res = await fetch(`${API_URL}/api/auth/signup`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: username.trim(),
            email: email.trim(),
            password,
          }),
        });
        const data = await res.json();
        if (data.status === "ok") {
          toast.success("Account created! Please sign in.");
          setIsRegister(false);
          setPassword("");
          navigate("/signin", { replace: true });
        } else {
          const err = data.error || "Unable to create account.";
          setNote(err);
          toast.error(err);
        }
      } catch {
        setNote("Network error. Please try again.");
        toast.error("Network error. Please try again.");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!email.trim() || !password) {
      setNote("Email and password are required.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/signin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });
      const data = await res.json();
      if (data.status === "ok") {
        setToken(data.token, remember);
        toast.success("Login successful");
        navigate("/");
      } else {
        const err = data.error || "Invalid credentials.";
        setNote(err);
        toast.error(err);
      }
    } catch {
      setNote("Network error. Please try again.");
      toast.error("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSuccess = async (authRes) => {
    if (!authRes?.code) {
      toast.error("Google sign-in was cancelled.");
      return;
    }
    setSubmitting(true);
    setNote("");
    try {
      const encodedCode = encodeURIComponent(authRes.code);
      const response = await fetch(`${API_URL}/api/auth/google/${encodedCode}`, {
        method: "GET",
      });
      const data = await response.json();
      if (data.status === "ok") {
        setToken(data.token, true);
        toast.success(isRegister ? "Successfully registered." : "Login successful.");
        navigate("/");
      } else {
        const err = data.error || "Unable to sign in with Google.";
        setNote(err);
        toast.error(err);
      }
    } catch {
      setNote("Unable to access Google sign-in.");
      toast.error("Unable to access Google sign-in.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleError = () => {
    toast.error("Google sign-in failed. Please try again.");
  };

  const googleLogin = useGoogleLogin({
    onSuccess: handleGoogleSuccess,
    onError: handleGoogleError,
    flow: "auth-code",
  });

  return (
    <div className="am-wine-bg relative flex min-h-dvh flex-col items-center justify-center overflow-x-hidden px-6 pt-6 pb-[150px] text-[#3b1f28]">
      <Link
        to="/"
        className="font-script relative z-10 mt-0 mb-5 text-[44px] leading-none font-bold text-[#f5efe0] no-underline"
      >
        AnonMes
      </Link>

      <form className="am-paper-card w-full max-w-[380px] p-7" onSubmit={handleSubmit} noValidate>
        <h2 className="m-0 mb-6 text-center text-[20px] font-semibold tracking-[-0.2px] text-[#3b1f28]">
          {isRegister ? "Create your link" : "Welcome back"}
        </h2>

        {isRegister && (
          <input
            type="text"
            className="am-focus mb-3 h-11 w-full rounded-lg border border-[#cfc6ae] bg-white px-3.5 text-sm text-[#3b1f28] placeholder:text-[#8a6f6f]"
            placeholder="Username"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        )}

        <input
          type="email"
          className="am-focus mb-3 h-11 w-full rounded-lg border border-[#cfc6ae] bg-white px-3.5 text-sm text-[#3b1f28] placeholder:text-[#8a6f6f]"
          placeholder="Email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <div className="relative mb-3">
          <input
            type={showPassword ? "text" : "password"}
            className="am-focus h-11 w-full rounded-lg border border-[#cfc6ae] bg-white pr-11 pl-3.5 text-sm text-[#3b1f28] placeholder:text-[#8a6f6f]"
            placeholder="Password"
            autoComplete={isRegister ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="am-focus absolute top-1 right-1.5 flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-[#8a6f6f] hover:text-[#3b1f28]"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        {isRegister && password.length > 0 && (
          <div className="mb-3.5 grid grid-cols-2 gap-x-2 gap-y-1 text-xs text-[#6f5454]">
            <PasswordRule met={rules.minLen} label="5+ characters" />
            <PasswordRule met={rules.bothCases} label="Upper & lowercase" />
            <PasswordRule met={rules.hasDigit} label="One digit" />
            <PasswordRule met={rules.hasSymbol} label="One symbol" />
          </div>
        )}

        {!isRegister && (
          <label className="mb-3.5 flex cursor-pointer items-center gap-2 text-sm text-[#3b1f28]">
            <input
              type="checkbox"
              className="h-4 w-4 cursor-pointer accent-[#7f1d1d]"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
            />
            Remember me
          </label>
        )}

        <button type="submit" className="am-seal-btn mb-2.5" style={{ fontSize: 14 }} disabled={submitting}>
          {submitting ? <SmallSpinner /> : isRegister ? "Sign up" : "Sign in"}
        </button>

        <div className="my-2.5 flex items-center gap-2.5 text-[13px] text-[#8a6f6f] before:h-px before:flex-1 before:bg-[#e5ded0] before:content-[''] after:h-px after:flex-1 after:bg-[#e5ded0] after:content-['']">
          or
        </div>

        <button
          type="button"
          className="am-focus mb-3 flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border border-[#cfc6ae] bg-white text-sm font-semibold text-[#3b1f28] transition-colors hover:bg-[#f5efe0] disabled:cursor-not-allowed disabled:opacity-60"
          onClick={() => googleLogin()}
          disabled={submitting}
        >
          <img src={GoogleLogo} alt="" className="h-[18px] w-[18px] object-contain" />
          <span>Continue with Google</span>
        </button>

        <p className="m-0 text-center text-sm text-[#3b1f28]">
          <span>{isRegister ? "Already have an account?" : "New here?"}</span>{" "}
          <button
            type="button"
            className="am-focus cursor-pointer border-0 bg-transparent p-0 text-sm font-semibold text-[#7f1d1d]"
            onClick={switchMode}
          >
            {isRegister ? "Sign in" : "Create an account"}
          </button>
        </p>

        {note && (
          <p className="mt-2.5 mb-0 text-center text-xs font-medium text-[#7f1d1d]" role="status">
            {note}
          </p>
        )}
      </form>

      {decoMails.map((m, i) => (
        <div
          key={i}
          className="am-auth-mail"
          aria-hidden="true"
          style={{
            left: `${m.left}px`,
            bottom: `${m.bottom}px`,
            rotate: `${m.rotate}deg`,
          }}
        />
      ))}
    </div>
  );
}

function PasswordRule({ met, label }) {
  return (
    <span className={`flex items-center gap-1.5 ${met ? "text-emerald-700" : "text-[#8a6f6f]"}`}>
      {met ? (
        <Check size={12} strokeWidth={3} className="shrink-0" />
      ) : (
        <Circle size={12} className="shrink-0" />
      )}
      <span>{label}</span>
    </span>
  );
}
