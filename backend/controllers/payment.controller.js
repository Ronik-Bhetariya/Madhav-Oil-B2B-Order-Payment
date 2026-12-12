import { Payment } from '../models/Payment.js';
import { Invoice } from '../models/Invoice.js';
import { Organization } from '../models/Organization.js';
import { ApiError, parsePagination, sendSuccess } from '../utils/apiResponse.js';
import { addMoney, roundMoney, subtractMoney, toPaise } from '../utils/money.js';
import { getNextSequence } from '../utils/sequence.js';
import { escapeRegex } from '../utils/sanitize.js';
import { runWithTransactionIfSupported } from '../utils/transaction.js';
import { assertRecordTenantAccess } from '../middleware/auth.middleware.js';
import { recordAudit, getClientIp } from '../services/audit.service.js';
import { dispatchNotification } from '../services/notification.service.js';

export const listPayments = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const { search, paymentMode, invoiceId, recordedBy, startDate, endDate } = req.query;

    const filter = { ...req.tenantFilter };

    if (paymentMode && ['UPI', 'NEFT', 'Cheque', 'Cash'].includes(paymentMode)) {
      filter.paymentMode = paymentMode;
    }

    if (invoiceId) {
      filter.invoiceId = invoiceId;
    }

    if (recordedBy) {
      filter.recordedBy = recordedBy;
    }

    if (startDate || endDate) {
      filter.paymentDate = {};
      if (startDate) filter.paymentDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.paymentDate.$lte = end;
      }
    }

    if (search) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ paymentId: rx }, { referenceNumber: rx }, { notes: rx }];
    }

    const [payments, total] = await Promise.all([
      Payment.find(filter)
        .populate('organizationId', 'name organizationCode')
        .populate('invoiceId', 'invoiceNumber totalAmount amountPaid balanceDue status')
        .populate('orderId', 'orderNumber')
        .populate('recordedBy', 'name email')
        .sort({ paymentDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Payment.countDocuments(filter),
    ]);

    return sendSuccess(res, 200, 'Payments retrieved', payments, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  } catch (error) {
    next(error);
  }
};

export const recordPayment = async (req, res, next) => {
  try {
    const { invoiceId, paymentMode, referenceNumber, amount, paymentDate, notes } = req.body;
    const cleanAmount = roundMoney(amount);

    if (cleanAmount <= 0) {
      throw new ApiError(400, 'Payment amount must be greater than zero');
    }

    const result = await runWithTransactionIfSupported(async (session) => {
      const invoiceQuery = Invoice.findById(invoiceId);
      if (session) invoiceQuery.session(session);
      const invoice = await invoiceQuery;

      if (!invoice) {
        throw new ApiError(404, 'Invoice not found');
      }

      assertRecordTenantAccess(req, invoice.organizationId);

      if (!['Approved', 'Partially Paid', 'Overdue'].includes(invoice.status)) {
        throw new ApiError(
          400,
          `Payments can only be recorded against approved invoices. Current invoice status: "${invoice.status}"`
        );
      }

      if (toPaise(invoice.balanceDue) <= 0) {
        throw new ApiError(400, 'Invoice is already fully paid');
      }

      if (toPaise(cleanAmount) > toPaise(invoice.balanceDue)) {
        throw new ApiError(
          400,
          `Payment amount (₹${cleanAmount}) exceeds outstanding balance (₹${invoice.balanceDue})`
        );
      }

      const duplicateQuery = Payment.findOne({
        organizationId: invoice.organizationId,
        referenceNumber,
      });
      if (session) duplicateQuery.session(session);
      const existingRef = await duplicateQuery.lean();

      if (existingRef) {
        throw new ApiError(
          409,
          `Duplicate payment reference "${referenceNumber}" already exists for this organization`
        );
      }

      const paymentId = await getNextSequence('PAY', session);

      const previousPaid = invoice.amountPaid;
      const previousBalance = invoice.balanceDue;
      const previousStatus = invoice.status;

      const updatedPaid = addMoney(invoice.amountPaid, cleanAmount);
      const updatedBalance = subtractMoney(invoice.totalAmount, updatedPaid);
      const updatedStatus = toPaise(updatedBalance) === 0 ? 'Paid' : 'Partially Paid';

      const paymentDocs = await Payment.create(
        [
          {
            paymentId,
            organizationId: invoice.organizationId,
            invoiceId: invoice._id,
            orderId: invoice.orderId,
            paymentMode,
            referenceNumber,
            amount: cleanAmount,
            paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
            notes: notes || '',
            recordedBy: req.user._id,
          },
        ],
        session ? { session } : {}
      );

      const payment = paymentDocs[0];

      invoice.amountPaid = updatedPaid;
      invoice.balanceDue = updatedBalance;
      invoice.status = updatedStatus;
      await invoice.save(session ? { session } : {});

      await recordAudit(
        {
          userId: req.user._id,
          organizationId: invoice.organizationId,
          action: 'PAYMENT_RECORDED',
          entityType: 'Payment',
          entityId: payment._id,
          oldValues: {
            invoiceNumber: invoice.invoiceNumber,
            amountPaid: previousPaid,
            balanceDue: previousBalance,
            status: previousStatus,
          },
          newValues: {
            paymentId: payment.paymentId,
            paymentMode,
            referenceNumber,
            amount: cleanAmount,
            amountPaid: updatedPaid,
            balanceDue: updatedBalance,
            status: updatedStatus,
          },
          ipAddress: getClientIp(req),
        },
        session
      );

      return { payment, invoice };
    });

    const org = await Organization.findById(result.invoice.organizationId)
      .select('name phone')
      .lean();

    await dispatchNotification({
      organizationId: result.invoice.organizationId,
      eventType: 'PAYMENT_RECORDED',
      recipientPhone: org?.phone || '',
      payload: {
        organizationName: org?.name,
        invoiceNumber: result.invoice.invoiceNumber,
        paymentMode: result.payment.paymentMode,
        amount: result.payment.amount,
        referenceNumber: result.payment.referenceNumber,
        balanceDue: result.invoice.balanceDue,
      },
      relatedEntityType: 'Payment',
      relatedEntityId: result.payment._id,
    });

    const populated = await Payment.findById(result.payment._id)
      .populate('organizationId', 'name organizationCode')
      .populate('invoiceId', 'invoiceNumber totalAmount amountPaid balanceDue status')
      .populate('orderId', 'orderNumber')
      .populate('recordedBy', 'name email')
      .lean();

    return sendSuccess(res, 201, 'Payment recorded and reconciled successfully', populated);
  } catch (error) {
    next(error);
  }
};

export const getPaymentById = async (req, res, next) => {
  try {
    const payment = await Payment.findById(req.params.id)
      .populate('organizationId', 'name organizationCode contactPerson email phone')
      .populate('invoiceId', 'invoiceNumber totalAmount amountPaid balanceDue status dueDate')
      .populate('orderId', 'orderNumber orderDate totalAmount')
      .populate('recordedBy', 'name email')
      .lean();

    if (!payment) {
      throw new ApiError(404, 'Payment record not found');
    }

    assertRecordTenantAccess(req, payment.organizationId);

    return sendSuccess(res, 200, 'Payment retrieved', payment);
  } catch (error) {
    next(error);
  }
};
