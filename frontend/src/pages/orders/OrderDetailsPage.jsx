import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, CheckCircle, XCircle, FilePlus2, Edit3 } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { hasPermission } from '../../utils/permissions';
import { StatusBadge } from '../../components/StatusBadge';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { formatINR } from '../../utils/currency';
import { formatDateTime } from '../../utils/date';

export const OrderDetailsPage = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState({ open: false, type: null });
  const [reason, setReason] = useState('');
  const [processing, setProcessing] = useState(false);

  const fetchOrder = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/orders/${id}`);
      setOrder(res.data.data);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  const handleAction = async () => {
    setProcessing(true);
    try {
      if (dialog.type === 'approve') {
        await api.post(`/orders/${id}/approve`);
        toast.success('Order approved successfully');
        fetchOrder();
      } else if (dialog.type === 'reject') {
        await api.post(`/orders/${id}/reject`, { reason });
        toast.success('Order rejected');
        fetchOrder();
      } else if (dialog.type === 'invoice') {
        const res = await api.post(`/invoices/from-order/${id}`, {});
        toast.success(`Invoice ${res.data.data.invoiceNumber} generated`);
        navigate(`/invoices/${res.data.data._id}`);
      }
      setDialog({ open: false, type: null });
      setReason('');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return <div className="h-64 bg-white rounded-xl border border-slate-200 animate-pulse" />;
  }

  if (!order) {
    return <div className="p-8 bg-white rounded-xl border">Order not found or access denied.</div>;
  }

  const canEdit = order.status === 'Pending' && hasPermission(user, 'canEditOrders');
  const canApprove = order.status === 'Pending' && hasPermission(user, 'canApproveOrders');
  const canReject = order.status === 'Pending' && hasPermission(user, 'canRejectOrders');
  const canGenerateInvoice =
    order.status === 'Approved' && !order.invoiceId && hasPermission(user, 'canCreateInvoices');

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <Link
          to="/orders"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-navy-800 mb-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Orders
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900 font-mono">{order.orderNumber}</h1>
              <StatusBadge status={order.status} />
            </div>
            <p className="text-sm text-slate-500 mt-1">
              {order.organizationId?.name} ({order.organizationId?.organizationCode}) • Created on{' '}
              {formatDateTime(order.orderDate)} by {order.createdBy?.name}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canEdit && (
              <Link
                to={`/orders/${id}/edit`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium border border-slate-200 bg-white rounded-lg hover:bg-slate-50"
              >
                <Edit3 className="w-4 h-4" /> Edit Order
              </Link>
            )}
            {canApprove && (
              <button
                type="button"
                onClick={() => setDialog({ open: true, type: 'approve' })}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg"
              >
                <CheckCircle className="w-4 h-4" /> Approve Order
              </button>
            )}
            {canReject && (
              <button
                type="button"
                onClick={() => setDialog({ open: true, type: 'reject' })}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-lg"
              >
                <XCircle className="w-4 h-4" /> Reject
              </button>
            )}
            {canGenerateInvoice && (
              <button
                type="button"
                onClick={() => setDialog({ open: true, type: 'invoice' })}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-navy-800 hover:bg-navy-900 text-white rounded-lg"
              >
                <FilePlus2 className="w-4 h-4" /> Generate Invoice
              </button>
            )}
            {order.invoiceId && (
              <Link
                to={`/invoices/${order.invoiceId._id || order.invoiceId}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg"
              >
                View Linked Invoice ({order.invoiceId.invoiceNumber || 'Open'})
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Order Items Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">Itemized Order Breakdown</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-6 py-3 text-left">Item</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Unit Price</th>
                <th className="px-4 py-3 text-right">Tax %</th>
                <th className="px-4 py-3 text-right">Tax Amt</th>
                <th className="px-6 py-3 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {order.items.map((item, idx) => (
                <tr key={idx}>
                  <td className="px-6 py-3.5">
                    <p className="font-semibold text-slate-900">{item.itemName}</p>
                    {item.description && (
                      <p className="text-xs text-slate-500">{item.description}</p>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    {item.quantity} {item.unit}
                  </td>
                  <td className="px-4 py-3.5 text-right">{formatINR(item.unitPrice)}</td>
                  <td className="px-4 py-3.5 text-right">{item.taxRate}%</td>
                  <td className="px-4 py-3.5 text-right">{formatINR(item.lineTax)}</td>
                  <td className="px-6 py-3.5 text-right font-bold text-slate-900">
                    {formatINR(item.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="p-6 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row justify-between gap-6">
          <div className="text-sm text-slate-600 space-y-1.5">
            <p>
              <span className="font-semibold text-slate-800">Notes:</span>{' '}
              {order.notes || 'None'}
            </p>
            {order.approvedBy && (
              <p className="text-emerald-700">
                <span className="font-semibold">Approved By:</span> {order.approvedBy.name} on{' '}
                {formatDateTime(order.approvedAt)}
              </p>
            )}
            {order.rejectedBy && (
              <p className="text-rose-700">
                <span className="font-semibold">Rejected By:</span> {order.rejectedBy.name} on{' '}
                {formatDateTime(order.rejectedAt)}
                {order.rejectionReason ? ` — "${order.rejectionReason}"` : ''}
              </p>
            )}
          </div>

          <div className="w-full sm:w-64 space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">Subtotal</span>
              <span className="font-medium">{formatINR(order.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Tax Total</span>
              <span className="font-medium">{formatINR(order.taxAmount)}</span>
            </div>
            <div className="flex justify-between text-base font-bold text-navy-900 border-t border-slate-200 pt-2">
              <span>Grand Total</span>
              <span>{formatINR(order.totalAmount)}</span>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={dialog.open}
        onClose={() => setDialog({ open: false, type: null })}
        onConfirm={handleAction}
        loading={processing}
        tone={dialog.type === 'reject' ? 'red' : dialog.type === 'approve' ? 'green' : 'navy'}
        title={
          dialog.type === 'approve'
            ? 'Approve Order'
            : dialog.type === 'reject'
            ? 'Reject Order'
            : 'Generate Tax Invoice'
        }
        message={
          dialog.type === 'approve'
            ? `Approve ${order.orderNumber} (${formatINR(order.totalAmount)})?`
            : dialog.type === 'reject'
            ? `Reject ${order.orderNumber}? This cannot be undone.`
            : `Generate an itemized invoice from approved order ${order.orderNumber}?`
        }
        confirmLabel={
          dialog.type === 'approve'
            ? 'Confirm Approval'
            : dialog.type === 'reject'
            ? 'Confirm Rejection'
            : 'Generate Invoice'
        }
      >
        {dialog.type === 'reject' && (
          <textarea
            rows={2}
            placeholder="Reason for rejection (optional)..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        )}
      </ConfirmDialog>
    </div>
  );
};
