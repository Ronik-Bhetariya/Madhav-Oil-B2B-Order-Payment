import { Order } from '../models/Order.js';
import { Organization } from '../models/Organization.js';
import { ApiError, parsePagination, sendSuccess } from '../utils/apiResponse.js';
import { calculateOrderTotals } from '../utils/money.js';
import { getNextSequence } from '../utils/sequence.js';
import { escapeRegex } from '../utils/sanitize.js';
import { assertRecordTenantAccess } from '../middleware/auth.middleware.js';
import { recordAudit, getClientIp } from '../services/audit.service.js';
import { dispatchNotification } from '../services/notification.service.js';

export const listOrders = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const { search, status, startDate, endDate, createdBy } = req.query;

    const filter = { ...req.tenantFilter };

    if (status && ['Pending', 'Approved', 'Rejected', 'Invoiced'].includes(status)) {
      filter.status = status;
    }

    if (createdBy) {
      filter.createdBy = createdBy;
    }

    if (startDate || endDate) {
      filter.orderDate = {};
      if (startDate) filter.orderDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.orderDate.$lte = end;
      }
    }

    if (search) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { orderNumber: rx },
        { notes: rx },
        { 'items.itemName': rx },
      ];
    }

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .populate('organizationId', 'name organizationCode')
        .populate('createdBy', 'name email role')
        .populate('approvedBy', 'name email')
        .populate('rejectedBy', 'name email')
        .populate('invoiceId', 'invoiceNumber status')
        .sort({ orderDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter),
    ]);

    return sendSuccess(res, 200, 'Orders retrieved', orders, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  } catch (error) {
    next(error);
  }
};

export const createOrder = async (req, res, next) => {
  try {
    const { items, notes, orderDate, organizationId: bodyOrgId } = req.body;

    let targetOrgId;
    if (req.user.role === 'platform_admin') {
      targetOrgId = bodyOrgId;
      if (!targetOrgId) {
        throw new ApiError(400, 'organizationId is required when Platform Admin creates an order');
      }
    } else {
      // Strictly derive tenant from authenticated session
      targetOrgId = req.user.organizationId;
    }

    const org = await Organization.findById(targetOrgId).lean();
    if (!org || org.status !== 'active') {
      throw new ApiError(400, 'Active organization not found for order');
    }

    const totals = calculateOrderTotals(items);
    const orderNumber = await getNextSequence('ORD');

    const order = await Order.create({
      orderNumber,
      organizationId: org._id,
      createdBy: req.user._id,
      orderDate: orderDate ? new Date(orderDate) : new Date(),
      items: totals.items,
      subtotal: totals.subtotal,
      taxAmount: totals.taxAmount,
      totalAmount: totals.totalAmount,
      notes: notes || '',
      status: 'Pending',
    });

    await recordAudit({
      userId: req.user._id,
      organizationId: org._id,
      action: 'ORDER_CREATED',
      entityType: 'Order',
      entityId: order._id,
      newValues: {
        orderNumber: order.orderNumber,
        totalAmount: order.totalAmount,
        status: order.status,
      },
      ipAddress: getClientIp(req),
    });

    await dispatchNotification({
      organizationId: org._id,
      eventType: 'ORDER_CREATED',
      recipientPhone: org.phone,
      payload: {
        organizationName: org.name,
        orderNumber: order.orderNumber,
        totalAmount: order.totalAmount,
      },
      relatedEntityType: 'Order',
      relatedEntityId: order._id,
    });

    const populated = await Order.findById(order._id)
      .populate('organizationId', 'name organizationCode')
      .populate('createdBy', 'name email')
      .lean();

    return sendSuccess(res, 201, 'Order created successfully', populated);
  } catch (error) {
    next(error);
  }
};

export const getOrderById = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('organizationId', 'name organizationCode contactPerson email phone address gstin')
      .populate('createdBy', 'name email role')
      .populate('approvedBy', 'name email')
      .populate('rejectedBy', 'name email')
      .populate('invoiceId', 'invoiceNumber status totalAmount amountPaid balanceDue')
      .lean();

    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    assertRecordTenantAccess(req, order.organizationId);

    return sendSuccess(res, 200, 'Order retrieved', order);
  } catch (error) {
    next(error);
  }
};

