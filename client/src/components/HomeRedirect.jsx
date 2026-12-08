import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { getHomePath } from "../utils/roleHome.js";

export default function HomeRedirect() {
  const { user, loading } = useAuth();

  if (loading) return null;

  return <Navigate to={user ? getHomePath(user.role) : "/login"} replace />;
}
