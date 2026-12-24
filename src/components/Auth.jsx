import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Orbit } from "lucide-react";

import { apiRequest } from "../utils/posts";

function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [handle, setHandle] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  const switchMode = () => {
    setIsLogin((previous) => !previous);
    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");

    if (!username.trim() || !password) {
      setError("Please fill in all required fields.");
      return;
    }

    if (!isLogin && (!name.trim() || !handle.trim())) {
      setError("Please enter your name and handle.");
      return;
    }

    try {
      setLoading(true);

      const cleanHandle = handle.trim();

      const body = isLogin
        ? { username: username.trim(), password }
        : {
            name: name.trim(),
            username: username.trim(),
            handle: cleanHandle.startsWith("@")
              ? cleanHandle
              : `@${cleanHandle}`,
            password,
          };

      const data = await apiRequest(`/auth/${isLogin ? "login" : "signup"}`, {
        method: "POST",
        body,
      });

      localStorage.setItem("xcloneUserId", data.user.id);

      // New accounts, and accounts that never finished onboarding, continue
      // with the onboarding wizard.
      const needsOnboarding = !isLogin || data.user.onboarded === false;

      navigate(needsOnboarding ? "/onboarding" : "/", { replace: true });
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-container">
        <Orbit size={40} />

        <h1>{isLogin ? "Sign in to X" : "Create your account"}</h1>

        <form onSubmit={handleSubmit}>
          {!isLogin && (
            <>
              <input
                type="text"
                placeholder="Name"
                value={name}
                maxLength={50}
                onChange={(event) => setName(event.target.value)}
              />

              <input
                type="text"
                placeholder="Handle (e.g. @nikunj)"
                value={handle}
                maxLength={21}
                onChange={(event) => setHandle(event.target.value)}
              />
            </>
          )}

          <input
            type="text"
            placeholder={isLogin ? "Username or handle" : "Username"}
            value={username}
            autoComplete="username"
            onChange={(event) => setUsername(event.target.value)}
          />

          <input
            type="password"
            placeholder="Password"
            value={password}
            autoComplete={isLogin ? "current-password" : "new-password"}
            onChange={(event) => setPassword(event.target.value)}
          />

          {error && <p className="error-message">{error}</p>}

          <button type="submit" disabled={loading}>
            {loading ? "Please wait..." : isLogin ? "Log in" : "Sign up"}
          </button>
        </form>

        <p>
          {isLogin ? "Don't have an account?" : "Already have an account?"}
          <button className="auth-switch" type="button" onClick={switchMode}>
            {isLogin ? "Sign up" : "Log in"}
          </button>
        </p>
      </div>
    </div>
  );
}

export default Auth;
