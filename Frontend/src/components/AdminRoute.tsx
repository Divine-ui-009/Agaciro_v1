import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import type { JSX } from "react/jsx-dev-runtime";

function AdminRoute({ children }: { children: JSX.Element }) {
    const { user, authReady } = useAuth();

    if (!authReady) return null;

    if (!user) {
        return <Navigate to="/login" replace />;
    }
    if (user.role !== 'admin') {
        return <Navigate to="/" replace />;
    }
    return children;
}

export default AdminRoute;
