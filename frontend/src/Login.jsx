
import { useState } from "react";
import axios from "axios";
import { useNavigate, Link } from "react-router-dom";
import "./Login.css";

function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (event) => {
    event.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      const response = await axios.post(
        (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000") + "/login",
        {
          email: email.trim(),
          password,
        }
      );

      const token = response.data.access_token;
      const role = response.data.role;

      if (!token || !role) {
        throw new Error(
          "Login response is missing access token or user role."
        );
      }

      // Save login details
      localStorage.setItem("access_token", token);
      localStorage.setItem("user_role", role);

      // Redirect according to user role
      if (role === "admin") {
        navigate("/admin", { replace: true });
      } else if (role === "hotel_admin") {
        navigate("/hotel-admin", { replace: true });
      } else if (role === "user") {
        navigate("/customer-dashboard", { replace: true });
      } else {
        localStorage.removeItem("access_token");
        localStorage.removeItem("user_role");
        setMessage("Invalid user role. Please contact support.");
      }

    } catch (error) {
      console.error("Login error:", error);

      setMessage(
        error.response?.data?.detail ||
        error.message ||
        "Unable to log in. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page">
      <Link to="/" className="login-brand" aria-label="StayEase home">
        <span className="login-brand-symbol">✦</span>
        <span className="login-brand-stay">Stay</span>
        <span className="login-brand-ease">Ease</span>
      </Link>

      <section className="login-card">
        <div className="login-card-heading">
          <span className="login-eyebrow">WELCOME BACK</span>
          <h1>Your next stay awaits.</h1>
          <p>Sign in to continue your StayEase journey.</p>
        </div>

        <form className="login-form" onSubmit={handleLogin}>
          <div className="login-field">
            <label htmlFor="login-email">Email address</label>

            <input
              id="login-email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>

          <div className="login-field">
            <div className="login-label-row">
              <label htmlFor="login-password">Password</label>
            </div>

            <div className="login-password-wrap">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />

              <button
                type="button"
                className="login-password-toggle"
                onClick={() =>
                  setShowPassword((previous) => !previous)
                }
                aria-label={
                  showPassword ? "Hide password" : "Show password"
                }
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          {message && (
            <p className="login-message" role="alert">
              {message}
            </p>
          )}

          <button
            className="login-submit"
            type="submit"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign In"}
            {!loading && <span aria-hidden="true">→</span>}
          </button>
        </form>

        <div className="login-divider">
          <span>YOUR JOURNEY STARTS HERE</span>
        </div>

        <p className="login-signup">
          New to StayEase?{" "}
          <Link to="/register">Create an account</Link>
        </p>
      </section>

      <p className="login-footer">
        ✦ &nbsp; COMFORT IN EVERY JOURNEY
      </p>
    </main>
  );
}

export default Login;
