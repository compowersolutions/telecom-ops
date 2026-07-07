import { useEffect, type ReactNode } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useEnsureEmployeeRecord } from '../hooks/useEnsureEmployeeRecord';
import { pullAll } from '../db/sync';
import { Login } from '../pages/Login';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, user, loading } = useAuth();
  useEnsureEmployeeRecord(user);

  useEffect(() => {
    if (user) void pullAll();
  }, [user]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-mist-50 text-mist-500 text-sm">
        Loading…
      </div>
    );
  }

  if (!session) {
    return <Login />;
  }

  return <>{children}</>;
}
