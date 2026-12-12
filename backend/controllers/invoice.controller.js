import { Invoice } from '../models/Invoice.js';
import { Order } from '../models/Order.js';
import { Organization } from '../models/Organization.js';
import { Payment } from '../models/Payment.js';
import { ApiError, parsePagination, sendSuccess } from '../utils/apiResponse.js';
import { getNextSequence } from '../utils/sequence.js';
import { escapeRegex } from '../utils/sanitize.js';
import { runWithTransactionIfSupported } from '../utils/transaction.js';
import { assertRecordTenantAccess } from '../middleware/auth.middleware.js';
import { recordAudit, getClientIp } from '../services/audit.service.js';
import { dispatchNotification } from '../services/notification.service.js';

export const listInvoices = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const { search, status, startDate, endDate } = req.query;

    const filter = { ...req.tenantFilter };

    if (
      status &&
      ['Draft', 'Pending Approval', 'Approved', 'Partially Paid', 'Paid', 'Overdue'].includes(
        status
      )
    ) {
      filter.status = status;
    }

    if (startDate || endDate) {
      filter.invoiceDate = {};
      if (startDate) filter.invoiceDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.invoiceDate.$lte = end;
      }
    }

    if (search) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ invoiceNumber: rx }, { 'customerDetails.name': rx }];
    }

    const [invoices, total] = await Promise.all([
      Invoice.find(filter)
        .populate('organizationId', 'name organizationCode')
        .populate('orderId', 'orderNumber orderDate totalAmount status')
        .populate('createdBy', 'name email')
        .populate('approvedBy', 'name email')
        .sort({ invoiceDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Invoice.countDocuments(filter),
    ]);

    return sendSuccess(res, 200, 'Invoices retrieved', invoices, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  } catch (error) {
    next(error);
  }
};

export const createInvoiceFromOrder = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { dueDate, notes, status } = req.body;

    const order = await Order.findById(orderId);
    if (!order) {
      throw new ApiError(404, 'Source order not found');
    }

    assertRecordTenantAccess(req, order.organizationId);

    if (order.status === 'Invoiced' || order.invoiceId) {
      throw new ApiError(409, 'An invoice has already been generated for this order');
    }

    if (order.status !== 'Approved') {
      throw new ApiError(
        400,
        `Only Approved orders can generate an invoice. Current order status: ${order.status}`
      );
    }

    const existingInvoice = await Invoice.findOne({ orderId: order._id }).lean();
    if (existingInvoice) {
      throw new ApiError(409, 'Duplicate invoice blocked: order already has an invoice');
    }

    const org = await Organization.findById(order.organizationId).lean();
    if (!org) {
      throw new ApiError(404, 'Organization not found');
    }

    const defaultDueDate = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000);
    const parsedDueDate = dueDate ? new Date(dueDate) : defaultDueDate;

    const invoice = await runWithTransactionIfSupported(async (session) => {
      const invoiceNumber = await getNextSequence('INV', session);

      const invDocs = await Invoice.create(
        [
          {
            invoiceNumber,
            organizationId: org._id,
            orderId: order._id,
            customerDetails: {
              name: org.name,
              organizationCode: org.organizationCode,
              contactPerson: org.contactPerson,
              email: org.email,
              phone: org.phone,
              address: org.address,
              gstin: org.gstin || '',
            },
            invoiceDate: new Date(),
            dueDate: parsedDueDate,
            items: order.items.map((item) => ({
              itemName: item.itemName,
              description: item.description,
              quantity: item.quantity,
              unit: item.unit,
              unitPrice: item.unitPrice,
              taxRate: item.taxRate,
              lineSubtotal: item.lineSubtotal,
              lineTax: item.lineTax,
              lineTotal: item.lineTotal,
            })),
            subtotal: order.subtotal,
            taxAmount: order.taxAmount,
            totalAmount: order.totalAmount,
            amountPaid: 0,
            balanceDue: order.totalAmount,
            status: status || 'Pending Approval',
            createdBy: req.user._id,
            notes: notes || order.notes || '',
          },
        ],
        session ? { session } : {}
      );

      const createdInv = invDocs[0];
      order.status = 'Invoiced';
      order.invoiceId = createdInv._id;
      await order.save(session ? { session } : {});

      await recordAudit(
        {
          userId: req.user._id,
          organizationId: org._id,
          action: 'INVOICE_CREATED',
          entityType: 'Invoice',
          entityId: createdInv._id,
          newValues: {
            invoiceNumber: createdInv.invoiceNumber,
            orderNumber: order.orderNumber,
            totalAmount: createdInv.totalAmount,
            status: createdInv.status,
          },
          ipAddress: getClientIp(req),
        },
        session
      );

      return createdInv;
    });

    await dispatchNotification({
      organizationId: org._id,
      eventType: 'INVOICE_GENERATED',
      recipientPhone: org.phone,
      payload: {
        organizationName: org.name,
        invoiceNumber: invoice.invoiceNumber,
        orderNumber: order.orderNumber,
        totalAmount: invoice.totalAmount,
        status: invoice.status,
      },
      relatedEntityType: 'Invoice',
      relatedEntityId: invoice._id,
    });

    const populated = await Invoice.findById(invoice._id)
      .populate('organizationId', 'name organizationCode')
      .populate('orderId', 'orderNumber orderDate')
      .populate('createdBy', 'name email')
      .lean();

    return sendSuccess(res, 201, 'Invoice generated successfully', populated);
  } catch (error) {
    next(error);
  }
};

