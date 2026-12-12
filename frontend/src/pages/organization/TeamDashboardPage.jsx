import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingBag,
  FileText,
  CreditCard,
  Scale,
  BarChart3,
  Users,
  PlusCircle,
  ShieldCheck,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { hasPermission } from '../../utils/permissions';
import { StatCard } from '../../components/StatCard';
import { formatINR } from '../../utils/currency';

export const TeamDashboardPage = () => {
  const { user } = useAuth();
  const [data, setData] = useState(null);

  useEffect(() => {
    api
      .get('/reports/dashboard')
      .then((res) => setData(res.data.data))
      .catch(() => {});
  }, []);

  const stats = data?.stats || {};

  const modules = [
    {
      show: hasPermission(user, 'canViewOrders'),
      title: 'Orders',
      desc: 'Track order lifecycle and approvals',
      to: '/orders',
      icon: ShoppingBag,
      cta: 'Open Orders',
    },
    {
      show: hasPermission(user, 'canPlaceOrders'),
      title: 'Create New Order',
      desc: 'Submit itemized B2B fuel supply orders',
      to: '/orders/new',
      icon: PlusCircle,
      cta: 'Place Order',
    },
    {
      show: hasPermission(user, 'canViewInvoices'),
      title: 'Invoices',
      desc: 'Review itemized tax invoices & PDFs',
      to: '/invoices',
      icon: FileText,
      cta: 'View Invoices',
    },
    {
      show: hasPermission(user, 'canRecordPayments'),
      title: 'Record Payment',
      desc: 'Log UPI, NEFT, Cheque, or Cash settlements',
      to: '/payments/new',
      icon: CreditCard,
      cta: 'Record Payment',
    },
    {
      show: hasPermission(user, ['canViewPayments', 'canViewReports', 'canViewInvoices']),
      title: 'Reconciliation Ledger',
      desc: 'Ordered → Invoiced → Paid → Balance Due',
      to: '/reconciliation',
      icon: Scale,
      cta: 'Open Ledger',
    },
    {
      show: hasPermission(user, 'canViewReports'),
      title: 'Financial Reports',
      desc: 'Collections, aging & CSV exports',
      to: '/reports',
      icon: BarChart3,
      cta: 'View Reports',
    },
    {
      show: hasPermission(user, ['canViewTeam', 'canManageTeam']),
      title: 'Team Directory',
      desc: 'View organization members & roles',
      to: '/team',
      icon: Users,
      cta: 'View Team',
    },
  ].filter((m) => m.show);

  const grantedPermissions = Object.entries(user?.permissions || {})
    .filter(([, allowed]) => Boolean(allowed))
    .map(([key]) => key);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Welcome, {user?.name}</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Permission-scoped workspace for{' '}
          <span className="font-semibold text-slate-700">{user?.organization?.name}</span>
        </p>
      </div>

      {/* Permission-scoped KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {hasPermission(user, 'canViewOrders') && (
          <StatCard
            title="Organization Orders"
            value={stats.totalOrders ?? '—'}
            subtitle={`${stats.pendingOrders ?? 0} pending`}
            icon={ShoppingBag}
            tone="navy"
          />
        )}
        {hasPermission(user, 'canViewInvoices') && (
          <StatCard
            title="Total Invoiced"
            value={stats.totalInvoiced !== undefined ? formatINR(stats.totalInvoiced) : '—'}
            icon={FileText}
            tone="indigo"
          />
        )}
        {hasPermission(user, 'canViewPayments') && (
          <StatCard
            title="Total Collected"
            value={stats.totalCollected !== undefined ? formatINR(stats.totalCollected) : '—'}
            icon={CreditCard}
            tone="green"
          />
        )}
        {hasPermission(user, ['canViewPayments', 'canViewInvoices']) && (
          <StatCard
            title="Outstanding Balance"
            value={stats.totalOutstanding !== undefined ? formatINR(stats.totalOutstanding) : '—'}
            icon={Scale}
            tone="amber"
          />
        )}
      </div>

      {/* Authorized Modules */}
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 mb-3">
          Authorized Modules
        </h2>
        {modules.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center">
            <p className="text-sm font-medium text-slate-700">
              No operational permissions have been assigned to your account yet.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Please contact your Customer Admin to grant permissions.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {modules.map((mod) => {
              const Icon = mod.icon;
              return (
                <Link
                  key={mod.to}
                  to={mod.to}
                  className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:border-navy-300 hover:shadow transition-all flex flex-col justify-between"
                >
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-lg bg-navy-50 text-navy-700">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">{mod.title}</h3>
                      <p className="text-xs text-slate-500 mt-1">{mod.desc}</p>
                    </div>
                  </div>
                  <p className="mt-4 text-xs font-semibold text-navy-700">{mod.cta} →</p>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Active Permissions Summary */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center gap-2 mb-3">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <h3 className="text-sm font-semibold text-slate-900">Your Granted Permissions</h3>
        </div>
        <div className="flex flex-wrap gap-2">
          {grantedPermissions.length === 0 ? (
            <span className="text-xs text-slate-500">None</span>
          ) : (
            grantedPermissions.map((p) => (
              <span
                key={p}
                className="px-2.5 py-1 text-xs font-mono font-medium rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200"
              >
                {p}
              </span>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
