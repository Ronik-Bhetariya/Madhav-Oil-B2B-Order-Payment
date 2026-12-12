import { useCallback, useEffect, useState } from 'react';
import { Eye, Lock } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { DataTable } from '../../components/DataTable';
import { FilterBar } from '../../components/FilterBar';
import { Modal } from '../../components/Modal';
import { formatDateTime } from '../../utils/date';

export const AuditLogsPage = () => {
  const { user } = useAuth();
  const [logs, setLogs] = useState([]);
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState(null);

  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [orgFilter, setOrgFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const [selectedLog, setSelectedLog] = useState(null);

  useEffect(() => {
    if (user?.role === 'platform_admin') {
      api.get('/organizations', { params: { limit: 100 } }).then((r) => setOrgs(r.data.data || [])).catch(() => {});
    }
  }, [user]);

  const fetchAuditLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/audit-logs', {
        params: {
          page,
          limit: 15,
          search: search || undefined,
          action: action || undefined,
          entityType: entityType || undefined,
          organizationId: orgFilter || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        },
      });
      setLogs(res.data.data);
      setPagination(res.data.meta);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, action, entityType, orgFilter, startDate, endDate]);

  useEffect(() => {
    fetchAuditLogs();
  }, [fetchAuditLogs]);

  const columns = [
    {
      key: 'timestamp',
      label: 'Timestamp',
      render: (l) => <span className="text-xs text-slate-600">{formatDateTime(l.timestamp)}</span>,
    },
    {
      key: 'action',
      label: 'Action',
      render: (l) => (
        <span className="px-2 py-0.5 text-xs font-mono font-semibold rounded bg-navy-50 text-navy-800">
          {l.action}
        </span>
      ),
    },
    {
      key: 'entity',
      label: 'Entity',
      render: (l) => (
        <div>
          <p className="text-xs font-semibold text-slate-800">{l.entityType}</p>
          <p className="text-[11px] font-mono text-slate-400">{l.entityId || '—'}</p>
        </div>
      ),
    },
    {
      key: 'user',
      label: 'Actor',
      render: (l) => (
        <div>
          <p className="text-xs font-medium text-slate-800">{l.userId?.name || 'System / Unknown'}</p>
          <p className="text-[11px] text-slate-500">{l.userId?.email || ''}</p>
        </div>
      ),
    },
    ...(user?.role === 'platform_admin'
      ? [
          {
            key: 'org',
            label: 'Organization',
            render: (l) => (
              <span className="text-xs text-slate-700">{l.organizationId?.name || 'Platform'}</span>
            ),
          },
        ]
      : []),
    {
      key: 'ip',
      label: 'IP Address',
      render: (l) => <span className="text-xs font-mono text-slate-500">{l.ipAddress || '—'}</span>,
    },
    {
      key: 'diff',
      label: '',
      render: (l) => (
        <button
          type="button"
          onClick={() => setSelectedLog(l)}
          className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-slate-200 rounded-lg hover:bg-slate-100"
        >
          <Eye className="w-3.5 h-3.5" /> Details
        </button>
      ),
    },
  ];

  const filters = [
    {
      key: 'entityType',
      label: 'Entity Type',
      value: entityType,
      onChange: (v) => {
        setEntityType(v);
        setPage(1);
      },
      options: [
        { value: 'User', label: 'User' },
        { value: 'Organization', label: 'Organization' },
        { value: 'Order', label: 'Order' },
        { value: 'Invoice', label: 'Invoice' },
        { value: 'Payment', label: 'Payment' },
      ],
    },
    {
      key: 'action',
      label: 'Action',
      value: action,
      onChange: (v) => {
        setAction(v);
        setPage(1);
      },
      options: [
        { value: 'USER_LOGIN', label: 'User Login' },
        { value: 'PERMISSIONS_UPDATED', label: 'Permissions Updated' },
        { value: 'ORDER_CREATED', label: 'Order Created' },
        { value: 'ORDER_APPROVED', label: 'Order Approved' },
        { value: 'ORDER_REJECTED', label: 'Order Rejected' },
        { value: 'INVOICE_CREATED', label: 'Invoice Created' },
        { value: 'INVOICE_APPROVED', label: 'Invoice Approved' },
        { value: 'PAYMENT_RECORDED', label: 'Payment Recorded' },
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
          <h1 className="text-2xl font-bold text-slate-900">Security Audit Trail</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Immutable, append-only compliance record of authentication, RBAC, and financial events.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
          <Lock className="w-3.5 h-3.5" /> Append-Only Ledger
        </span>
      </div>

      <FilterBar
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search action, entity ID, or IP address..."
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
          setAction('');
          setEntityType('');
          setOrgFilter('');
          setStartDate('');
          setEndDate('');
          setPage(1);
        }}
      />

      <DataTable
        columns={columns}
        data={logs}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={setPage}
      />

      <Modal
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title={`Audit Event — ${selectedLog?.action || ''}`}
        size="lg"
      >
        {selectedLog && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-lg border">
              <p><span className="font-semibold">Actor:</span> {selectedLog.userId?.name || 'System'}</p>
              <p><span className="font-semibold">Timestamp:</span> {formatDateTime(selectedLog.timestamp)}</p>
              <p><span className="font-semibold">Entity:</span> {selectedLog.entityType} ({selectedLog.entityId})</p>
              <p><span className="font-semibold">IP Address:</span> {selectedLog.ipAddress || '—'}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="font-semibold text-slate-700 mb-1">Previous Values</p>
                <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 overflow-x-auto">
                  {JSON.stringify(selectedLog.oldValues || {}, null, 2)}
                </pre>
              </div>
              <div>
                <p className="font-semibold text-slate-700 mb-1">New Values</p>
                <pre className="p-3 rounded-lg bg-slate-900 text-emerald-300 overflow-x-auto">
                  {JSON.stringify(selectedLog.newValues || {}, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
