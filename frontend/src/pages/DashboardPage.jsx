import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingBag,
  FileText,
  CreditCard,
  Scale,
  Clock,
  ArrowRight,
  Building2,
  Users,
} from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { hasPermission, roleLabel } from '../utils/permissions';
import { formatINR } from '../utils/currency';
import { formatDate } from '../utils/date';
import { StatusBadge } from '../components/StatusBadge';

export const DashboardPage = () => {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const canLoadDashboard = hasPermission(user, [
    'canViewReports',
    'canViewOrders',
    'canViewInvoices',
    'canViewPayments',
    'canViewTeam',
    'canManageTeam',
  ]);

  useEffect(() => {
    if (!canLoadDashboard) return;
    api
      .get('/reports/dashboard')
      .then((res) => setData(res.data.data))
      .catch((err) => setError(extractErrorMessage(err)));
  }, [canLoadDashboard]);

  const totals = data?.stats || {};
  const counts = {
    total: data?.stats?.totalOrders,
    pending: data?.stats?.pendingOrders,
  };
  const recentOrders = data?.recent?.orders || [];

  const steps = [
    {
      to: '/orders',
      show: hasPermission(user, ['canViewOrders', 'canPlaceOrders']),
      title: '1. Orders',
      hint: hasPermission(user, 'canPlaceOrders') ? 'Place or approve' : 'View orders',
      icon: ShoppingBag,
      value: counts.total ?? '—',
    },
    {
      to: '/invoices',
      show: hasPermission(user, 'canViewInvoices'),
      title: '2. Invoices',
      hint: 'From approved orders',
      icon: FileText,
      value: formatINR(totals.totalInvoiced || 0),
    },
    {
      to: '/payments',
      show: hasPermission(user, ['canViewPayments', 'canRecordPayments']),
      title: '3. Payments',
      hint: 'UPI · NEFT · Cheque · Cash',
      icon: CreditCard,
      value: formatINR(totals.totalCollected || 0),
    },
    {
      to: '/reconciliation',
      show: hasPermission(user, ['canViewPayments', 'canViewReports', 'canViewInvoices']),
      title: '4. Balance due',
      hint: 'What is still unpaid',
      icon: Scale,
      value: formatINR(totals.totalOutstanding || 0),
      warn: true,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Hello, {user?.name?.split(' ')[0]}</h1>
        <p className="text-sm text-slate-500 mt-1">
          {roleLabel(user?.role)}
          {user?.organization?.name ? ` · ${user.organization.name}` : ''}
        </p>
      </div>

      {user?.role === 'platform_admin' && (
        <Link to="/organizations" className="card p-4 flex items-center justify-between hover:border-navy-300">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-navy-50 text-navy-700">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <p className="font-semibold text-navy-900">Customers</p>
              <p className="text-xs text-slate-500">Create companies and assign their Customer Admin</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400" />
        </Link>
      )}

      {user?.role === 'customer_admin' && (
        <Link to="/team" className="card p-4 flex items-center justify-between hover:border-navy-300">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-orange-50 text-brand-orange">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <p className="font-semibold text-navy-900">Your team</p>
              <p className="text-xs text-slate-500">Add people and tick who can order, invoice, or record pay</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400" />
        </Link>
      )}

      {error && <div className="card p-4 text-sm text-rose-600">{error}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {steps
          .filter((s) => s.show)
          .map((s) => {
            const Icon = s.icon;
            return (
              <Link key={s.title} to={s.to} className="card p-4 hover:border-brand-orange/40">
                <div className="flex items-start justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{s.title}</p>
                  <Icon className={`w-4 h-4 ${s.warn ? 'text-brand-orange' : 'text-navy-600'}`} />
                </div>
                <p className={`mt-3 text-xl font-bold ${s.warn ? 'text-brand-orange' : 'text-navy-900'}`}>
                  {s.value}
                </p>
                <p className="text-xs text-slate-500 mt-1">{s.hint}</p>
              </Link>
            );
          })}
      </div>

      {counts.pending > 0 && hasPermission(user, 'canApproveOrders') && (
        <Link
          to="/orders?status=Pending"
          className="flex items-center gap-3 card p-4 border-orange-200 bg-orange-50/50"
        >
          <Clock className="w-5 h-5 text-brand-orange" />
          <p className="text-sm font-medium text-navy-900">
            {counts.pending} order{counts.pending === 1 ? '' : 's'} waiting for approval
          </p>
        </Link>
      )}

      {recentOrders.length > 0 && (
        <div className="card overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-navy-900">Latest orders</h2>
            <Link to="/orders" className="text-xs font-semibold text-navy-600 hover:underline">
              View all
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentOrders.slice(0, 6).map((o) => (
              <Link
                key={o._id}
                to={`/orders/${o._id}`}
                className="px-5 py-3 flex items-center justify-between hover:bg-slate-50"
              >
                <div>
                  <p className="text-sm font-semibold font-mono text-navy-800">{o.orderNumber}</p>
                  <p className="text-xs text-slate-500">
                    {o.createdBy?.name || o.organizationId?.name} · {formatDate(o.orderDate)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold">{formatINR(o.totalAmount)}</p>
                  <StatusBadge status={o.status} />
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
