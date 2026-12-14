
import { useState } from "react";
import axios from "axios";
import { useNavigate, Link } from "react-router-dom";
import "./Register.css";

function Register() {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleRegister = async (event) => {
    event.preventDefault();
    setMessage("");
    setIsError(false);

    if (password !== confirmPassword) {
      setMessage("Passwords do not match. Please check again.");
      setIsError(true);
      return;
    }

    setLoading(true);

    try {
      await axios.post((import.meta.env.VITE_API_URL || "http://127.0.0.1:8000") + "/signup", {
        name: name.trim(),
        email: email.trim(),
        password,
      });

      setMessage("Account created successfully! Redirecting to login...");
      setIsError(false);

      setTimeout(() => {
        navigate("/login");
      }, 1200);
    } catch (error) {
      const detail = error.response?.data?.detail;
      const errorText = Array.isArray(detail)
        ? detail.map((item) => item.msg).join(" ")
        : typeof detail === "string"
          ? detail
          : "Registration failed. Please try again.";

      setMessage(errorText);
      setIsError(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="register-page">
      <Link to="/" className="register-brand" aria-label="StayEase home">
        <span className="register-brand-symbol">✦</span>
        <span className="register-brand-stay">Stay</span>
        <span className="register-brand-ease">Ease</span>
      </Link>

      <section className="register-card">
        <div className="register-card-heading">
          <span className="register-eyebrow">BECOME A MEMBER</span>
          <h1>Make yourself at home.</h1>
          <p>Create your account and discover stays worth remembering.</p>
        </div>

        <form className="register-form" onSubmit={handleRegister}>
          <div className="register-field">
            <label htmlFor="register-name">Full name</label>
            <input
              id="register-name"
              type="text"
              placeholder="Enter your full name"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={100}
              required
            />
          </div>

          <div className="register-field">
            <label htmlFor="register-email">Email address</label>
            <input
              id="register-email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>

          <div className="register-field">
            <label htmlFor="register-password">Create password</label>
            <div className="register-password-wrap">
              <input
                id="register-password"
                type={showPassword ? "text" : "password"}
                placeholder="Create a password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              <button
                type="button"
                className="register-password-toggle"
                onClick={() => setShowPassword((previous) => !previous)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <div className="register-field">
            <label htmlFor="register-confirm-password">Confirm password</label>
            <div className="register-password-wrap">
              <input
                id="register-confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Enter your password again"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
              />
              <button
                type="button"
                className="register-password-toggle"
                onClick={() =>
                  setShowConfirmPassword((previous) => !previous)
                }
                aria-label={
                  showConfirmPassword ? "Hide password" : "Show password"
                }
              >
                {showConfirmPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          {message && (
            <p
              className={`register-message ${
                isError ? "register-message-error" : "register-message-success"
              }`}
              role={isError ? "alert" : "status"}
            >
              {message}
            </p>
          )}

          <button
            className="register-submit"
            type="submit"
            disabled={loading}
          >
            {loading ? "Creating account..." : "Create My Account"}
            {!loading && <span aria-hidden="true">→</span>}
          </button>
        </form>

        <div className="register-divider">
          <span>YOUR NEXT CHAPTER BEGINS HERE</span>
        </div>

        <p className="register-login">
          Already a member? <Link to="/login">Sign in</Link>
        </p>
      </section>

      <p className="register-footer">
        ✦ &nbsp; COMFORT IN EVERY JOURNEY
      </p>
    </main>
  );
}

export default Register;
