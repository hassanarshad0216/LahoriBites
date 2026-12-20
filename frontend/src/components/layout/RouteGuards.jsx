import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import LoadingState from "../ui/LoadingState.jsx";

export function ProtectedRoute({ role }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <LoadingState label="Checking session..." />
      </div>
    );
  }
  if (!user) {
    return <Navigate to={role === "admin" ? "/admin/login" : "/login"} replace />;
  }
  if (role && user.role !== role) {
    return <Navigate to={user.role === "admin" ? "/admin/dashboard" : "/customer/home"} replace />;
  }
  if (user.role === "customer" && user.status !== "approved") {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <LoadingState label="Loading..." />
      </div>
    );
  }
  if (!user) return <Outlet />;
  return <Navigate to={user.role === "admin" ? "/admin/dashboard" : "/customer/home"} replace />;
}
