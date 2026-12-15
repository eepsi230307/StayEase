
import { Link, useNavigate } from "react-router-dom";
import "./Navbar.css";

function Navbar() {
  const userRole = localStorage.getItem("user_role");
  const navigate = useNavigate();
  const isLoggedIn = Boolean(localStorage.getItem("access_token"));

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("user_role");
    navigate("/login");
  };

  return (
    <nav className="navbar">
      <Link to="/" className="navbar-brand">
        <span className="brand-mark">✦</span>

        <span className="brand-name">
          <span className="brand-stay">Stay</span>
          <span className="brand-ease">Ease</span>
        </span>
      </Link>

      <div className="nav-links">
        <Link to="/">Home</Link>
        <Link to="/hotels">Hotels</Link>

        {isLoggedIn && userRole === "user" && (
          <Link to="/customer-dashboard">
            Dashboard
          </Link>
        )}

        {isLoggedIn && (
          <>
            <Link to="/profile">My Profile</Link>
            <Link to="/my-bookings">My Bookings</Link>
            <Link to="/my-payment-history">My Payments</Link>
          </>
        )}

        {userRole === "admin" && (
          <Link to="/admin">Admin Dashboard</Link>
        )}

        {userRole === "hotel_admin" && (
          <Link to="/hotel-admin">Hotel Dashboard</Link>
        )}

        {!isLoggedIn ? (
          <>
            <Link to="/login" className="login-link">
              Login
            </Link>

            <Link to="/register" className="signup-link">
              Sign Up
            </Link>
          </>
        ) : (
          <button className="logout-btn" onClick={handleLogout}>
            Logout
          </button>
        )}
      </div>
    </nav>
  );
}

export default Navbar;
