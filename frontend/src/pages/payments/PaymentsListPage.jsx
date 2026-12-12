import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { PlusCircle, Download } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { hasPermission } from '../../utils/permissions';
import { DataTable } from '../../components/DataTable';
import { FilterBar } from '../../components/FilterBar';
import { StatusBadge } from '../../components/StatusBadge';
import { formatINR } from '../../utils/currency';
import { formatDate } from '../../utils/date';

export const PaymentsListPage = () => {
  const { user } = useAuth();
  const [payments, setPayments] = useState([]);
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState(null);

  const [search, setSearch] = useState('');
  const [mode, setMode] = useState('');
  const [orgFilter, setOrgFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const canRecord = hasPermission(user, 'canRecordPayments');
  const canExport = hasPermission(user, 'canExportReports');

  useEffect(() => {
    if (user?.role === 'platform_admin') {
      api.get('/organizations', { params: { limit: 100 } }).then((r) => setOrgs(r.data.data || [])).catch(() => {});
    }
  }, [user]);

  const fetchPayments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/payments', {
        params: {
          page,
          limit: 10,
          search: search || undefined,
          paymentMode: mode || undefined,
          organizationId: orgFilter || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        },
      });
      setPayments(res.data.data);
      setPagination(res.data.meta);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, mode, orgFilter, startDate, endDate]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  const handleExportCsv = async () => {
    try {
      const res = await api.get('/reports/export/payments', {
        params: { organizationId: orgFilter || undefined },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'madhav-oil-payments.csv';
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Payments CSV exported');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const columns = [
    {
      key: 'paymentId',
      label: 'Payment ID',
      render: (p) => (
        <div>
          <p className="font-mono font-semibold text-navy-800">{p.paymentId}</p>
          <p className="text-xs text-slate-500">{formatDate(p.paymentDate)}</p>
        </div>
      ),
    },
    ...(user?.role === 'platform_admin'
      ? [
          {
            key: 'org',
            label: 'Organization',
            render: (p) => <span className="font-medium">{p.organizationId?.name}</span>,
          },
        ]
      : []),
    {
      key: 'invoice',
      label: 'Invoice / Order',
      render: (p) => (
        <div>
          <Link
            to={`/invoices/${p.invoiceId?._id}`}
            className="font-mono font-semibold text-navy-700 hover:underline"
          >
            {p.invoiceId?.invoiceNumber || '—'}
          </Link>
          <p className="text-xs text-slate-500">{p.orderId?.orderNumber || ''}</p>
        </div>
      ),
    },
    {
      key: 'mode',
      label: 'Mode & UTR / Ref',
      render: (p) => (
        <div>
          <span className="px-2 py-0.5 text-xs font-semibold rounded bg-slate-100 text-slate-800">
            {p.paymentMode}
          </span>
          <p className="text-xs font-mono text-slate-600 mt-1">{p.referenceNumber}</p>
        </div>
      ),
    },
    {
      key: 'amount',
      label: 'Amount',
      render: (p) => <span className="font-bold text-emerald-700">{formatINR(p.amount)}</span>,
    },
    {
      key: 'invStatus',
      label: 'Invoice Status',
      render: (p) => <StatusBadge status={p.invoiceId?.status || 'Paid'} />,
    },
    {
      key: 'recordedBy',
      label: 'Recorded By',
      render: (p) => <span className="text-xs text-slate-600">{p.recordedBy?.name || '—'}</span>,
    },
  ];

  const filters = [
    {
      key: 'mode',
      label: 'Payment Mode',
      value: mode,
      onChange: (v) => {
        setMode(v);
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Manual Payments</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Search by UTR/reference, track partial settlements, and record new receipts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canExport && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium border border-slate-200 bg-white hover:bg-slate-50 rounded-lg"
            >
              <Download className="w-4 h-4" /> Export CSV
            </button>
          )}
          {canRecord && (
            <Link
              to="/payments/new"
              className="inline-flex items-center gap-2 px-4 py-2 bg-navy-800 hover:bg-navy-900 text-white text-sm font-semibold rounded-lg"
            >
              <PlusCircle className="w-4 h-4" /> Record Payment
            </Link>
          )}
        </div>
      </div>

      <FilterBar
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search by UTR / Reference number or Payment ID..."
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
          setMode('');
          setOrgFilter('');
          setStartDate('');
          setEndDate('');
          setPage(1);
        }}
      />

      <DataTable
        columns={columns}
        data={payments}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={setPage}
      />
    </div>
  );
};
