import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingBag,
  Clock,
  FileCheck2,
  IndianRupee,
  Wallet,
  AlertTriangle,
  Users,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import api, { extractErrorMessage } from '../../services/api';
import { StatCard } from '../../components/StatCard';
import { StatusBadge } from '../../components/StatusBadge';
import { formatCompactINR, formatINR } from '../../utils/currency';
import { formatDate } from '../../utils/date';

const COLORS = ['#1d3566', '#10b981', '#f59e0b', '#ef4444'];

export const OrganizationDashboardPage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api
      .get('/reports/dashboard')
      .then((res) => setData(res.data.data))
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="h-72 bg-white rounded-xl border border-slate-200 animate-pulse" />;
  }
  if (error) {
    return <div className="p-6 bg-white rounded-xl border border-rose-200 text-rose-700">{error}</div>;
  }

  const { stats, charts, recent } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Organization Financial Dashboard</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time orders, invoicing approvals, payments, and team activity.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/orders/new"
            className="px-4 py-2 bg-navy-800 hover:bg-navy-900 text-white text-sm font-semibold rounded-lg"
          >
            + Place Order
          </Link>
          <Link
            to="/team/new"
            className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold rounded-lg"
          >
            + Add Team Member
          </Link>
        </div>
      </div>

      {/* 6 Required KPI Cards + Team Members */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard title="Total Orders" value={stats.totalOrders} icon={ShoppingBag} tone="navy" />
        <StatCard
          title="Pending Orders"
          value={stats.pendingOrders}
          subtitle={`${stats.pendingInvoiceApprovals || 0} invoices pending approval`}
          icon={Clock}
          tone="amber"
        />
        <StatCard
          title="Approved Orders"
          value={stats.approvedOrders + stats.invoicedOrders}
          subtitle={`${stats.approvedOrders} ready for invoicing`}
          icon={FileCheck2}
          tone="green"
        />
        <StatCard
          title="Total Invoiced"
          value={formatINR(stats.totalInvoiced)}
          icon={IndianRupee}
          tone="navy"
        />
        <StatCard
          title="Total Collected"
          value={formatINR(stats.totalCollected)}
          icon={Wallet}
          tone="green"
        />
        <StatCard
          title="Outstanding Balance"
          value={formatINR(stats.totalOutstanding)}
          subtitle={`${stats.teamMembersCount || 0} team users in org`}
          icon={AlertTriangle}
          tone="red"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">
            Monthly Order Value vs Payment Collections
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatINR(v)} />
                <Legend />
                <Bar dataKey="orderValue" name="Order Value" fill="#1d3566" radius={[4, 4, 0, 0]} />
                <Bar dataKey="collected" name="Collected" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Order Status Breakdown</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.orderStatusDistribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label={({ name, value }) => `${name} (${value})`}
                >
                  {charts.orderStatusDistribution.map((_, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900">Pending Order Approvals</h3>
            <Link to="/orders?status=Pending" className="text-xs text-navy-700 hover:underline">
              Review All
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {(recent.pendingApprovals || []).length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No orders awaiting approval.</p>
            ) : (
              recent.pendingApprovals.map((o) => (
                <Link
                  key={o._id}
                  to={`/orders/${o._id}`}
                  className="py-2.5 flex items-center justify-between hover:bg-slate-50 px-2 rounded"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{o.orderNumber}</p>
                    <p className="text-xs text-slate-500">By {o.createdBy?.name}</p>
                  </div>
                  <p className="text-sm font-bold text-amber-700">{formatINR(o.totalAmount)}</p>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900">Recent Orders</h3>
            <Link to="/orders" className="text-xs text-navy-700 hover:underline">
              View All
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recent.orders.map((o) => (
              <Link
                key={o._id}
                to={`/orders/${o._id}`}
                className="py-2.5 flex items-center justify-between hover:bg-slate-50 px-2 rounded"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-800">{o.orderNumber}</p>
                  <p className="text-xs text-slate-500">{formatDate(o.orderDate)}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold">{formatINR(o.totalAmount)}</p>
                  <StatusBadge status={o.status} />
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900">Recent Payments</h3>
            <Link to="/payments" className="text-xs text-navy-700 hover:underline">
              View All
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recent.payments.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No payments recorded yet.</p>
            ) : (
              recent.payments.map((p) => (
                <div key={p._id} className="py-2.5 flex items-center justify-between px-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      {p.paymentId} • {p.paymentMode}
                    </p>
                    <p className="text-xs text-slate-500">{p.referenceNumber}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-emerald-600">{formatINR(p.amount)}</p>
                    <p className="text-[11px] text-slate-400">{p.invoiceId?.invoiceNumber}</p>
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Users className="w-3.5 h-3.5" /> {stats.teamMembersCount || 0} Organization Members
            </span>
            <Link to="/team/permissions" className="text-navy-700 font-medium hover:underline">
              Manage Permissions
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
