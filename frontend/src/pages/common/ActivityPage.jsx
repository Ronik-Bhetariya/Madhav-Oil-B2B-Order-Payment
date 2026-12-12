import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { hasPermission } from '../../utils/permissions';
import { DataTable } from '../../components/DataTable';
import { FilterBar } from '../../components/FilterBar';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';
import { formatDateTime } from '../../utils/date';

export const ActivityPage = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'platform_admin' || user?.role === 'customer_admin';
  const canViewWhatsapp =
    isAdmin ||
    hasPermission(user, [
      'canViewOrders',
      'canViewInvoices',
      'canViewPayments',
      'canViewReports',
      'canManageTeam',
    ]);
  const canViewAudit =
    isAdmin || hasPermission(user, ['canViewReports', 'canManageTeam', 'canViewTeam']);

  const [params, setParams] = useSearchParams();
  const requestedTab = params.get('tab') === 'audit' ? 'audit' : 'whatsapp';
  const tab =
    requestedTab === 'audit' && canViewAudit
      ? 'audit'
      : canViewWhatsapp
      ? 'whatsapp'
      : 'audit';

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [mode, setMode] = useState('');
  const [selected, setSelected] = useState(null);
  const [orgs, setOrgs] = useState([]);
  const [orgFilter, setOrgFilter] = useState('');

  const isAdminCheck = isAdmin;

  useEffect(() => {
    if (user?.role === 'platform_admin') {
      api.get('/organizations', { params: { limit: 100 } }).then((r) => setOrgs(r.data.data || [])).catch(() => {});
    }
  }, [user]);

  const fetchRows = useCallback(async () => {
    if ((tab === 'whatsapp' && !canViewWhatsapp) || (tab === 'audit' && !canViewAudit)) {
      setRows([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (tab === 'whatsapp') {
        const res = await api.get('/notifications', {
          params: { page, limit: 12, search: search || undefined },
        });
        setRows(res.data.data || []);
        setPagination(res.data.meta);
        if (res.data.meta?.mode) setMode(res.data.meta.mode);
      } else {
        const res = await api.get('/audit-logs', {
          params: {
            page,
            limit: 12,
            search: search || undefined,
            organizationId: orgFilter || undefined,
          },
        });
        setRows(res.data.data || []);
        setPagination(res.data.meta);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [tab, page, search, orgFilter, canViewWhatsapp, canViewAudit]);

  useEffect(() => {
    fetchRows();
  }, [fetchRows]);

  const sendTest = async () => {
    try {
      await api.post('/notifications/test', {});
      toast.success('Test WhatsApp message logged');
      fetchRows();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Activity</h1>
          <p className="text-sm text-slate-500">
            WhatsApp alerts when orders or payments change, plus a full audit trail.
          </p>
        </div>
        {tab === 'whatsapp' && isAdmin && (
          <button type="button" className="btn-primary" onClick={sendTest}>
            Send test message
          </button>
        )}
      </div>

      <div className="flex gap-1 p-1 bg-white rounded-lg border border-slate-200 w-fit">
        {[
          { id: 'whatsapp', label: 'WhatsApp', show: canViewWhatsapp },
          { id: 'audit', label: 'Audit log', show: canViewAudit },
        ]
          .filter((t) => t.show)
          .map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setParams(t.id === 'audit' ? { tab: 'audit' } : {});
              setPage(1);
              setSearch('');
            }}
            className={`px-4 py-1.5 text-sm font-semibold rounded-md ${
              tab === t.id ? 'bg-navy-600 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'whatsapp' && mode && (
        <p className="text-xs text-slate-500">
          Delivery mode: <span className="font-semibold text-navy-800">{mode}</span>
          {mode === 'simulator' ? ' (no Meta token — messages are stored here only)' : ''}
        </p>
      )}

      <FilterBar
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder={tab === 'whatsapp' ? 'Search messages…' : 'Search actions…'}
        filters={
          tab === 'audit' && orgs.length
            ? [
                {
                  key: 'org',
                  label: 'Organization',
                  value: orgFilter,
                  onChange: (v) => {
                    setOrgFilter(v);
                    setPage(1);
                  },
                  options: orgs.map((o) => ({ value: o._id, label: o.name })),
                },
              ]
            : []
        }
        onReset={() => {
          setSearch('');
          setOrgFilter('');
          setPage(1);
        }}
      />

      {tab === 'whatsapp' ? (
        <DataTable
          columns={[
            {
              key: 'eventType',
              label: 'Event',
              render: (r) => <span className="text-xs font-semibold">{r.eventType}</span>,
            },
            { key: 'recipient', label: 'To', render: (r) => <span className="font-mono text-xs">{r.recipient}</span> },
            {
              key: 'status',
              label: 'Status',
              render: (r) => <StatusBadge status={r.status} />,
            },
            {
              key: 'createdAt',
              label: 'When',
              render: (r) => <span className="text-xs">{formatDateTime(r.createdAt)}</span>,
            },
            {
              key: 'view',
              label: '',
              render: (r) => (
                <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => setSelected(r)}>
                  Message
                </button>
              ),
            },
          ]}
          data={rows}
          loading={loading}
          error={error}
          pagination={pagination}
          onPageChange={setPage}
        />
      ) : (
        <DataTable
          columns={[
            {
              key: 'timestamp',
              label: 'When',
              render: (r) => <span className="text-xs">{formatDateTime(r.timestamp)}</span>,
            },
            {
              key: 'action',
              label: 'Action',
              render: (r) => (
                <span className="text-xs font-mono font-semibold text-navy-800">{r.action}</span>
              ),
            },
            {
              key: 'user',
              label: 'Who',
              render: (r) => <span className="text-sm">{r.userId?.name || '—'}</span>,
            },
            {
              key: 'entity',
              label: 'What',
              render: (r) => (
                <span className="text-xs text-slate-600">
                  {r.entityType}
                  {r.organizationId?.name ? ` · ${r.organizationId.name}` : ''}
                </span>
              ),
            },
          ]}
          data={rows}
          loading={loading}
          error={error}
          pagination={pagination}
          onPageChange={setPage}
        />
      )}

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.eventType}>
        <pre className="text-xs whitespace-pre-wrap bg-slate-50 p-4 rounded-lg border border-slate-200">
          {selected?.message}
        </pre>
        {selected?.errorDetails && (
          <p className="text-xs text-rose-600 mt-3">{selected.errorDetails}</p>
        )}
      </Modal>
    </div>
  );
};