export const getInvoiceById = async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(req.params.id)
      .populate('organizationId', 'name organizationCode contactPerson email phone address gstin')
      .populate('orderId', 'orderNumber orderDate status totalAmount createdBy')
      .populate('createdBy', 'name email')
      .populate('approvedBy', 'name email')
      .lean();

    if (!invoice) {
      throw new ApiError(404, 'Invoice not found');
    }

    assertRecordTenantAccess(req, invoice.organizationId);

    const payments = await Payment.find({ invoiceId: invoice._id })
      .populate('recordedBy', 'name email')
      .sort({ paymentDate: -1 })
      .lean();

    return sendSuccess(res, 200, 'Invoice retrieved', {
      ...invoice,
      payments,
    });
  } catch (error) {
    next(error);
  }
};

export const approveInvoice = async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      throw new ApiError(404, 'Invoice not found');
    }

    assertRecordTenantAccess(req, invoice.organizationId);

    if (!['Draft', 'Pending Approval'].includes(invoice.status)) {
      throw new ApiError(
        400,
        `Invoice cannot be approved from current status: "${invoice.status}"`
      );
    }

    const oldStatus = invoice.status;
    invoice.status = 'Approved';
    invoice.approvedBy = req.user._id;
    invoice.approvedAt = new Date();
    await invoice.save();

    await recordAudit({
      userId: req.user._id,
      organizationId: invoice.organizationId,
      action: 'INVOICE_APPROVED',
      entityType: 'Invoice',
      entityId: invoice._id,
      oldValues: { status: oldStatus },
      newValues: {
        status: invoice.status,
        approvedBy: req.user._id,
        approvedAt: invoice.approvedAt,
      },
      ipAddress: getClientIp(req),
    });

    const org = await Organization.findById(invoice.organizationId).select('name phone').lean();
    await dispatchNotification({
      organizationId: invoice.organizationId,
      eventType: 'INVOICE_APPROVED',
      recipientPhone: org?.phone || '',
      payload: {
        organizationName: org?.name,
        invoiceNumber: invoice.invoiceNumber,
        totalAmount: invoice.totalAmount,
        balanceDue: invoice.balanceDue,
      },
      relatedEntityType: 'Invoice',
      relatedEntityId: invoice._id,
    });

    const populated = await Invoice.findById(invoice._id)
      .populate('organizationId', 'name organizationCode')
      .populate('orderId', 'orderNumber orderDate')
      .populate('createdBy', 'name email')
      .populate('approvedBy', 'name email')
      .lean();

    return sendSuccess(res, 200, 'Invoice approved successfully', populated);
  } catch (error) {
    next(error);
  }
};
