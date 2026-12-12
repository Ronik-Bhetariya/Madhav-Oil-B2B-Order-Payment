import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Send, MessageSquare, Eye } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { DataTable } from '../../components/DataTable';
import { FilterBar } from '../../components/FilterBar';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';
import { formatDateTime } from '../../utils/date';

export const NotificationLogsPage = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'platform_admin' || user?.role === 'customer_admin';

  const [logs, setLogs] = useState([]);
  const [mode, setMode] = useState('simulator');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState(null);

  const [search, setSearch] = useState('');
  const [eventType, setEventType] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const [selectedMsg, setSelectedMsg] = useState(null);
  const [testOpen, setTestOpen] = useState(false);
  const [testForm, setTestForm] = useState({ recipient: '', message: '' });
  const [sending, setSending] = useState(false);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/notifications', {
        params: {
          page,
          limit: 12,
          search: search || undefined,
          eventType: eventType || undefined,
          status: status || undefined,
        },
      });
      setLogs(res.data.data);
      setPagination(res.data.meta);
      if (res.data.meta?.mode) setMode(res.data.meta.mode);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, eventType, status]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleSendTest = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      await api.post('/notifications/test', {
        recipient: testForm.recipient || undefined,
        message: testForm.message || undefined,
      });
      toast.success('Test notification logged');
      setTestOpen(false);
      setTestForm({ recipient: '', message: '' });
      fetchLogs();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const columns = [
    {
      key: 'eventType',
      label: 'Event Type',
      render: (n) => (
        <span className="font-mono text-xs font-semibold text-navy-800">{n.eventType}</span>
      ),
    },
    ...(user?.role === 'platform_admin'
      ? [
          {
            key: 'org',
            label: 'Organization',
            render: (n) => <span>{n.organizationId?.name || '—'}</span>,
          },
        ]
      : []),
    {
      key: 'recipient',
      label: 'Recipient',
      render: (n) => <span className="font-mono text-xs">{n.recipient}</span>,
    },
    {
      key: 'message',
      label: 'Message Preview',
      render: (n) => (
        <p className="text-xs text-slate-600 max-w-xs truncate">{n.message.replace(/\n/g, ' ')}</p>
      ),
    },
    {
      key: 'provider',
      label: 'Mode',
      render: (n) => (
        <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
          {n.provider === 'whatsapp_cloud_api' ? 'WhatsApp API' : 'Simulator'}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Delivery Status',
      render: (n) => <StatusBadge status={n.status} />,
    },
    {
      key: 'createdAt',
      label: 'Timestamp',
      render: (n) => <span className="text-xs text-slate-500">{formatDateTime(n.createdAt)}</span>,
    },
    {
      key: 'view',
      label: '',
      render: (n) => (
        <button
          type="button"
          onClick={() => setSelectedMsg(n)}
          className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-slate-200 rounded-lg hover:bg-slate-100"
        >
          <Eye className="w-3.5 h-3.5" /> Read
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">WhatsApp & Notification Logs</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Active Provider:{' '}
            <span className="font-semibold text-navy-800">
              {mode === 'whatsapp_cloud_api'
                ? 'Meta WhatsApp Cloud API (Live)'
                : 'Local Webhook / Notification Simulator'}
            </span>
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setTestOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-navy-800 hover:bg-navy-900 text-white text-sm font-semibold rounded-lg"
          >
            <Send className="w-4 h-4" /> Send Test Notification
          </button>
        )}
      </div>

      <FilterBar
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search recipient, message content, or message ID..."
        filters={[
          {
            key: 'eventType',
            label: 'Event Type',
            value: eventType,
            onChange: (v) => {
              setEventType(v);
              setPage(1);
            },
            options: [
              { value: 'ORDER_CREATED', label: 'Order Created' },
              { value: 'ORDER_APPROVED', label: 'Order Approved' },
              { value: 'ORDER_REJECTED', label: 'Order Rejected' },
              { value: 'INVOICE_GENERATED', label: 'Invoice Generated' },
              { value: 'INVOICE_APPROVED', label: 'Invoice Approved' },
              { value: 'PAYMENT_RECORDED', label: 'Payment Recorded' },
              { value: 'TEST_NOTIFICATION', label: 'Test Notification' },
            ],
          },
          {
            key: 'status',
            label: 'Status',
            value: status,
            onChange: (v) => {
              setStatus(v);
              setPage(1);
            },
            options: [
              { value: 'simulated', label: 'Simulated' },
              { value: 'sent', label: 'Sent' },
              { value: 'delivered', label: 'Delivered' },
              { value: 'failed', label: 'Failed' },
            ],
          },
        ]}
        onReset={() => {
          setSearch('');
          setEventType('');
          setStatus('');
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

      {/* Message Viewer */}
      <Modal
        open={Boolean(selectedMsg)}
        onClose={() => setSelectedMsg(null)}
        title={`Notification — ${selectedMsg?.eventType || ''}`}
      >
        {selectedMsg && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Recipient: {selectedMsg.recipient}</span>
              <StatusBadge status={selectedMsg.status} />
            </div>
            <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 whitespace-pre-line text-sm text-slate-800">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 mb-2">
                <MessageSquare className="w-3.5 h-3.5" /> Formatted WhatsApp Payload
              </div>
              {selectedMsg.message}
            </div>
            <div className="text-xs text-slate-500 space-y-1">
              <p>Provider: {selectedMsg.provider}</p>
              <p>Message ID: {selectedMsg.providerMessageId || '—'}</p>
              {selectedMsg.errorDetails && (
                <p className="text-rose-600 font-medium">Error: {selectedMsg.errorDetails}</p>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Send Test Notification */}
      <Modal open={testOpen} onClose={() => setTestOpen(false)} title="Send Test Notification">
        <form onSubmit={handleSendTest} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Recipient Phone (Optional — defaults to org phone)
            </label>
            <input
              type="text"
              placeholder="+91 98111 22334"
              value={testForm.recipient}
              onChange={(e) => setTestForm((s) => ({ ...s, recipient: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Custom Message (Optional)
            </label>
            <textarea
              rows={3}
              placeholder="Leave blank to send standard portal test template..."
              value={testForm.message}
              onChange={(e) => setTestForm((s) => ({ ...s, message: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setTestOpen(false)}
              className="px-4 py-2 text-sm border border-slate-200 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending}
              className="px-4 py-2 text-sm font-semibold bg-navy-800 text-white rounded-lg"
            >
              {sending ? 'Dispatching...' : 'Send Test'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
