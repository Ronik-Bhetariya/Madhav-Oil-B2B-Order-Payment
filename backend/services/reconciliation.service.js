import { Invoice } from '../models/Invoice.js';
import { Payment } from '../models/Payment.js';
import { escapeRegex } from '../utils/sanitize.js';
import { subtractMoney, sumMoney, toPaise } from '../utils/money.js';

export const derivePaymentStatus = (totalAmount, totalPaid) => {
  const paidPaise = toPaise(totalPaid);
  const totalPaise = toPaise(totalAmount);
  if (paidPaise <= 0) return 'Unpaid';
  if (paidPaise >= totalPaise) return 'Paid';
  return 'Partially Paid';
};

export const queryReconciliationRows = async (tenantFilter = {}, query = {}) => {
  const {
    paymentStatus,
    invoiceSearch,
    orderSearch,
    search,
    recordedBy,
    paymentMode,
    startDate,
    endDate,
  } = query;

  const invoiceFilter = { ...tenantFilter };

  if (startDate || endDate) {
    invoiceFilter.invoiceDate = {};
    if (startDate) invoiceFilter.invoiceDate.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      invoiceFilter.invoiceDate.$lte = end;
    }
  }

  if (invoiceSearch) {
    invoiceFilter.invoiceNumber = new RegExp(escapeRegex(invoiceSearch.trim()), 'i');
  }

  const invoices = await Invoice.find(invoiceFilter)
    .populate('organizationId', 'name organizationCode')
    .populate('orderId', 'orderNumber orderDate totalAmount status')
    .populate('createdBy', 'name email')
    .sort({ invoiceDate: -1, createdAt: -1 })
    .lean();

  const invoiceIds = invoices.map((inv) => inv._id);
  const payments = await Payment.find({ invoiceId: { $in: invoiceIds } })
    .populate('recordedBy', 'name email')
    .sort({ paymentDate: -1 })
    .lean();

  const paymentsByInvoice = new Map();
  for (const p of payments) {
    const key = p.invoiceId.toString();
    if (!paymentsByInvoice.has(key)) paymentsByInvoice.set(key, []);
    paymentsByInvoice.get(key).push(p);
  }

  let rows = invoices.map((inv) => {
    const invPayments = paymentsByInvoice.get(inv._id.toString()) || [];
    const totalPaid = sumMoney(invPayments.map((p) => p.amount));
    const invoicedAmount = inv.totalAmount;
    const balanceDue = subtractMoney(invoicedAmount, totalPaid);
    const computedStatus = derivePaymentStatus(invoicedAmount, totalPaid);

    const recorders = [...new Set(invPayments.map((p) => p.recordedBy?.name).filter(Boolean))];
    const modes = [...new Set(invPayments.map((p) => p.paymentMode))];

    return {
      _id: inv._id,
      invoiceId: inv._id,
      invoiceNumber: inv.invoiceNumber,
      invoiceStatus: inv.status,
      invoiceDate: inv.invoiceDate,
      dueDate: inv.dueDate,
      orderId: inv.orderId?._id || null,
      orderNumber: inv.orderId?.orderNumber || '-',
      orderDate: inv.orderId?.orderDate || null,
      organization: inv.organizationId,
      orderedAmount: inv.orderId?.totalAmount ?? invoicedAmount,
      invoicedAmount,
      totalPaid,
      balanceDue,
      paymentStatus: computedStatus,
      paymentCount: invPayments.length,
      paymentModes: modes,
      recordedByNames: recorders,
      recordedByIds: invPayments.map((p) => p.recordedBy?._id?.toString()).filter(Boolean),
      payments: invPayments,
    };
  });

  if (paymentStatus && ['Unpaid', 'Partially Paid', 'Paid'].includes(paymentStatus)) {
    rows = rows.filter((r) => r.paymentStatus === paymentStatus);
  }

  if (orderSearch) {
    const q = orderSearch.trim().toLowerCase();
    rows = rows.filter((r) => r.orderNumber.toLowerCase().includes(q));
  }

  if (search) {
    const q = search.trim().toLowerCase();
    rows = rows.filter(
      (r) =>
        r.invoiceNumber.toLowerCase().includes(q) ||
        r.orderNumber.toLowerCase().includes(q) ||
        (r.organization?.name || '').toLowerCase().includes(q)
    );
  }

  if (recordedBy) {
    rows = rows.filter((r) => r.recordedByIds.includes(recordedBy));
  }

  if (paymentMode && ['UPI', 'NEFT', 'Cheque', 'Cash'].includes(paymentMode)) {
    rows = rows.filter((r) => r.paymentModes.includes(paymentMode));
  }

  const summary = {
    totalOrdered: sumMoney(rows.map((r) => r.orderedAmount)),
    totalInvoiced: sumMoney(rows.map((r) => r.invoicedAmount)),
    totalPaid: sumMoney(rows.map((r) => r.totalPaid)),
    totalBalanceDue: sumMoney(rows.map((r) => r.balanceDue)),
    unpaidCount: rows.filter((r) => r.paymentStatus === 'Unpaid').length,
    partiallyPaidCount: rows.filter((r) => r.paymentStatus === 'Partially Paid').length,
    paidCount: rows.filter((r) => r.paymentStatus === 'Paid').length,
  };

  return { rows, summary };
};
