import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, Download, Printer, CheckCircle, CreditCard } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { hasPermission } from '../../utils/permissions';
import { StatusBadge } from '../../components/StatusBadge';
import { formatINR } from '../../utils/currency';
import { formatDate } from '../../utils/date';
import { generateInvoicePdf } from '../../utils/pdf';

export const InvoiceDetailsPage = () => {
  const { id } = useParams();
  const { user } = useAuth();

  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [approving, setApproving] = useState(false);

  const fetchInvoice = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/invoices/${id}`);
      setInvoice(res.data.data);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchInvoice();
  }, [fetchInvoice]);

  const handleApprove = async () => {
    setApproving(true);
    try {
      await api.post(`/invoices/${id}/approve`);
      toast.success('Invoice approved and ready for payment');
      fetchInvoice();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setApproving(false);
    }
  };

  if (loading) {
    return <div className="h-64 bg-white rounded-xl border border-slate-200 animate-pulse" />;
  }

  if (!invoice) {
    return <div className="p-8 bg-white rounded-xl border">Invoice not found or access denied.</div>;
  }

  const canApprove =
    ['Draft', 'Pending Approval'].includes(invoice.status) &&
    hasPermission(user, 'canApproveInvoices');
  const canPay =
    ['Approved', 'Partially Paid', 'Overdue'].includes(invoice.status) &&
    invoice.balanceDue > 0 &&
    hasPermission(user, 'canRecordPayments');

  const customer = invoice.customerDetails || {};

  return (
    <div className="max-w-5xl space-y-6">
      <div className="no-print">
        <Link
          to="/invoices"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-navy-800 mb-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Invoices
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900 font-mono">{invoice.invoiceNumber}</h1>
            <StatusBadge status={invoice.status} />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium border border-slate-200 bg-white hover:bg-slate-50 rounded-lg"
            >
              <Printer className="w-4 h-4" /> Print
            </button>
            <button
              type="button"
              onClick={() => generateInvoicePdf(invoice)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium border border-slate-200 bg-white hover:bg-slate-50 rounded-lg"
            >
              <Download className="w-4 h-4" /> Download PDF
            </button>
            {canApprove && (
              <button
                type="button"
                disabled={approving}
                onClick={handleApprove}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg"
              >
                <CheckCircle className="w-4 h-4" />
                {approving ? 'Approving...' : 'Approve Invoice'}
              </button>
            )}
            {canPay && (
              <Link
                to={`/payments/new?invoiceId=${invoice._id}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-navy-800 hover:bg-navy-900 text-white rounded-lg"
              >
                <CreditCard className="w-4 h-4" /> Record Payment
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Printable Invoice Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-navy-900 text-white p-6 flex flex-wrap justify-between gap-4 border-b-4 border-brand-orange">
          <div>
            <p className="text-lg font-bold tracking-tight">MADHAV OIL BUSINESS PORTAL</p>
            <p className="text-xs text-slate-300 mt-0.5">
              Enterprise B2B Fuel & Supply Settlement Invoice
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs uppercase tracking-wider text-slate-300">Invoice Number</p>
            <p className="text-xl font-bold font-mono">{invoice.invoiceNumber}</p>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6 border-b border-slate-200">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Billed To
            </p>
            <p className="text-base font-bold text-slate-900">{customer.name}</p>
            <p className="text-xs font-mono text-slate-500">{customer.organizationCode}</p>
            <p className="text-sm text-slate-600 mt-1">{customer.address}</p>
            {customer.gstin && (
              <p className="text-xs text-slate-600 mt-1">
                <span className="font-semibold">GSTIN:</span> {customer.gstin}
              </p>
            )}
            <p className="text-xs text-slate-600 mt-0.5">
              {customer.contactPerson} • {customer.email} • {customer.phone}
            </p>
          </div>

          <div className="md:text-right space-y-1.5 text-sm">
            <p>
              <span className="text-slate-500">Order Reference:</span>{' '}
              <Link
                to={`/orders/${invoice.orderId?._id || invoice.orderId}`}
                className="font-mono font-semibold text-navy-700 hover:underline"
              >
                {invoice.orderId?.orderNumber || '—'}
              </Link>
            </p>
            <p>
              <span className="text-slate-500">Invoice Date:</span>{' '}
              <span className="font-medium">{formatDate(invoice.invoiceDate)}</span>
            </p>
            <p>
              <span className="text-slate-500">Due Date:</span>{' '}
              <span className="font-medium">{formatDate(invoice.dueDate)}</span>
            </p>
            <p>
              <span className="text-slate-500">Created By:</span>{' '}
              <span>{invoice.createdBy?.name || '—'}</span>
            </p>
            {invoice.approvedBy && (
              <p>
                <span className="text-slate-500">Approved By:</span>{' '}
                <span className="text-emerald-700 font-medium">{invoice.approvedBy.name}</span>
              </p>
            )}
          </div>
        </div>

        {/* Itemized Table */}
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
              {invoice.items.map((item, idx) => (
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
                  <td className="px-6 py-3.5 text-right font-bold">{formatINR(item.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="p-6 bg-slate-50 border-t border-slate-200 flex justify-end">
          <div className="w-full sm:w-72 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">Subtotal</span>
              <span>{formatINR(invoice.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Tax Amount</span>
              <span>{formatINR(invoice.taxAmount)}</span>
            </div>
            <div className="flex justify-between font-bold text-slate-900 border-t border-slate-200 pt-2">
              <span>Invoice Total</span>
              <span>{formatINR(invoice.totalAmount)}</span>
            </div>
            <div className="flex justify-between font-semibold text-emerald-700">
              <span>Amount Paid</span>
              <span>{formatINR(invoice.amountPaid)}</span>
            </div>
            <div className="flex justify-between text-base font-bold text-rose-600 border-t border-slate-200 pt-2">
              <span>Balance Due</span>
              <span>{formatINR(invoice.balanceDue)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Payment History */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-900 mb-4">
          Recorded Payments ({invoice.payments?.length || 0})
        </h3>
        {!invoice.payments || invoice.payments.length === 0 ? (
          <p className="text-sm text-slate-500">No payments have been recorded for this invoice yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-4 text-left">Payment ID</th>
                  <th className="py-2 pr-4 text-left">Date</th>
                  <th className="py-2 pr-4 text-left">Mode</th>
                  <th className="py-2 pr-4 text-left">UTR / Reference</th>
                  <th className="py-2 pr-4 text-left">Recorded By</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoice.payments.map((p) => (
                  <tr key={p._id}>
                    <td className="py-2.5 pr-4 font-mono font-semibold text-navy-800">
                      {p.paymentId}
                    </td>
                    <td className="py-2.5 pr-4">{formatDate(p.paymentDate)}</td>
                    <td className="py-2.5 pr-4 font-medium">{p.paymentMode}</td>
                    <td className="py-2.5 pr-4 font-mono text-xs">{p.referenceNumber}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{p.recordedBy?.name || '—'}</td>
                    <td className="py-2.5 text-right font-bold text-emerald-700">
                      {formatINR(p.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
