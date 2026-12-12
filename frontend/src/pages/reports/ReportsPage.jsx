import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Download, Wallet, AlertTriangle } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { hasPermission } from '../../utils/permissions';
import { StatCard } from '../../components/StatCard';
import { StatusBadge } from '../../components/StatusBadge';
import { formatINR } from '../../utils/currency';
import { formatDate } from '../../utils/date';

export const ReportsPage = () => {
  const { user } = useAuth();
  const canExport = hasPermission(user, 'canExportReports');

  const [collections, setCollections] = useState(null);
  const [outstanding, setOutstanding] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/reports/collections'), api.get('/reports/outstanding')])
      .then(([cRes, oRes]) => {
        setCollections(cRes.data.data);
        setOutstanding(oRes.data.data);
      })
      .catch((err) => toast.error(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const exportCsv = async (type) => {
    try {
      const res = await api.get(`/reports/export/${type}`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `madhav-oil-${type}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${type} CSV`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  if (loading) {
    return <div className="h-72 bg-white rounded-xl border border-slate-200 animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Financial Reports & Exports</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Collections breakdown, outstanding receivables, and permission-checked CSV exports.
          </p>
        </div>
        {canExport && (
          <div className="flex flex-wrap gap-2">
            {['orders', 'invoices', 'payments', 'reconciliation'].map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => exportCsv(type)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-200 bg-white hover:bg-slate-50 rounded-lg capitalize"
              >
                <Download className="w-3.5 h-3.5" /> {type} CSV
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Total Collections"
          value={formatINR(collections?.totalCollected || 0)}
          icon={Wallet}
          tone="green"
        />
        <StatCard
          title="Total Outstanding"
          value={formatINR(outstanding?.totalOutstanding || 0)}
          icon={AlertTriangle}
          tone="amber"
        />
        <StatCard
          title="Overdue Invoices"
          value={outstanding?.overdueInvoicesCount || 0}
          icon={AlertTriangle}
          tone="red"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Collections by Payment Mode */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">
            Collections by Payment Mode
          </h3>
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 text-left">Payment Mode</th>
                <th className="py-2 text-right">Transactions</th>
                <th className="py-2 text-right">Total Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(collections?.byMode || []).map((m) => (
                <tr key={m.paymentMode}>
                  <td className="py-2.5 font-semibold text-slate-900">{m.paymentMode}</td>
                  <td className="py-2.5 text-right">{m.transactionCount}</td>
                  <td className="py-2.5 text-right font-bold text-emerald-700">
                    {formatINR(m.totalAmount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Outstanding by Organization */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">
            Outstanding Summary by Organization
          </h3>
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 text-left">Organization</th>
                <th className="py-2 text-right">Open Invoices</th>
                <th className="py-2 text-right">Balance Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(outstanding?.byOrganization || []).map((o) => (
                <tr key={o.organizationId}>
                  <td className="py-2.5 font-semibold text-slate-900">{o.organizationName}</td>
                  <td className="py-2.5 text-right">
                    {o.invoiceCount} {o.overdueCount > 0 && `(${o.overdueCount} overdue)`}
                  </td>
                  <td className="py-2.5 text-right font-bold text-rose-600">
                    {formatINR(o.totalOutstanding)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Outstanding Invoices Detail */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">Open & Overdue Invoices</h3>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 text-left">Invoice #</th>
                <th className="py-2 text-left">Organization</th>
                <th className="py-2 text-left">Due Date</th>
                <th className="py-2 text-right">Total</th>
                <th className="py-2 text-right">Paid</th>
                <th className="py-2 text-right">Balance Due</th>
                <th className="py-2 text-left pl-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(outstanding?.invoices || []).map((inv) => (
                <tr key={inv._id}>
                  <td className="py-2.5 font-mono font-semibold">{inv.invoiceNumber}</td>
                  <td className="py-2.5">{inv.organizationId?.name}</td>
                  <td className="py-2.5">{formatDate(inv.dueDate)}</td>
                  <td className="py-2.5 text-right">{formatINR(inv.totalAmount)}</td>
                  <td className="py-2.5 text-right text-emerald-700">
                    {formatINR(inv.amountPaid)}
                  </td>
                  <td className="py-2.5 text-right font-bold text-rose-600">
                    {formatINR(inv.balanceDue)}
                  </td>
                  <td className="py-2.5 pl-4">
                    <StatusBadge status={inv.isOverdue ? 'Overdue' : inv.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
