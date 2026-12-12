import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { getDefaultHomeRoute, hasPermission } from '../utils/permissions';

export const ProtectedRoute = ({ allowedRoles = null, requiredPermissions = null, children = null }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-brand-orange border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Signing you in…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getDefaultHomeRoute(user)} replace />;
  }

  if (requiredPermissions && !hasPermission(user, requiredPermissions)) {
    return (
      <div className="bg-white rounded-xl border border-rose-200 p-8 max-w-lg mx-auto mt-10 text-center">
        <h2 className="text-lg font-bold text-slate-900">Access Restricted</h2>
        <p className="text-sm text-slate-600 mt-2">
          You do not have the required organizational permissions to access this module. Contact your
          Customer Admin to request access.
        </p>
      </div>
    );
  }

  return children || <Outlet />;
};
