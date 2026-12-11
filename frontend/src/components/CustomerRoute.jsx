
import { Navigate } from "react-router-dom";

function CustomerRoute({ children }) {
  const token = localStorage.getItem("access_token");
  const role = localStorage.getItem("user_role");

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (role !== "user") {
    if (role === "admin") {
      return <Navigate to="/admin" replace />;
    }

    if (role === "hotel_admin") {
      return <Navigate to="/hotel-admin" replace />;
    }

    return <Navigate to="/" replace />;
  }

  return children;
}

export default CustomerRoute;
