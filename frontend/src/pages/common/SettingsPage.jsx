import { Link } from 'react-router-dom';
import { KeyRound, Bell, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

export const SettingsPage = () => {
  const { user } = useAuth();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Portal Settings</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Manage security credentials, notification preferences, and tenant configuration.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-lg bg-navy-50 text-navy-700">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Account Password & Sessions</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Rotate your password and invalidate prior refresh tokens.
              </p>
            </div>
          </div>
          <Link
            to="/change-password"
            className="px-4 py-2 text-xs font-semibold bg-navy-800 text-white rounded-lg hover:bg-navy-900 shrink-0"
          >
            Change Password
          </Link>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-700">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">WhatsApp Cloud API & Simulator</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Notifications automatically use Meta WhatsApp Cloud API when server tokens are set,
                or fallback to the local simulator without blocking transactions.
              </p>
            </div>
          </div>
          <Link
            to="/notifications"
            className="px-4 py-2 text-xs font-semibold border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 shrink-0"
          >
            View Logs
          </Link>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-start gap-3">
          <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-700">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Tenant Isolation & Security</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Active Role: <span className="font-semibold">{user?.role}</span> • Organization ID:{' '}
              <span className="font-mono">{user?.organizationId || 'Platform Global'}</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
