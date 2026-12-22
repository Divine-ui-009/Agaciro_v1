import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';

export default function CustomerRoute({ children }: { children: ReactNode }) {
  const { user, authReady } = useAuth();
  if (!authReady) return <div className="grid min-h-screen place-items-center text-sm text-slate-500">Loading account…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'customer') return <Navigate to="/admin/dashboard" replace />;
  return children;
}

