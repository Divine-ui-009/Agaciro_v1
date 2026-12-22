import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import type { JSX } from "react/jsx-dev-runtime";

type Props = {
  children: JSX.Element;
  role?: "admin" | "customer";
};

export default function ProtectedRoute({ children, 
  role 
}: Props) {
  const { user, authReady } = useAuth();

  if (!authReady) return null;

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (role && user.role !== role) {
    return <Navigate to="/" replace />;
  }

  return children;
}
