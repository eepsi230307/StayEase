
import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";

import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import "./pages/Profile.css";

const API = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000");

function Profile() {
  const navigate = useNavigate();

  // Profile state
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  // Edit profile state
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [formMessage, setFormMessage] = useState("");
  const [formError, setFormError] = useState(false);

  // Change password state
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState(false);

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Fetch profile
  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = localStorage.getItem("access_token");

      if (!token) {
        navigate("/login", { replace: true });
        return;
      }

      const response = await axios.get(`${API}/profile`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setProfile(response.data);
      setName(response.data.name || "");
      setEmail(response.data.email || "");
    } catch (err) {
      if (
        err.response?.status === 401 ||
        err.response?.status === 403
      ) {
        localStorage.removeItem("access_token");
        localStorage.removeItem("user_role");
        navigate("/login", { replace: true });
        return;
      }

      setError(
        err.response?.data?.detail ||
          "Unable to load your profile. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  // Open edit profile
  const handleEdit = () => {
    setName(profile?.name || "");
    setEmail(profile?.email || "");
    setFormMessage("");
    setFormError(false);
    setEditing(true);
  };

  // Cancel profile editing
  const handleCancel = () => {
    setName(profile?.name || "");
    setEmail(profile?.email || "");
    setFormMessage("");
    setFormError(false);
    setEditing(false);
  };

  // Save profile
  const handleSave = async (event) => {
    event.preventDefault();

    setFormMessage("");
    setFormError(false);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setFormMessage("Name cannot be empty.");
      setFormError(true);
      return;
    }

    if (!trimmedEmail) {
      setFormMessage("Email address cannot be empty.");
      setFormError(true);
      return;
    }

    if (trimmedName.length > 100) {
      setFormMessage("Name cannot exceed 100 characters.");
      setFormError(true);
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormMessage("Please enter a valid email address.");
      setFormError(true);
      return;
    }

    const updates = {};

    if (trimmedName !== profile.name) {
      updates.name = trimmedName;
    }

    if (trimmedEmail.toLowerCase() !== profile.email.toLowerCase()) {
      updates.email = trimmedEmail;
    }

    if (Object.keys(updates).length === 0) {
      setFormMessage("No changes to save.");
      return;
    }

    const token = localStorage.getItem("access_token");

    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    setSaving(true);

    try {
      const response = await axios.patch(
        `${API}/profile`,
        updates,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setProfile(response.data);
      setName(response.data.name || "");
      setEmail(response.data.email || "");
      setFormMessage("Your profile has been updated successfully.");
      setFormError(false);
      setEditing(false);
    } catch (err) {
      if (
        err.response?.status === 401 ||
        err.response?.status === 403
      ) {
        localStorage.removeItem("access_token");
        localStorage.removeItem("user_role");
        navigate("/login", { replace: true });
        return;
      }

      const detail = err.response?.data?.detail;

      setFormMessage(
        typeof detail === "string"
          ? detail
          : "Unable to update your profile. Please try again."
      );
      setFormError(true);
    } finally {
      setSaving(false);
    }
  };

  // Clear password form
  const resetPasswordForm = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setShowConfirmPassword(false);
  };

  // Change password
  const handleChangePassword = async (event) => {
    event.preventDefault();

    setPasswordMessage("");
    setPasswordError(false);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordMessage("Please fill in all password fields.");
      setPasswordError(true);
      return;
    }

    if (newPassword.length < 8) {
      setPasswordMessage(
        "Your new password must contain at least 8 characters."
      );
      setPasswordError(true);
      return;
    }

    if (new TextEncoder().encode(newPassword).length > 72) {
      setPasswordMessage(
        "Your new password exceeds the 72-byte limit."
      );
      setPasswordError(true);
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordMessage(
        "New password and confirmation do not match."
      );
      setPasswordError(true);
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordMessage(
        "Your new password must be different from your current password."
      );
      setPasswordError(true);
      return;
    }

    const token = localStorage.getItem("access_token");

    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    setChangingPassword(true);

    try {
      const response = await axios.patch(
        `${API}/profile/change-password`,
        {
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: confirmPassword,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setPasswordMessage(
        response.data.message ||
          "Password changed successfully. Please log in again."
      );

      setPasswordError(false);
      resetPasswordForm();
      setShowPasswordForm(false);
    } catch (err) {
      if (
        err.response?.status === 401 ||
        err.response?.status === 403
      ) {
        localStorage.removeItem("access_token");
        localStorage.removeItem("user_role");
        navigate("/login", { replace: true });
        return;
      }

      const detail = err.response?.data?.detail;

      setPasswordMessage(
        typeof detail === "string"
          ? detail
          : "Unable to change your password. Please try again."
      );

      setPasswordError(true);
    } finally {
      setChangingPassword(false);
    }
  };

  const displayName =
    profile?.name || profile?.username || "StayEase Member";

  const displayEmail = profile?.email || "Email unavailable";

  const initials =
    displayName
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "S";

  return (
    <>
      <Navbar />

      <main className="profile-page">
        <section className="profile-hero">
          <span className="profile-eyebrow">
            YOUR STAYEASE ACCOUNT
          </span>

          <h1>My Profile</h1>

          <p>
            Your personal space to manage your details and account
            security.
          </p>

          <span className="profile-hero-star" aria-hidden="true">
            ✦
          </span>
        </section>

        <div className="profile-content">
          {loading && (
            <section className="profile-state-card" role="status">
              <span className="profile-loader" aria-hidden="true" />
              <h2>Loading your profile</h2>
              <p>
                Please wait while we retrieve your account information.
              </p>
            </section>
          )}

          {!loading && error && (
            <section className="profile-state-card" role="alert">
              <span className="profile-state-icon" aria-hidden="true">
                !
              </span>

              <h2>We couldn't load your profile</h2>
              <p>{error}</p>

              <button
                type="button"
                className="profile-primary-button"
                onClick={fetchProfile}
              >
                Try Again
              </button>
            </section>
          )}

          {!loading && !error && profile && (
            <>
              {/* Profile overview */}
              <section className="profile-card">
                <div className="profile-card-top">
                  <div
                    className="profile-avatar"
                    aria-label={`Initials: ${initials}`}
                  >
                    {initials}
                  </div>

                  <div className="profile-identity">
                    <span className="profile-card-kicker">
                      ACCOUNT OVERVIEW
                    </span>

                    <h2>{displayName}</h2>
                    <p>{displayEmail}</p>
                  </div>

                  <div className="profile-member-badge">
                    <span aria-hidden="true">✦</span> StayEase Member
                  </div>
                </div>

                <div className="profile-card-divider" />

                <div className="profile-section-heading">
                  <div>
                    <span className="profile-card-kicker">
                      YOUR DETAILS
                    </span>
                    <h3>Account Information</h3>
                  </div>

                  <span
                    className="profile-lock-icon"
                    aria-label="Protected account"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="4" y="10" width="16" height="11" rx="2" />
                      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                    </svg>
                  </span>
                </div>

                <div className="profile-details-grid">
                  <div className="profile-detail">
                    <span className="profile-detail-label">
                      FULL NAME
                    </span>
                    <p>{displayName}</p>
                  </div>

                  <div className="profile-detail">
                    <span className="profile-detail-label">
                      EMAIL ADDRESS
                    </span>
                    <p className="profile-email-value">
                      {displayEmail}
                    </p>
                  </div>
                </div>

                <div className="profile-card-actions">
                  <button
                    type="button"
                    className="profile-primary-button"
                    onClick={handleEdit}
                  >
                    Edit Profile <span aria-hidden="true">→</span>
                  </button>

                  <Link
                    to="/my-bookings"
                    className="profile-secondary-button"
                  >
                    View My Bookings
                  </Link>
                </div>
              </section>

              {/* Profile messages */}
              {formMessage && (
                <p
                  className={`profile-form-message ${
                    formError
                      ? "profile-form-error"
                      : "profile-form-success"
                  }`}
                  role={formError ? "alert" : "status"}
                >
                  {formMessage}
                </p>
              )}

              {/* Edit profile form */}
              {editing && (
                <section className="profile-edit-card">
                  <div className="profile-settings-heading">
                    <span className="profile-card-kicker">
                      PERSONAL DETAILS
                    </span>
                    <h2>Edit Profile</h2>
                    <p>Update your name and email address.</p>
                  </div>

                  <form
                    className="profile-edit-form"
                    onSubmit={handleSave}
                  >
                    <div className="profile-edit-field">
                      <label htmlFor="profile-name">Full name</label>
                      <input
                        id="profile-name"
                        type="text"
                        value={name}
                        onChange={(event) =>
                          setName(event.target.value)
                        }
                        maxLength={100}
                        autoComplete="name"
                        required
                      />
                    </div>

                    <div className="profile-edit-field">
                      <label htmlFor="profile-email">
                        Email address
                      </label>
                      <input
                        id="profile-email"
                        type="email"
                        value={email}
                        onChange={(event) =>
                          setEmail(event.target.value)
                        }
                        autoComplete="email"
                        required
                      />
                    </div>

                    <div className="profile-edit-actions">
                      <button
                        type="button"
                        className="profile-secondary-button"
                        onClick={handleCancel}
                        disabled={saving}
                      >
                        Cancel
                      </button>

                      <button
                        type="submit"
                        className="profile-primary-button"
                        disabled={saving}
                      >
                        {saving ? "Saving..." : "Save Changes"}
                      </button>
                    </div>
                  </form>
                </section>
              )}

              {/* Account settings */}
              <section className="profile-settings">
                <div className="profile-settings-heading">
                  <span className="profile-card-kicker">
                    ACCOUNT MANAGEMENT
                  </span>
                  <h2>Account Settings</h2>
                  <p>
                    Keep your personal information and account secure.
                  </p>
                </div>

                <div className="profile-settings-grid">
                  <article className="profile-setting-card">
                    <div
                      className="profile-setting-icon"
                      aria-hidden="true"
                    >
                      ✎
                    </div>

                    <div className="profile-setting-copy">
                      <h3>Personal Information</h3>
                      <p>Update your name and email address.</p>
                    </div>

                    <button
                      type="button"
                      className="profile-setting-link"
                      onClick={handleEdit}
                      aria-label="Edit personal information"
                    >
                      →
                    </button>
                  </article>

                  <article className="profile-setting-card">
                    <div
                      className="profile-setting-icon"
                      aria-hidden="true"
                    >
                      ♙
                    </div>

                    <div className="profile-setting-copy">
                      <h3>Password &amp; Security</h3>
                      <p>
                        Change your password and protect your account.
                      </p>
                    </div>

                    <button
                      type="button"
                      className="profile-setting-link"
                      onClick={() => {
                        setPasswordMessage("");
                        setPasswordError(false);
                        setShowPasswordForm((previous) => !previous);
                      }}
                      aria-label="Change password"
                    >
                      {showPasswordForm ? "×" : "→"}
                    </button>
                  </article>

                  <article className="profile-setting-card">
                    <div
                      className="profile-setting-icon"
                      aria-hidden="true"
                    >
                      ▦
                    </div>

                    <div className="profile-setting-copy">
                      <h3>My Reservations</h3>
                      <p>
                        Review your stays and manage your bookings.
                      </p>
                    </div>

                    <Link
                      to="/my-bookings"
                      className="profile-setting-link"
                      aria-label="View my reservations"
                    >
                      →
                    </Link>
                  </article>
                </div>
              </section>

              {/* Password status */}
              {passwordMessage && (
                <p
                  className={`profile-form-message ${
                    passwordError
                      ? "profile-form-error"
                      : "profile-form-success"
                  }`}
                  role={passwordError ? "alert" : "status"}
                >
                  {passwordMessage}
                </p>
              )}

              {/* Change password form */}
              {showPasswordForm && (
                <section className="profile-edit-card">
                  <div className="profile-settings-heading">
                    <span className="profile-card-kicker">
                      ACCOUNT SECURITY
                    </span>
                    <h2>Change Password</h2>
                    <p>
                      Choose a strong password to help keep your
                      account secure.
                    </p>
                  </div>

                  <form
                    className="profile-edit-form"
                    onSubmit={handleChangePassword}
                  >
                    <div className="profile-edit-field">
                      <label htmlFor="current-password">
                        Current password
                      </label>

                      <div className="password-input-wrapper">
                        <input
                          id="current-password"
                          type={
                            showCurrentPassword ? "text" : "password"
                          }
                          value={currentPassword}
                          onChange={(event) =>
                            setCurrentPassword(event.target.value)
                          }
                          autoComplete="current-password"
                          required
                        />

                        <button
                          type="button"
                          className="password-toggle"
                          onClick={() =>
                            setShowCurrentPassword((value) => !value)
                          }
                        >
                          {showCurrentPassword ? "Hide" : "Show"}
                        </button>
                      </div>
                    </div>

                    <div className="profile-edit-field">
                      <label htmlFor="new-password">
                        New password
                      </label>

                      <div className="password-input-wrapper">
                        <input
                          id="new-password"
                          type={showNewPassword ? "text" : "password"}
                          value={newPassword}
                          onChange={(event) =>
                            setNewPassword(event.target.value)
                          }
                          autoComplete="new-password"
                          minLength={8}
                          required
                        />

                        <button
                          type="button"
                          className="password-toggle"
                          onClick={() =>
                            setShowNewPassword((value) => !value)
                          }
                        >
                          {showNewPassword ? "Hide" : "Show"}
                        </button>
                      </div>

                      <small>
                        Use at least 8 characters. Maximum 72 bytes.
                      </small>
                    </div>

                    <div className="profile-edit-field">
                      <label htmlFor="confirm-password">
                        Confirm new password
                      </label>

                      <div className="password-input-wrapper">
                        <input
                          id="confirm-password"
                          type={
                            showConfirmPassword ? "text" : "password"
                          }
                          value={confirmPassword}
                          onChange={(event) =>
                            setConfirmPassword(event.target.value)
                          }
                          autoComplete="new-password"
                          minLength={8}
                          required
                        />

                        <button
                          type="button"
                          className="password-toggle"
                          onClick={() =>
                            setShowConfirmPassword((value) => !value)
                          }
                        >
                          {showConfirmPassword ? "Hide" : "Show"}
                        </button>
                      </div>
                    </div>

                    <div className="profile-edit-actions">
                      <button
                        type="button"
                        className="profile-secondary-button"
                        disabled={changingPassword}
                        onClick={() => {
                          setShowPasswordForm(false);
                          resetPasswordForm();
                          setPasswordMessage("");
                          setPasswordError(false);
                        }}
                      >
                        Cancel
                      </button>

                      <button
                        type="submit"
                        className="profile-primary-button"
                        disabled={changingPassword}
                      >
                        {changingPassword
                          ? "Updating..."
                          : "Update Password"}
                      </button>
                    </div>
                  </form>
                </section>
              )}
            </>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}

export default Profile;