export const updateOrder = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    assertRecordTenantAccess(req, order.organizationId);

    if (order.status !== 'Pending') {
      throw new ApiError(400, `Cannot edit order with status "${order.status}". Only Pending orders can be edited.`);
    }

    const oldValues = {
      items: order.items,
      subtotal: order.subtotal,
      taxAmount: order.taxAmount,
      totalAmount: order.totalAmount,
      notes: order.notes,
    };

    if (req.body.items) {
      const totals = calculateOrderTotals(req.body.items);
      order.items = totals.items;
      order.subtotal = totals.subtotal;
      order.taxAmount = totals.taxAmount;
      order.totalAmount = totals.totalAmount;
    }

    if (req.body.notes !== undefined) {
      order.notes = req.body.notes;
    }

    await order.save();

    await recordAudit({
      userId: req.user._id,
      organizationId: order.organizationId,
      action: 'ORDER_UPDATED',
      entityType: 'Order',
      entityId: order._id,
      oldValues,
      newValues: {
        subtotal: order.subtotal,
        taxAmount: order.taxAmount,
        totalAmount: order.totalAmount,
        notes: order.notes,
      },
      ipAddress: getClientIp(req),
    });

    const populated = await Order.findById(order._id)
      .populate('organizationId', 'name organizationCode')
      .populate('createdBy', 'name email')
      .lean();

    return sendSuccess(res, 200, 'Order updated successfully', populated);
  } catch (error) {
    next(error);
  }
};

export const approveOrder = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    assertRecordTenantAccess(req, order.organizationId);

    if (order.status !== 'Pending') {
      throw new ApiError(400, `Only Pending orders can be approved. Current status: ${order.status}`);
    }

    const oldStatus = order.status;
    order.status = 'Approved';
    order.approvedBy = req.user._id;
    order.approvedAt = new Date();
    await order.save();

    await recordAudit({
      userId: req.user._id,
      organizationId: order.organizationId,
      action: 'ORDER_APPROVED',
      entityType: 'Order',
      entityId: order._id,
      oldValues: { status: oldStatus },
      newValues: { status: order.status, approvedBy: req.user._id, approvedAt: order.approvedAt },
      ipAddress: getClientIp(req),
    });

    const org = await Organization.findById(order.organizationId).select('name phone').lean();
    await dispatchNotification({
      organizationId: order.organizationId,
      eventType: 'ORDER_APPROVED',
      recipientPhone: org?.phone || '',
      payload: {
        organizationName: org?.name,
        orderNumber: order.orderNumber,
        totalAmount: order.totalAmount,
      },
      relatedEntityType: 'Order',
      relatedEntityId: order._id,
    });

    const populated = await Order.findById(order._id)
      .populate('organizationId', 'name organizationCode')
      .populate('createdBy', 'name email')
      .populate('approvedBy', 'name email')
      .lean();

    return sendSuccess(res, 200, 'Order approved successfully', populated);
  } catch (error) {
    next(error);
  }
};

export const rejectOrder = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    assertRecordTenantAccess(req, order.organizationId);

    if (order.status !== 'Pending') {
      throw new ApiError(400, `Only Pending orders can be rejected. Current status: ${order.status}`);
    }

    const oldStatus = order.status;
    order.status = 'Rejected';
    order.rejectedBy = req.user._id;
    order.rejectedAt = new Date();
    order.rejectionReason = req.body.reason || '';
    await order.save();

    await recordAudit({
      userId: req.user._id,
      organizationId: order.organizationId,
      action: 'ORDER_REJECTED',
      entityType: 'Order',
      entityId: order._id,
      oldValues: { status: oldStatus },
      newValues: {
        status: order.status,
        rejectedBy: req.user._id,
        rejectionReason: order.rejectionReason,
      },
      ipAddress: getClientIp(req),
    });

    const org = await Organization.findById(order.organizationId).select('name phone').lean();
    await dispatchNotification({
      organizationId: order.organizationId,
      eventType: 'ORDER_REJECTED',
      recipientPhone: org?.phone || '',
      payload: {
        organizationName: org?.name,
        orderNumber: order.orderNumber,
        reason: order.rejectionReason,
      },
      relatedEntityType: 'Order',
      relatedEntityId: order._id,
    });

    const populated = await Order.findById(order._id)
      .populate('organizationId', 'name organizationCode')
      .populate('createdBy', 'name email')
      .populate('rejectedBy', 'name email')
      .lean();

    return sendSuccess(res, 200, 'Order rejected', populated);
  } catch (error) {
    next(error);
  }
};
