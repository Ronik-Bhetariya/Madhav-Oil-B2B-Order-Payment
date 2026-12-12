import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, CreditCard } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { formatINR } from '../../utils/currency';
import { toInputDate } from '../../utils/date';

export const RecordPaymentPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialInvoiceId = searchParams.get('invoiceId') || '';

  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [invoiceId, setInvoiceId] = useState(initialInvoiceId);
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(toInputDate(new Date()));
  const [notes, setNotes] = useState('');

  useEffect(() => {
    api
      .get('/invoices', { params: { limit: 100 } })
      .then((res) => {
        const payable = (res.data.data || []).filter(
          (inv) =>
            ['Approved', 'Partially Paid', 'Overdue'].includes(inv.status) && inv.balanceDue > 0
        );
        setInvoices(payable);
        if (!initialInvoiceId && payable.length > 0) {
          setInvoiceId(payable[0]._id);
        }
      })
      .catch((err) => toast.error(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [initialInvoiceId]);

  const selectedInvoice = invoices.find((i) => i._id === invoiceId) || null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedInvoice) {
      toast.error('Please select an approved invoice');
      return;
    }
    const numAmt = Number(amount);
    if (!numAmt || numAmt <= 0) {
      toast.error('Payment amount must be greater than zero');
      return;
    }
    if (numAmt > selectedInvoice.balanceDue) {
      toast.error(`Amount exceeds invoice balance due (${formatINR(selectedInvoice.balanceDue)})`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/payments', {
        invoiceId,
        paymentMode,
        referenceNumber,
        amount: numAmt,
        paymentDate,
        notes,
      });
      toast.success(`Payment ${res.data.data.paymentId} recorded & reconciled`);
      navigate(`/invoices/${invoiceId}`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="h-64 bg-white rounded-xl border border-slate-200 animate-pulse" />;
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <Link
          to="/payments"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-navy-800 mb-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Payments
        </Link>
        <h1 className="text-2xl font-bold text-slate-900">Record Manual Payment</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Supports partial settlements via UPI, NEFT, Cheque, or Cash. Balance updates atomically.
        </p>
      </div>

      {invoices.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center">
          <p className="text-sm font-semibold text-slate-800">No Approved Payable Invoices</p>
          <p className="text-xs text-slate-500 mt-1">
            Only approved invoices with an outstanding balance can accept payments.
          </p>
          <Link
            to="/invoices"
            className="inline-block mt-4 px-4 py-2 bg-navy-800 text-white text-xs font-semibold rounded-lg"
          >
            Go to Invoices
          </Link>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-5"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select Approved Invoice *
            </label>
            <select
              required
              value={invoiceId}
              onChange={(e) => setInvoiceId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {invoices.map((inv) => (
                <option key={inv._id} value={inv._id}>
                  {inv.invoiceNumber} — {inv.organizationId?.name} (Balance:{' '}
                  {formatINR(inv.balanceDue)})
                </option>
              ))}
            </select>
          </div>

          {selectedInvoice && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-3 gap-4 text-sm">
              <div>
                <p className="text-xs text-slate-500">Total Invoiced</p>
                <p className="font-bold text-slate-900">{formatINR(selectedInvoice.totalAmount)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Already Paid</p>
                <p className="font-bold text-emerald-700">{formatINR(selectedInvoice.amountPaid)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Balance Due</p>
                <p className="font-bold text-rose-600">{formatINR(selectedInvoice.balanceDue)}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Mode *
              </label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="UPI">UPI</option>
                <option value="NEFT">NEFT</option>
                <option value="Cheque">Cheque</option>
                <option value="Cash">Cash</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Date *
              </label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                UTR / Reference Number *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. UTR123456789"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono uppercase"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700">Amount (₹) *</label>
                {selectedInvoice && (
                  <button
                    type="button"
                    onClick={() => setAmount(String(selectedInvoice.balanceDue))}
                    className="text-[11px] font-semibold text-navy-700 hover:underline"
                  >
                    Fill Full Balance
                  </button>
                )}
              </div>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={selectedInvoice?.balanceDue || undefined}
                required
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
            <textarea
              rows={2}
              placeholder="Bank remarks, remittance details..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-3">
            <Link
              to="/payments"
              className="px-4 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg disabled:opacity-60"
            >
              <CreditCard className="w-4 h-4" />
              {submitting ? 'Recording...' : 'Record Payment'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
