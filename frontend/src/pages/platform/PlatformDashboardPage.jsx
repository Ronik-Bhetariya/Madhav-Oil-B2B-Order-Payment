import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  Users,
  ShoppingBag,
  Clock,
  FileCheck2,
  IndianRupee,
  Wallet,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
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
import { formatDateTime } from '../../utils/date';

const PIE_COLORS = ['#1d3566', '#10b981', '#f59e0b', '#ef4444', '#6366f1'];

export const PlatformDashboardPage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const res = await api.get('/reports/dashboard');
        setData(res.data.data);
      } catch (err) {
        setError(extractErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-64 bg-slate-200 rounded" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div key={idx} className="h-28 bg-white rounded-xl border border-slate-200" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-xl border border-rose-200 p-8 text-center">
        <p className="text-sm font-semibold text-rose-700">{error}</p>
      </div>
    );
  }

  const { stats, charts, recent } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Platform Executive Dashboard</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Cross-tenant analytics, order throughput, invoicing, and payment collections.
          </p>
        </div>
        <Link
          to="/platform/organizations/new"
          className="px-4 py-2 bg-navy-800 hover:bg-navy-900 text-white text-sm font-semibold rounded-lg"
        >
          + New Organization
        </Link>
      </div>

      {/* 9 Required KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          title="Total Organizations"
          value={stats.totalOrganizations ?? 0}
          icon={Building2}
          tone="navy"
        />
        <StatCard
          title="Active Organizations"
          value={stats.activeOrganizations ?? 0}
          icon={CheckCircle2}
          tone="green"
        />
        <StatCard title="Total Users" value={stats.totalUsers ?? 0} icon={Users} tone="indigo" />
        <StatCard title="Total Orders" value={stats.totalOrders} icon={ShoppingBag} tone="navy" />
        <StatCard title="Pending Orders" value={stats.pendingOrders} icon={Clock} tone="amber" />
        <StatCard
          title="Approved Orders"
          value={stats.approvedOrders + stats.invoicedOrders}
          subtitle={`${stats.invoicedOrders} converted to invoices`}
          icon={FileCheck2}
          tone="green"
        />
        <StatCard
          title="Total Invoiced Amount"
          value={formatINR(stats.totalInvoiced)}
          icon={IndianRupee}
          tone="navy"
        />
        <StatCard
          title="Total Payments Collected"
          value={formatINR(stats.totalCollected)}
          icon={Wallet}
          tone="green"
        />
        <StatCard
          title="Total Outstanding Amount"
          value={formatINR(stats.totalOutstanding)}
          icon={AlertTriangle}
          tone="red"
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Order Value */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Monthly Order Value</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatINR(v)} />
                <Bar dataKey="orderValue" name="Order Value" fill="#1d3566" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Monthly Payment Collections */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Monthly Payment Collections</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={charts.monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatINR(v)} />
                <Line
                  type="monotone"
                  dataKey="collected"
                  name="Collected"
                  stroke="#10b981"
                  strokeWidth={3}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Organization-wise Revenue */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">
            Organization-wise Revenue (Invoiced vs Collected)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.organizationRevenue || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatINR(v)} />
                <Legend />
                <Bar dataKey="invoiced" name="Invoiced" fill="#1d3566" radius={[4, 4, 0, 0]} />
                <Bar dataKey="collected" name="Collected" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Outstanding Amount by Organization */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">
            Outstanding Amount by Organization
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.organizationRevenue || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatINR(v)} />
                <Bar dataKey="outstanding" name="Outstanding" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Order Status Distribution */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Order Status Distribution</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.orderStatusDistribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={82}
                  label={({ name, value }) => `${name} (${value})`}
                >
                  {charts.orderStatusDistribution.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Payment Mode Distribution */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Payment Mode Distribution</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.paymentModeDistribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={82}
                >
                  {charts.paymentModeDistribution.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => formatINR(v)} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Recently Created Organizations</h3>
            <Link to="/platform/organizations" className="text-xs font-medium text-navy-700 hover:underline">
              View All
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {(recent.organizations || []).map((org) => (
              <Link
                key={org._id}
                to={`/platform/organizations/${org._id}`}
                className="py-3 flex items-center justify-between hover:bg-slate-50 px-2 rounded-lg"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-800">{org.name}</p>
                  <p className="text-xs text-slate-500">
                    {org.organizationCode} • {org.contactPerson}
                  </p>
                </div>
                <StatusBadge status={org.status} />
              </Link>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Recent Orders</h3>
            <Link to="/orders" className="text-xs font-medium text-navy-700 hover:underline">
              View All
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recent.orders.map((ord) => (
              <Link
                key={ord._id}
                to={`/orders/${ord._id}`}
                className="py-3 flex items-center justify-between hover:bg-slate-50 px-2 rounded-lg"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-800">{ord.orderNumber}</p>
                  <p className="text-xs text-slate-500">{ord.organizationId?.name}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-slate-900">{formatINR(ord.totalAmount)}</p>
                  <StatusBadge status={ord.status} />
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Recent Payments</h3>
            <Link to="/payments" className="text-xs font-medium text-navy-700 hover:underline">
              View All
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recent.payments.map((pay) => (
              <div key={pay._id} className="py-3 flex items-center justify-between px-2">
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    {pay.paymentId} • {pay.paymentMode}
                  </p>
                  <p className="text-xs text-slate-500">
                    {pay.organizationId?.name} • Ref: {pay.referenceNumber}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-emerald-600">{formatINR(pay.amount)}</p>
                  <p className="text-[11px] text-slate-400">{pay.invoiceId?.invoiceNumber}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Recent Audit Activities</h3>
            <Link to="/audit-logs" className="text-xs font-medium text-navy-700 hover:underline">
              View All
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recent.audits.map((log) => (
              <div key={log._id} className="py-2.5 flex items-center justify-between px-2">
                <div>
                  <p className="text-xs font-semibold text-slate-800">{log.action}</p>
                  <p className="text-xs text-slate-500">
                    {log.userId?.name || 'System'} • {log.entityType}
                  </p>
                </div>
                <p className="text-[11px] text-slate-400">{formatDateTime(log.timestamp)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
