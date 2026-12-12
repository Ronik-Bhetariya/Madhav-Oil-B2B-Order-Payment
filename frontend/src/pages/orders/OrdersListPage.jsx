import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { PlusCircle, Download, Eye, Check, X } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { hasPermission } from '../../utils/permissions';
import { DataTable } from '../../components/DataTable';
import { FilterBar } from '../../components/FilterBar';
import { StatusBadge } from '../../components/StatusBadge';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { formatINR } from '../../utils/currency';
import { formatDate } from '../../utils/date';

export const OrdersListPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [orders, setOrders] = useState([]);
  const [orgs, setOrgs] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState(null);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [orgFilter, setOrgFilter] = useState('');
  const [userFilter, setUserFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const [actionDialog, setActionDialog] = useState({ open: false, type: null, order: null });
  const [rejectReason, setRejectReason] = useState('');
  const [processing, setProcessing] = useState(false);

  const canPlace = hasPermission(user, 'canPlaceOrders');
  const canApprove = hasPermission(user, 'canApproveOrders');
  const canReject = hasPermission(user, 'canRejectOrders');
  const canExport = hasPermission(user, 'canExportReports');

  useEffect(() => {
    if (user?.role === 'platform_admin') {
      api.get('/organizations', { params: { limit: 100 } }).then((r) => setOrgs(r.data.data || [])).catch(() => {});
    }
    if (hasPermission(user, ['canViewTeam', 'canManageTeam'])) {
      api.get('/users', { params: { limit: 100 } }).then((r) => setUsers(r.data.data || [])).catch(() => {});
    }
  }, [user]);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/orders', {
        params: {
          page,
          limit: 10,
          search: search || undefined,
          status: status || undefined,
          organizationId: orgFilter || undefined,
          createdBy: userFilter || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        },
      });
      setOrders(res.data.data);
      setPagination(res.data.meta);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, status, orgFilter, userFilter, startDate, endDate]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleConfirmAction = async () => {
    const { type, order } = actionDialog;
    if (!order) return;
    setProcessing(true);
    try {
      if (type === 'approve') {
        await api.post(`/orders/${order._id}/approve`);
        toast.success(`Order ${order.orderNumber} approved`);
      } else {
        await api.post(`/orders/${order._id}/reject`, { reason: rejectReason });
        toast.success(`Order ${order.orderNumber} rejected`);
      }
      setActionDialog({ open: false, type: null, order: null });
      setRejectReason('');
      fetchOrders();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setProcessing(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await api.get('/reports/export/orders', {
        params: { organizationId: orgFilter || undefined },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'madhav-oil-orders.csv';
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Orders CSV exported');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const columns = [
    {
      key: 'orderNumber',
      label: 'Order ID',
      render: (o) => (
        <div>
          <p className="font-semibold font-mono text-navy-800">{o.orderNumber}</p>
          <p className="text-xs text-slate-500">{formatDate(o.orderDate)}</p>
        </div>
      ),
    },
    ...(user?.role === 'platform_admin'
      ? [
          {
            key: 'organization',
            label: 'Organization',
            render: (o) => (
              <div>
                <p className="font-medium text-slate-900">{o.organizationId?.name}</p>
                <p className="text-xs font-mono text-slate-500">{o.organizationId?.organizationCode}</p>
              </div>
            ),
          },
        ]
      : []),
    {
      key: 'createdBy',
      label: 'Created By',
      render: (o) => <span className="text-slate-700">{o.createdBy?.name || '—'}</span>,
    },
    {
      key: 'items',
      label: 'Items',
      render: (o) => (
        <span className="text-xs text-slate-600">
          {o.items?.length || 0} item(s) • {o.items?.[0]?.itemName}
        </span>
      ),
    },
    {
      key: 'totalAmount',
      label: 'Grand Total',
      render: (o) => <span className="font-bold text-slate-900">{formatINR(o.totalAmount)}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (o) => <StatusBadge status={o.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (o) => (
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Link
            to={`/orders/${o._id}`}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-100"
          >
            <Eye className="w-3.5 h-3.5" /> View
          </Link>
          {o.status === 'Pending' && canApprove && (
            <button
              type="button"
              onClick={() => setActionDialog({ open: true, type: 'approve', order: o })}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium border border-emerald-200 text-emerald-700 rounded-lg hover:bg-emerald-50"
            >
              <Check className="w-3.5 h-3.5" /> Approve
            </button>
          )}
          {o.status === 'Pending' && canReject && (
            <button
              type="button"
              onClick={() => setActionDialog({ open: true, type: 'reject', order: o })}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium border border-rose-200 text-rose-700 rounded-lg hover:bg-rose-50"
            >
              <X className="w-3.5 h-3.5" /> Reject
            </button>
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
        { value: 'Pending', label: 'Pending' },
        { value: 'Approved', label: 'Approved' },
        { value: 'Rejected', label: 'Rejected' },
        { value: 'Invoiced', label: 'Invoiced' },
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
      key: 'user',
      label: 'Created By',
      value: userFilter,
      onChange: (v) => {
        setUserFilter(v);
        setPage(1);
      },
      options: users.map((u) => ({ value: u._id, label: u.name })),
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Orders</h1>
          <p className="text-sm text-slate-500 mt-0.5">Pending → Approved → Invoiced</p>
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
          {canPlace && (
            <Link to="/orders/new" className="btn-primary">
              <PlusCircle className="w-4 h-4" /> Create Order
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
        searchPlaceholder="Search by Order ID, item name, or notes..."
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
          setUserFilter('');
          setStartDate('');
          setEndDate('');
          setPage(1);
        }}
      />

      <DataTable
        columns={columns}
        data={orders}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={setPage}
        onRowClick={(row) => navigate(`/orders/${row._id}`)}
      />

      <ConfirmDialog
        open={actionDialog.open}
        onClose={() => {
          setActionDialog({ open: false, type: null, order: null });
          setRejectReason('');
        }}
        onConfirm={handleConfirmAction}
        loading={processing}
        tone={actionDialog.type === 'approve' ? 'green' : 'red'}
        title={
          actionDialog.type === 'approve'
            ? `Approve Order ${actionDialog.order?.orderNumber}`
            : `Reject Order ${actionDialog.order?.orderNumber}`
        }
        message={
          actionDialog.type === 'approve'
            ? `Approve this order for ${formatINR(actionDialog.order?.totalAmount)}? Once approved, an invoice can be generated.`
            : 'Please provide an optional reason for rejecting this order.'
        }
        confirmLabel={actionDialog.type === 'approve' ? 'Approve Order' : 'Reject Order'}
      >
        {actionDialog.type === 'reject' && (
          <textarea
            rows={2}
            placeholder="Reason for rejection (optional)..."
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        )}
      </ConfirmDialog>
    </div>
  );
};
