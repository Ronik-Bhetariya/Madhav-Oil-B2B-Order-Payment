import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Download, Eye, Check, CreditCard } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { hasPermission } from '../../utils/permissions';
import { DataTable } from '../../components/DataTable';
import { FilterBar } from '../../components/FilterBar';
import { StatusBadge } from '../../components/StatusBadge';
import { formatINR } from '../../utils/currency';
import { formatDate } from '../../utils/date';

export const InvoicesListPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [invoices, setInvoices] = useState([]);
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState(null);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [orgFilter, setOrgFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const canApprove = hasPermission(user, 'canApproveInvoices');
  const canRecordPay = hasPermission(user, 'canRecordPayments');
  const canExport = hasPermission(user, 'canExportReports');

  useEffect(() => {
    if (user?.role === 'platform_admin') {
      api.get('/organizations', { params: { limit: 100 } }).then((r) => setOrgs(r.data.data || [])).catch(() => {});
    }
  }, [user]);

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/invoices', {
        params: {
          page,
          limit: 10,
          search: search || undefined,
          status: status || undefined,
          organizationId: orgFilter || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        },
      });
      setInvoices(res.data.data);
      setPagination(res.data.meta);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, status, orgFilter, startDate, endDate]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const handleApprove = async (inv, e) => {
    e.stopPropagation();
    try {
      await api.post(`/invoices/${inv._id}/approve`);
      toast.success(`Invoice ${inv.invoiceNumber} approved for payment`);
      fetchInvoices();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await api.get('/reports/export/invoices', {
        params: { organizationId: orgFilter || undefined },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'madhav-oil-invoices.csv';
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Invoices CSV exported');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const columns = [
    {
      key: 'invoiceNumber',
      label: 'Invoice #',
      render: (inv) => (
        <div>
          <p className="font-semibold font-mono text-navy-800">{inv.invoiceNumber}</p>
          <p className="text-xs text-slate-500">Order: {inv.orderId?.orderNumber || '—'}</p>
        </div>
      ),
    },
    ...(user?.role === 'platform_admin'
      ? [
          {
            key: 'org',
            label: 'Organization',
            render: (inv) => (
              <span className="font-medium text-slate-800">{inv.organizationId?.name}</span>
            ),
          },
        ]
      : []),
    {
      key: 'dates',
      label: 'Invoice / Due Date',
      render: (inv) => (
        <div className="text-xs">
          <p className="text-slate-800">{formatDate(inv.invoiceDate)}</p>
          <p className="text-slate-500">Due: {formatDate(inv.dueDate)}</p>
        </div>
      ),
    },
    {
      key: 'total',
      label: 'Total',
      render: (inv) => <span className="font-semibold">{formatINR(inv.totalAmount)}</span>,
    },
    {
      key: 'paid',
      label: 'Paid / Balance',
      render: (inv) => (
        <div className="text-xs">
          <p className="text-emerald-700 font-semibold">Paid: {formatINR(inv.amountPaid)}</p>
          <p className="text-rose-600 font-semibold">Due: {formatINR(inv.balanceDue)}</p>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (inv) => <StatusBadge status={inv.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (inv) => (
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Link
            to={`/invoices/${inv._id}`}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-100"
          >
            <Eye className="w-3.5 h-3.5" /> View
          </Link>
          {['Draft', 'Pending Approval'].includes(inv.status) && canApprove && (
            <button
              type="button"
              onClick={(e) => handleApprove(inv, e)}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium border border-emerald-200 text-emerald-700 rounded-lg hover:bg-emerald-50"
            >
              <Check className="w-3.5 h-3.5" /> Approve
            </button>
          )}
          {['Approved', 'Partially Paid', 'Overdue'].includes(inv.status) &&
            inv.balanceDue > 0 &&
            canRecordPay && (
              <Link
                to={`/payments/new?invoiceId=${inv._id}`}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-navy-800 text-white rounded-lg hover:bg-navy-900"
              >
                <CreditCard className="w-3.5 h-3.5" /> Pay
              </Link>
            )}
        </div>
      ),
    },
  ];

  const filters = [
    {
      key: 'status',
      label: 'Status',
      value: status,
      onChange: (v) => {
        setStatus(v);
        setPage(1);
      },
      options: [
        { value: 'Draft', label: 'Draft' },
        { value: 'Pending Approval', label: 'Pending Approval' },
        { value: 'Approved', label: 'Approved' },
        { value: 'Partially Paid', label: 'Partially Paid' },
        { value: 'Paid', label: 'Paid' },
        { value: 'Overdue', label: 'Overdue' },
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
          <h1 className="text-2xl font-bold text-slate-900">Invoices</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Generated from approved orders. Approve invoices to enable payment collection.
          </p>
        </div>
        {canExport && (
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium border border-slate-200 bg-white hover:bg-slate-50 rounded-lg"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
        )}
      </div>

      <FilterBar
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search by Invoice Number or Organization..."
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
          setStatus('');
          setOrgFilter('');
          setStartDate('');
          setEndDate('');
          setPage(1);
        }}
      />

      <DataTable
        columns={columns}
        data={invoices}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={setPage}
        onRowClick={(row) => navigate(`/invoices/${row._id}`)}
      />
    </div>
  );
};
