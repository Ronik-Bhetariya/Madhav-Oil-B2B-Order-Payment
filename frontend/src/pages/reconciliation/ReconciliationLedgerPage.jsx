import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Download, ArrowRight, Eye } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { hasPermission } from '../../utils/permissions';
import { DataTable } from '../../components/DataTable';
import { FilterBar } from '../../components/FilterBar';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';
import { formatINR } from '../../utils/currency';
import { formatDate } from '../../utils/date';

export const ReconciliationLedgerPage = () => {
  const { user } = useAuth();
  const canExport = hasPermission(user, 'canExportReports');

  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({
    totalOrdered: 0,
    totalInvoiced: 0,
    totalPaid: 0,
    totalBalanceDue: 0,
    unpaidCount: 0,
    partiallyPaidCount: 0,
    paidCount: 0,
  });
  const [orgs, setOrgs] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState(null);

  const [search, setSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [paymentMode, setPaymentMode] = useState('');
  const [orgFilter, setOrgFilter] = useState('');
  const [recordedBy, setRecordedBy] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const [detailModal, setDetailModal] = useState(null);

  useEffect(() => {
    if (user?.role === 'platform_admin') {
      api.get('/organizations', { params: { limit: 100 } }).then((r) => setOrgs(r.data.data || [])).catch(() => {});
    }
    if (hasPermission(user, ['canViewTeam', 'canManageTeam'])) {
      api.get('/users', { params: { limit: 100 } }).then((r) => setUsers(r.data.data || [])).catch(() => {});
    }
  }, [user]);

  const fetchLedger = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/reconciliation', {
        params: {
          page,
          limit: 10,
          search: search || undefined,
          paymentStatus: paymentStatus || undefined,
          paymentMode: paymentMode || undefined,
          organizationId: orgFilter || undefined,
          recordedBy: recordedBy || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        },
      });
      setRows(res.data.data.rows || []);
      setSummary(res.data.data.summary || {});
      setPagination(res.data.meta);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, paymentStatus, paymentMode, orgFilter, recordedBy, startDate, endDate]);

  useEffect(() => {
    fetchLedger();
  }, [fetchLedger]);

  const handleExportCsv = async () => {
    try {
      const res = await api.get('/reports/export/reconciliation', {
        params: {
          organizationId: orgFilter || undefined,
          search: search || undefined,
          paymentStatus: paymentStatus || undefined,
          paymentMode: paymentMode || undefined,
          recordedBy: recordedBy || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'madhav-oil-reconciliation-ledger.csv';
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Reconciliation Ledger CSV exported');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const columns = [
    {
      key: 'invoiceNumber',
      label: 'Invoice #',
      render: (r) => (
        <Link
          to={`/invoices/${r.invoiceId}`}
          onClick={(e) => e.stopPropagation()}
          className="font-mono font-semibold text-navy-800 hover:underline"
        >
          {r.invoiceNumber}
        </Link>
      ),
    },
    {
      key: 'orderNumber',
      label: 'Order ID',
      render: (r) =>
        r.orderId ? (
          <Link
            to={`/orders/${r.orderId}`}
            onClick={(e) => e.stopPropagation()}
            className="font-mono text-xs text-slate-700 hover:underline"
          >
            {r.orderNumber}
          </Link>
        ) : (
          '—'
        ),
    },
    ...(user?.role === 'platform_admin'
      ? [
          {
            key: 'organization',
            label: 'Organization',
            render: (r) => <span className="font-medium">{r.organization?.name || '—'}</span>,
          },
        ]
      : []),
    {
      key: 'dates',
      label: 'Order / Invoice Date',
      render: (r) => (
        <div className="text-xs">
          <p className="text-slate-600">Ord: {formatDate(r.orderDate)}</p>
          <p className="text-slate-800 font-medium">Inv: {formatDate(r.invoiceDate)}</p>
        </div>
      ),
    },
    {
      key: 'orderedAmount',
      label: 'Ordered',
      render: (r) => <span>{formatINR(r.orderedAmount)}</span>,
    },
    {
      key: 'invoicedAmount',
      label: 'Invoiced',
      render: (r) => <span className="font-semibold">{formatINR(r.invoicedAmount)}</span>,
    },
    {
      key: 'totalPaid',
      label: 'Total Paid',
      render: (r) => <span className="font-bold text-emerald-700">{formatINR(r.totalPaid)}</span>,
    },
    {
      key: 'balanceDue',
      label: 'Balance Due',
      render: (r) => (
        <span className={`font-bold ${r.balanceDue > 0 ? 'text-rose-600' : 'text-slate-500'}`}>
          {formatINR(r.balanceDue)}
        </span>
      ),
    },
    {
      key: 'paymentStatus',
      label: 'Payment Status',
      render: (r) => <StatusBadge status={r.paymentStatus} />,
    },
    {
      key: 'recordedBy',
      label: 'Recorded By',
      render: (r) => (
        <span className="text-xs text-slate-600">
          {r.recordedByNames?.length ? r.recordedByNames.join(', ') : '—'}
        </span>
      ),
    },
    {
      key: 'inspect',
      label: '',
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setDetailModal(r);
          }}
          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-100"
        >
          <Eye className="w-3.5 h-3.5" /> Breakdown
        </button>
      ),
    },
  ];

  const filters = [
    {
      key: 'paymentStatus',
      label: 'Payment Status',
      value: paymentStatus,
      onChange: (v) => {
        setPaymentStatus(v);
        setPage(1);
      },
      options: [
        { value: 'Unpaid', label: 'Unpaid' },
        { value: 'Partially Paid', label: 'Partially Paid' },
        { value: 'Paid', label: 'Paid' },
      ],
    },
    {
      key: 'paymentMode',
      label: 'Payment Mode',
      value: paymentMode,
      onChange: (v) => {
        setPaymentMode(v);
        setPage(1);
      },
      options: [
        { value: 'UPI', label: 'UPI' },
        { value: 'NEFT', label: 'NEFT' },
        { value: 'Cheque', label: 'Cheque' },
        { value: 'Cash', label: 'Cash' },
      ],
    },
  ];

  if (user?.role === 'platform_admin' && orgs.length > 0) {
    filters.push({
      key: 'org',
      label: 'Organization',
      value: orgFilter,
      onChange: (v) => {
        setOrgFilter(v);
        setPage(1);
      },
      options: orgs.map((o) => ({ value: o._id, label: o.name })),
    });
  }

  if (users.length > 0) {
    filters.push({
      key: 'recordedBy',
      label: 'Recorded By',
      value: recordedBy,
      onChange: (v) => {
        setRecordedBy(v);
        setPage(1);
      },
      options: users.map((u) => ({ value: u._id, label: u.name })),
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Ledger</h1>
          <p className="text-sm text-slate-500 mt-0.5">Ordered → Invoiced → Paid → Balance due</p>
        </div>
        {canExport && (
          <button
            type="button"
            onClick={handleExportCsv}
            className="btn-ghost"
          >
            <Download className="w-4 h-4" /> Export Ledger CSV
          </button>
        )}
      </div>

      {/* Visual Pipeline: ORDERED -> INVOICED -> PAID -> BALANCE DUE */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
          Financial Settlement Pipeline
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-center">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">1. Ordered</p>
              <p className="text-xl font-bold text-slate-900 mt-1">
                {formatINR(summary.totalOrdered)}
              </p>
            </div>
            <ArrowRight className="w-5 h-5 text-slate-400 hidden lg:block" />
          </div>

          <div className="p-4 rounded-xl bg-navy-50 border border-navy-200 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-navy-700">2. Invoiced</p>
              <p className="text-xl font-bold text-navy-900 mt-1">
                {formatINR(summary.totalInvoiced)}
              </p>
            </div>
            <ArrowRight className="w-5 h-5 text-navy-400 hidden lg:block" />
          </div>

          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-emerald-700">3. Total Paid</p>
              <p className="text-xl font-bold text-emerald-800 mt-1">
                {formatINR(summary.totalPaid)}
              </p>
              <p className="text-[11px] text-emerald-700 mt-0.5">
                {summary.paidCount || 0} Paid • {summary.partiallyPaidCount || 0} Partial
              </p>
            </div>
            <ArrowRight className="w-5 h-5 text-emerald-400 hidden lg:block" />
          </div>

          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200">
            <p className="text-xs font-semibold uppercase text-rose-700">4. Balance Due</p>
            <p className="text-xl font-bold text-rose-700 mt-1">
              {formatINR(summary.totalBalanceDue)}
            </p>
            <p className="text-[11px] text-rose-600 mt-0.5">
              {summary.unpaidCount || 0} Unpaid Invoices
            </p>
          </div>
        </div>
      </div>

      <FilterBar
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search by Invoice #, Order ID, or Organization..."
        filters={filters}
        dateRange={{
          startDate,
          endDate,
          onStartChange: (v) => {
            setStartDate(v);
            setPage(1);
          },
          onEndChange: (v) => {
            setEndDate(v);
            setPage(1);
          },
        }}
        onReset={() => {
          setSearch('');
          setPaymentStatus('');
          setPaymentMode('');
          setOrgFilter('');
          setRecordedBy('');
          setStartDate('');
          setEndDate('');
          setPage(1);
        }}
      />

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={setPage}
        onRowClick={(r) => setDetailModal(r)}
      />

      {/* Invoice Reconciliation Breakdown Modal */}
      <Modal
        open={Boolean(detailModal)}
        onClose={() => setDetailModal(null)}
        title={`Reconciliation Breakdown — ${detailModal?.invoiceNumber || ''}`}
        subtitle={`Order: ${detailModal?.orderNumber || '—'} • ${detailModal?.organization?.name || ''}`}
        size="lg"
      >
        {detailModal && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div className="p-3 rounded-lg bg-slate-50 border">
                <p className="text-xs text-slate-500">Ordered Amount</p>
                <p className="font-bold text-slate-900 mt-0.5">
                  {formatINR(detailModal.orderedAmount)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-navy-50 border border-navy-200">
                <p className="text-xs text-navy-700">Invoiced Amount</p>
                <p className="font-bold text-navy-900 mt-0.5">
                  {formatINR(detailModal.invoicedAmount)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                <p className="text-xs text-emerald-700">Total Paid</p>
                <p className="font-bold text-emerald-800 mt-0.5">
                  {formatINR(detailModal.totalPaid)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200">
                <p className="text-xs text-rose-700">Balance Due</p>
                <p className="font-bold text-rose-700 mt-0.5">
                  {formatINR(detailModal.balanceDue)}
                </p>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Applied Payment Tranches ({detailModal.payments?.length || 0})
              </h4>
              {!detailModal.payments || detailModal.payments.length === 0 ? (
                <p className="text-sm text-slate-500 py-3">No payments recorded yet.</p>
              ) : (
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2 text-left">Payment ID</th>
                      <th className="py-2 text-left">Date</th>
                      <th className="py-2 text-left">Mode</th>
                      <th className="py-2 text-left">Reference</th>
                      <th className="py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detailModal.payments.map((p) => (
                      <tr key={p._id}>
                        <td className="py-2 font-mono font-semibold">{p.paymentId}</td>
                        <td className="py-2">{formatDate(p.paymentDate)}</td>
                        <td className="py-2">{p.paymentMode}</td>
                        <td className="py-2 font-mono text-xs">{p.referenceNumber}</td>
                        <td className="py-2 text-right font-bold text-emerald-700">
                          {formatINR(p.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
