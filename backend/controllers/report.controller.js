import Papa from 'papaparse';
import mongoose from 'mongoose';
import { Organization } from '../models/Organization.js';
import { User } from '../models/User.js';
import { Order } from '../models/Order.js';
import { Invoice } from '../models/Invoice.js';
import { Payment } from '../models/Payment.js';
import { AuditLog } from '../models/AuditLog.js';
import { sendSuccess, ApiError } from '../utils/apiResponse.js';
import { roundMoney, sumMoney, toPaise } from '../utils/money.js';
import { hasAnyPermission } from '../utils/permissions.js';
import { escapeRegex } from '../utils/sanitize.js';
import { queryReconciliationRows } from '../services/reconciliation.service.js';

const buildTenantMatch = (req) => {
  if (req.tenantFilter?.organizationId) {
    return { organizationId: new mongoose.Types.ObjectId(req.tenantFilter.organizationId) };
  }
  return {};
};

const monthLabel = (year, month) => {
  const date = new Date(year, month - 1, 1);
  return date.toLocaleString('en-US', { month: 'short', year: '2-digit' });
};

export const getDashboardStats = async (req, res, next) => {
  try {
    const isPlatform = req.user.role === 'platform_admin';
    const match = buildTenantMatch(req);

    const canViewOrders = hasAnyPermission(req.user, ['canViewOrders', 'canViewReports']);
    const canViewInvoices = hasAnyPermission(req.user, ['canViewInvoices', 'canViewReports']);
    const canViewPayments = hasAnyPermission(req.user, ['canViewPayments', 'canViewReports']);
    const canViewTeam = hasAnyPermission(req.user, ['canViewTeam', 'canManageTeam', 'canViewReports']);
    const canViewAudits = hasAnyPermission(req.user, ['canViewReports', 'canManageTeam', 'canViewTeam']);

    const [
      totalOrders,
      pendingOrders,
      approvedOrders,
      rejectedOrders,
      invoicedOrders,
      invoiceAgg,
      monthlyOrdersRaw,
      monthlyPaymentsRaw,
      orderStatusRaw,
      paymentModeRaw,
      recentOrders,
      recentPayments,
      recentAudits,
    ] = await Promise.all([
      canViewOrders ? Order.countDocuments(match) : Promise.resolve(0),
      canViewOrders ? Order.countDocuments({ ...match, status: 'Pending' }) : Promise.resolve(0),
      canViewOrders ? Order.countDocuments({ ...match, status: 'Approved' }) : Promise.resolve(0),
      canViewOrders ? Order.countDocuments({ ...match, status: 'Rejected' }) : Promise.resolve(0),
      canViewOrders ? Order.countDocuments({ ...match, status: 'Invoiced' }) : Promise.resolve(0),
      canViewInvoices || canViewPayments
        ? Invoice.aggregate([
            { $match: match },
            {
              $group: {
                _id: null,
                totalInvoiced: { $sum: '$totalAmount' },
                totalCollected: { $sum: '$amountPaid' },
                totalOutstanding: { $sum: '$balanceDue' },
                invoiceCount: { $sum: 1 },
              },
            },
          ])
        : Promise.resolve([]),
      canViewOrders
        ? Order.aggregate([
            { $match: match },
            {
              $group: {
                _id: { year: { $year: '$orderDate' }, month: { $month: '$orderDate' } },
                orderValue: { $sum: '$totalAmount' },
                count: { $sum: 1 },
              },
            },
            { $sort: { '_id.year': 1, '_id.month': 1 } },
            { $limit: 12 },
          ])
        : Promise.resolve([]),
      canViewPayments
        ? Payment.aggregate([
            { $match: match },
            {
              $group: {
                _id: { year: { $year: '$paymentDate' }, month: { $month: '$paymentDate' } },
                collected: { $sum: '$amount' },
                count: { $sum: 1 },
              },
            },
            { $sort: { '_id.year': 1, '_id.month': 1 } },
            { $limit: 12 },
          ])
        : Promise.resolve([]),
      canViewOrders
        ? Order.aggregate([
            { $match: match },
            { $group: { _id: '$status', count: { $sum: 1 }, value: { $sum: '$totalAmount' } } },
          ])
        : Promise.resolve([]),
      canViewPayments
        ? Payment.aggregate([
            { $match: match },
            { $group: { _id: '$paymentMode', amount: { $sum: '$amount' }, count: { $sum: 1 } } },
          ])
        : Promise.resolve([]),
      canViewOrders
        ? Order.find(match)
            .populate('organizationId', 'name organizationCode')
            .populate('createdBy', 'name email')
            .sort({ createdAt: -1 })
            .limit(6)
            .lean()
        : Promise.resolve([]),
      canViewPayments
        ? Payment.find(match)
            .populate('organizationId', 'name organizationCode')
            .populate('invoiceId', 'invoiceNumber')
            .populate('recordedBy', 'name email')
            .sort({ paymentDate: -1 })
            .limit(6)
            .lean()
        : Promise.resolve([]),
      canViewAudits
        ? AuditLog.find({
            ...match,
            ...(!hasAnyPermission(req.user, ['canViewReports']) && !isPlatform
              ? { entityType: 'User' }
              : {}),
          })
            .populate('userId', 'name email role')
            .populate('organizationId', 'name organizationCode')
            .sort({ timestamp: -1 })
            .limit(8)
            .lean()
        : Promise.resolve([]),
    ]);

    const invTotals = invoiceAgg[0] || {
      totalInvoiced: 0,
      totalCollected: 0,
      totalOutstanding: 0,
      invoiceCount: 0,
    };

    const monthMap = new Map();
    for (const m of monthlyOrdersRaw) {
      const key = `${m._id.year}-${m._id.month}`;
      monthMap.set(key, {
        month: monthLabel(m._id.year, m._id.month),
        orderValue: roundMoney(m.orderValue),
        collected: 0,
      });
    }
    for (const p of monthlyPaymentsRaw) {
      const key = `${p._id.year}-${p._id.month}`;
      const existing = monthMap.get(key) || {
        month: monthLabel(p._id.year, p._id.month),
        orderValue: 0,
        collected: 0,
      };
      existing.collected = roundMoney(p.collected);
      monthMap.set(key, existing);
    }

    const stats = {};
    if (canViewOrders) {
      stats.totalOrders = totalOrders;
      stats.pendingOrders = pendingOrders;
      stats.approvedOrders = approvedOrders;
      stats.rejectedOrders = rejectedOrders;
      stats.invoicedOrders = invoicedOrders;
    }
    if (canViewInvoices) {
      stats.invoiceCount = invTotals.invoiceCount;
      stats.totalInvoiced = roundMoney(invTotals.totalInvoiced);
    }
    if (canViewPayments) {
      stats.totalCollected = roundMoney(invTotals.totalCollected);
    }
    if (canViewInvoices || canViewPayments) {
      stats.totalOutstanding = roundMoney(invTotals.totalOutstanding);
    }

    const payload = {
      stats,
      charts: {
        monthlySeries: Array.from(monthMap.values()),
        orderStatusDistribution: canViewOrders
          ? orderStatusRaw.map((o) => ({
              name: o._id,
              value: o.count,
              amount: roundMoney(o.value),
            }))
          : [],
        paymentModeDistribution: canViewPayments
          ? paymentModeRaw.map((p) => ({
              name: p._id,
              value: roundMoney(p.amount),
              count: p.count,
            }))
          : [],
      },
      recent: {
        orders: recentOrders,
        payments: recentPayments,
        audits: recentAudits,
      },
    };

    if (isPlatform) {
      const [
        totalOrganizations,
        activeOrganizations,
        totalUsers,
        recentOrganizations,
        orgFinancials,
      ] = await Promise.all([
        Organization.countDocuments(),
        Organization.countDocuments({ status: 'active' }),
        User.countDocuments(),
        Organization.find().sort({ createdAt: -1 }).limit(5).lean(),
        Invoice.aggregate([
          {
            $group: {
              _id: '$organizationId',
              invoiced: { $sum: '$totalAmount' },
              collected: { $sum: '$amountPaid' },
              outstanding: { $sum: '$balanceDue' },
            },
          },
          {
            $lookup: {
              from: 'organizations',
              localField: '_id',
              foreignField: '_id',
              as: 'org',
            },
          },
          { $unwind: '$org' },
          {
            $project: {
              organizationName: '$org.name',
              organizationCode: '$org.organizationCode',
              invoiced: 1,
              collected: 1,
              outstanding: 1,
            },
          },
          { $sort: { invoiced: -1 } },
        ]),
      ]);

      payload.stats.totalOrganizations = totalOrganizations;
      payload.stats.activeOrganizations = activeOrganizations;
      payload.stats.totalUsers = totalUsers;
      payload.charts.organizationRevenue = orgFinancials.map((o) => ({
        name: o.organizationCode || o.organizationName,
        fullName: o.organizationName,
        invoiced: roundMoney(o.invoiced),
        collected: roundMoney(o.collected),
        outstanding: roundMoney(o.outstanding),
      }));
      payload.recent.organizations = recentOrganizations;
    } else {
      const [teamCount, pendingInvoicesCount, pendingApprovalsList] = await Promise.all([
        canViewTeam
          ? User.countDocuments({ organizationId: req.user.organizationId })
          : Promise.resolve(null),
        canViewInvoices
          ? Invoice.countDocuments({ ...match, status: { $in: ['Draft', 'Pending Approval'] } })
          : Promise.resolve(null),
        canViewOrders
          ? Order.find({ ...match, status: 'Pending' })
              .populate('createdBy', 'name email')
              .sort({ createdAt: -1 })
              .limit(5)
              .lean()
          : Promise.resolve([]),
      ]);
      if (canViewTeam) payload.stats.teamMembersCount = teamCount;
      if (canViewInvoices) payload.stats.pendingInvoiceApprovals = pendingInvoicesCount;
      if (canViewOrders) payload.recent.pendingApprovals = pendingApprovalsList;
    }

    return sendSuccess(res, 200, 'Dashboard analytics retrieved', payload);
  } catch (error) {
    next(error);
  }
};

