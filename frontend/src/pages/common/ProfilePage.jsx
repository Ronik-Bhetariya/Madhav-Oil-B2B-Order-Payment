import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { SIMPLE_PERMISSIONS, roleLabel, simpleFromFlags } from '../../utils/permissions';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDateTime } from '../../utils/date';

export const ProfilePage = () => {
  const { user } = useAuth();
  const simple = simpleFromFlags(user?.permissions);

  return (
    <div className="max-w-xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-navy-900">Profile</h1>
        <Link to="/change-password" className="btn-primary">
          Change password
        </Link>
      </div>

      <div className="card p-6 space-y-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-navy-600 text-white flex items-center justify-center text-lg font-bold">
            {user?.name?.charAt(0)?.toUpperCase()}
          </div>
          <div>
            <p className="text-lg font-bold text-navy-900">{user?.name}</p>
            <p className="text-sm text-slate-500">{user?.email}</p>
            <div className="flex gap-2 mt-1">
              <span className="text-xs font-semibold text-brand-orange">{roleLabel(user?.role)}</span>
              <StatusBadge status={user?.isActive ? 'active' : 'inactive'} />
            </div>
          </div>
        </div>
        <p className="text-sm text-slate-600">Last sign-in: {formatDateTime(user?.lastLoginAt)}</p>
        {user?.organization && (
          <p className="text-sm">
            <span className="text-slate-500">Company:</span>{' '}
            <span className="font-semibold">{user.organization.name}</span>
          </p>
        )}
      </div>

      {user?.role === 'team_member' && (
        <div className="card p-6">
          <p className="text-sm font-semibold text-navy-900 mb-3">Your access</p>
          <ul className="space-y-2">
            {SIMPLE_PERMISSIONS.map((p) => (
              <li key={p.key} className="text-sm flex justify-between">
                <span>{p.label}</span>
                <span className={simple[p.key] ? 'text-emerald-600 font-semibold' : 'text-slate-400'}>
                  {simple[p.key] ? 'Yes' : 'No'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
