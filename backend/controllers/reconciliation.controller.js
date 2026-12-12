import { Invoice } from '../models/Invoice.js';
import { Payment } from '../models/Payment.js';
import { ApiError, parsePagination, sendSuccess } from '../utils/apiResponse.js';
import { subtractMoney, sumMoney } from '../utils/money.js';
import { assertRecordTenantAccess } from '../middleware/auth.middleware.js';
import {
  derivePaymentStatus,
  queryReconciliationRows,
} from '../services/reconciliation.service.js';

export const getReconciliationLedger = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const { rows, summary } = await queryReconciliationRows(req.tenantFilter, req.query);

    const total = rows.length;
    const paginatedRows = rows.slice(skip, skip + limit);

    return sendSuccess(
      res,
      200,
      'Reconciliation ledger retrieved',
      {
        summary,
        rows: paginatedRows,
      },
      {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      }
    );
  } catch (error) {
    next(error);
  }
};

export const getInvoiceReconciliation = async (req, res, next) => {
  try {
    const { invoiceId } = req.params;
    const invoice = await Invoice.findById(invoiceId)
      .populate('organizationId', 'name organizationCode contactPerson email phone address gstin')
      .populate('orderId', 'orderNumber orderDate totalAmount status createdBy')
      .populate('createdBy', 'name email')
      .populate('approvedBy', 'name email')
      .lean();

    if (!invoice) {
      throw new ApiError(404, 'Invoice not found');
    }

    assertRecordTenantAccess(req, invoice.organizationId);

    const payments = await Payment.find({ invoiceId: invoice._id })
      .populate('recordedBy', 'name email')
      .sort({ paymentDate: 1, createdAt: 1 })
      .lean();

    const totalPaid = sumMoney(payments.map((p) => p.amount));
    const balanceDue = subtractMoney(invoice.totalAmount, totalPaid);
    const paymentStatus = derivePaymentStatus(invoice.totalAmount, totalPaid);

    return sendSuccess(res, 200, 'Invoice reconciliation retrieved', {
      invoice,
      breakdown: {
        orderedAmount: invoice.orderId?.totalAmount ?? invoice.totalAmount,
        invoicedAmount: invoice.totalAmount,
        totalPaid,
        balanceDue,
        paymentStatus,
      },
      payments,
    });
  } catch (error) {
    next(error);
  }
};