export const getCollectionsReport = async (req, res, next) => {
  try {
    const match = buildTenantMatch(req);
    const { startDate, endDate } = req.query;

    if (startDate || endDate) {
      match.paymentDate = {};
      if (startDate) match.paymentDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        match.paymentDate.$lte = end;
      }
    }

    const [byMode, byOrg, recent] = await Promise.all([
      Payment.aggregate([
        { $match: match },
        {
          $group: {
            _id: '$paymentMode',
            totalAmount: { $sum: '$amount' },
            transactionCount: { $sum: 1 },
          },
        },
        { $sort: { totalAmount: -1 } },
      ]),
      Payment.aggregate([
        { $match: match },
        {
          $group: {
            _id: '$organizationId',
            totalCollected: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        {
          $lookup: {
            from: 'organizations',
            localField: '_id',
            foreignField: '_id',
            as: 'org',
          },
        },
        { $unwind: '$org' },
        {
          $project: {
            organizationName: '$org.name',
            organizationCode: '$org.organizationCode',
            totalCollected: 1,
            count: 1,
          },
        },
        { $sort: { totalCollected: -1 } },
      ]),
      Payment.find(match)
        .populate('organizationId', 'name organizationCode')
        .populate('invoiceId', 'invoiceNumber')
        .populate('recordedBy', 'name email')
        .sort({ paymentDate: -1 })
        .limit(50)
        .lean(),
    ]);

    const totalCollected = sumMoney(byMode.map((m) => m.totalAmount));

    return sendSuccess(res, 200, 'Collections report retrieved', {
      totalCollected,
      byMode: byMode.map((m) => ({
        paymentMode: m._id,
        totalAmount: roundMoney(m.totalAmount),
        transactionCount: m.transactionCount,
      })),
      byOrganization: byOrg.map((o) => ({
        ...o,
        totalCollected: roundMoney(o.totalCollected),
      })),
      payments: recent,
    });
  } catch (error) {
    next(error);
  }
};

export const getOutstandingReport = async (req, res, next) => {
  try {
    const match = buildTenantMatch(req);
    const outstandingInvoices = await Invoice.find({
      ...match,
      balanceDue: { $gt: 0 },
    })
      .populate('organizationId', 'name organizationCode contactPerson phone email')
      .populate('orderId', 'orderNumber orderDate')
      .sort({ dueDate: 1 })
      .lean();

    const now = new Date();
    const rows = outstandingInvoices.map((inv) => {
      const isOverdue = inv.dueDate && new Date(inv.dueDate) < now && toPaise(inv.balanceDue) > 0;
      return {
        ...inv,
        isOverdue,
      };
    });

    const byOrganizationMap = new Map();
    for (const inv of rows) {
      const orgId = inv.organizationId?._id?.toString() || 'unknown';
      const current = byOrganizationMap.get(orgId) || {
        organizationId: orgId,
        organizationName: inv.organizationId?.name || 'Unknown',
        organizationCode: inv.organizationId?.organizationCode || '',
        totalInvoiced: 0,
        totalPaid: 0,
        totalOutstanding: 0,
        invoiceCount: 0,
        overdueCount: 0,
      };
      current.totalInvoiced = roundMoney(current.totalInvoiced + inv.totalAmount);
      current.totalPaid = roundMoney(current.totalPaid + inv.amountPaid);
      current.totalOutstanding = roundMoney(current.totalOutstanding + inv.balanceDue);
      current.invoiceCount += 1;
      if (inv.isOverdue) current.overdueCount += 1;
      byOrganizationMap.set(orgId, current);
    }

    return sendSuccess(res, 200, 'Outstanding report retrieved', {
      totalOutstanding: sumMoney(rows.map((r) => r.balanceDue)),
      overdueInvoicesCount: rows.filter((r) => r.isOverdue).length,
      byOrganization: Array.from(byOrganizationMap.values()),
      invoices: rows,
    });
  } catch (error) {
    next(error);
  }
};

const EXPORT_VIEW_PERMISSIONS = {
  orders: ['canViewOrders'],
  invoices: ['canViewInvoices'],
  payments: ['canViewPayments'],
  reconciliation: ['canViewPayments', 'canViewInvoices', 'canViewReports'],
};

export const exportCsv = async (req, res, next) => {
  try {
    const { type } = req.params;
    const requiredViewPerms = EXPORT_VIEW_PERMISSIONS[type];
    if (!requiredViewPerms) {
      throw new ApiError(
        400,
        'Invalid export type. Allowed: orders, invoices, payments, reconciliation'
      );
    }

    if (!hasAnyPermission(req.user, requiredViewPerms)) {
      throw new ApiError(
        403,
        `Access denied. Missing required view permission for ${type} export: ${requiredViewPerms.join(' or ')}`
      );
    }

    const match = { ...req.tenantFilter };
    const formatDate = (d) => (d ? new Date(d).toISOString().split('T')[0] : '');
    const { status, paymentMode, startDate, endDate, search, createdBy, recordedBy } = req.query;

    let rows = [];
    const filename = `madhav-oil-${type}.csv`;

    if (type === 'orders') {
      if (status && ['Pending', 'Approved', 'Rejected', 'Invoiced'].includes(status)) {
        match.status = status;
      }
      if (createdBy) match.createdBy = createdBy;
      if (startDate || endDate) {
        match.orderDate = {};
        if (startDate) match.orderDate.$gte = new Date(startDate);
        if (endDate) {
          const end = new Date(endDate);
          end.setHours(23, 59, 59, 999);
          match.orderDate.$lte = end;
        }
      }
      if (search) {
        const rx = new RegExp(escapeRegex(search.trim()), 'i');
        match.$or = [{ orderNumber: rx }, { notes: rx }, { 'items.itemName': rx }];
      }

      const orders = await Order.find(match)
        .populate('organizationId', 'name organizationCode')
        .populate('createdBy', 'name email')
        .populate('approvedBy', 'name')
        .sort({ orderDate: -1 })
        .lean();

      rows = orders.map((o) => ({
        'Order Number': o.orderNumber,
        Organization: o.organizationId?.name || '',
        'Org Code': o.organizationId?.organizationCode || '',
        'Order Date': formatDate(o.orderDate),
        'Created By': o.createdBy?.name || '',
        Subtotal: roundMoney(o.subtotal),
        Tax: roundMoney(o.taxAmount),
        'Grand Total': roundMoney(o.totalAmount),
        Status: o.status,
        'Approved By': o.approvedBy?.name || '',
      }));
    } else if (type === 'invoices') {
      if (
        status &&
        ['Draft', 'Pending Approval', 'Approved', 'Partially Paid', 'Paid', 'Overdue'].includes(
          status
        )
      ) {
        match.status = status;
      }
      if (startDate || endDate) {
        match.invoiceDate = {};
        if (startDate) match.invoiceDate.$gte = new Date(startDate);
        if (endDate) {
          const end = new Date(endDate);
          end.setHours(23, 59, 59, 999);
          match.invoiceDate.$lte = end;
        }
      }
      if (search) {
        const rx = new RegExp(escapeRegex(search.trim()), 'i');
        match.$or = [{ invoiceNumber: rx }, { 'customerDetails.name': rx }];
      }

      const invoices = await Invoice.find(match)
        .populate('organizationId', 'name organizationCode')
        .populate('orderId', 'orderNumber')
        .populate('createdBy', 'name')
        .sort({ invoiceDate: -1 })
        .lean();

      rows = invoices.map((inv) => ({
        'Invoice Number': inv.invoiceNumber,
        'Order Number': inv.orderId?.orderNumber || '',
        Organization: inv.organizationId?.name || '',
        'Invoice Date': formatDate(inv.invoiceDate),
        'Due Date': formatDate(inv.dueDate),
        Subtotal: roundMoney(inv.subtotal),
        Tax: roundMoney(inv.taxAmount),
        'Total Amount': roundMoney(inv.totalAmount),
        'Amount Paid': roundMoney(inv.amountPaid),
        'Balance Due': roundMoney(inv.balanceDue),
        Status: inv.status,
      }));
    } else if (type === 'payments') {
      if (paymentMode && ['UPI', 'NEFT', 'Cheque', 'Cash'].includes(paymentMode)) {
        match.paymentMode = paymentMode;
      }
      if (recordedBy) match.recordedBy = recordedBy;
      if (startDate || endDate) {
        match.paymentDate = {};
        if (startDate) match.paymentDate.$gte = new Date(startDate);
        if (endDate) {
          const end = new Date(endDate);
          end.setHours(23, 59, 59, 999);
          match.paymentDate.$lte = end;
        }
      }
      if (search) {
        const rx = new RegExp(escapeRegex(search.trim()), 'i');
        match.$or = [{ paymentId: rx }, { referenceNumber: rx }, { notes: rx }];
      }

      const payments = await Payment.find(match)
        .populate('organizationId', 'name organizationCode')
        .populate('invoiceId', 'invoiceNumber')
        .populate('orderId', 'orderNumber')
        .populate('recordedBy', 'name')
        .sort({ paymentDate: -1 })
        .lean();

      rows = payments.map((p) => ({
        'Payment ID': p.paymentId,
        Organization: p.organizationId?.name || '',
        'Invoice Number': p.invoiceId?.invoiceNumber || '',
        'Order Number': p.orderId?.orderNumber || '',
        'Payment Mode': p.paymentMode,
        'UTR / Reference': p.referenceNumber,
        Amount: roundMoney(p.amount),
        'Payment Date': formatDate(p.paymentDate),
        'Recorded By': p.recordedBy?.name || '',
      }));
    } else if (type === 'reconciliation') {
      const { rows: ledgerRows } = await queryReconciliationRows(req.tenantFilter, req.query);

      rows = ledgerRows.map((r) => ({
        'Invoice Number': r.invoiceNumber,
        'Order ID': r.orderNumber === '-' ? '' : r.orderNumber,
        Organization: r.organization?.name || '',
        'Order Date': formatDate(r.orderDate),
        'Invoice Date': formatDate(r.invoiceDate),
        'Ordered Amount': roundMoney(r.orderedAmount),
        'Invoiced Amount': roundMoney(r.invoicedAmount),
        'Total Paid': roundMoney(r.totalPaid),
        'Balance Due': roundMoney(r.balanceDue),
        'Payment Status': r.paymentStatus,
        'Recorded By': r.recordedByNames?.length ? r.recordedByNames.join('; ') : '-',
      }));
    }

    const csv = Papa.unparse(rows);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csv);
  } catch (error) {
    next(error);
  }
};
