import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function LoadingScreen() {
  return (
    <div
      className="min-h-screen flex items-center justify-center text-[13px] font-mono-ref"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-subtle)' }}
    >
      Đang xác thực tài khoản...
    </div>
  );
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { loading, isAuthenticated } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!isAuthenticated) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export function RequireStaff({ children }: { children: ReactNode }) {
  const { loading, isAuthenticated, isStaff } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!isAuthenticated) return <Navigate to="/" replace />;
  if (!isStaff) return <Navigate to="/roadmap" replace />;
  return <>{children}</>;
}
