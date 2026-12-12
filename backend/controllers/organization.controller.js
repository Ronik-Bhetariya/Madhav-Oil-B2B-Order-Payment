import { Organization } from '../models/Organization.js';
import { User } from '../models/User.js';
import { Order } from '../models/Order.js';
import { Invoice } from '../models/Invoice.js';
import { Payment } from '../models/Payment.js';
import { ApiError, parsePagination, sendSuccess } from '../utils/apiResponse.js';
import { buildFullOrgPermissions, hasAnyPermission } from '../utils/permissions.js';
import { escapeRegex } from '../utils/sanitize.js';
import { runWithTransactionIfSupported } from '../utils/transaction.js';
import { recordAudit, getClientIp } from '../services/audit.service.js';

export const listOrganizations = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const { search, status } = req.query;

    const filter = {};
    if (status && ['active', 'inactive'].includes(status)) {
      filter.status = status;
    }
    if (search) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ name: rx }, { organizationCode: rx }, { email: rx }, { contactPerson: rx }];
    }

    const [organizations, total] = await Promise.all([
      Organization.find(filter)
        .populate('customerAdminId', 'name email phone isActive')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Organization.countDocuments(filter),
    ]);

    const orgIds = organizations.map((o) => o._id);

    const [userCounts, orderStats, invoiceStats] = await Promise.all([
      User.aggregate([
        { $match: { organizationId: { $in: orgIds } } },
        { $group: { _id: '$organizationId', count: { $sum: 1 } } },
      ]),
      Order.aggregate([
        { $match: { organizationId: { $in: orgIds } } },
        { $group: { _id: '$organizationId', count: { $sum: 1 }, totalValue: { $sum: '$totalAmount' } } },
      ]),
      Invoice.aggregate([
        { $match: { organizationId: { $in: orgIds } } },
        {
          $group: {
            _id: '$organizationId',
            totalInvoiced: { $sum: '$totalAmount' },
            totalPaid: { $sum: '$amountPaid' },
            totalOutstanding: { $sum: '$balanceDue' },
          },
        },
      ]),
    ]);

    const userMap = new Map(userCounts.map((u) => [u._id.toString(), u.count]));
    const orderMap = new Map(orderStats.map((o) => [o._id.toString(), o]));
    const invMap = new Map(invoiceStats.map((i) => [i._id.toString(), i]));

    const enriched = organizations.map((org) => {
      const key = org._id.toString();
      const oStats = orderMap.get(key);
      const iStats = invMap.get(key);
      return {
        ...org,
        metrics: {
          userCount: userMap.get(key) || 0,
          orderCount: oStats?.count || 0,
          totalInvoiced: iStats?.totalInvoiced || 0,
          totalPaid: iStats?.totalPaid || 0,
          totalOutstanding: iStats?.totalOutstanding || 0,
        },
      };
    });

    return sendSuccess(res, 200, 'Organizations retrieved', enriched, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  } catch (error) {
    next(error);
  }
};

export const createOrganization = async (req, res, next) => {
  try {
    const {
      name,
      organizationCode,
      contactPerson,
      email,
      phone,
      address,
      gstin,
      status,
      customerAdmin,
    } = req.body;

    const existingOrg = await Organization.findOne({ organizationCode }).lean();
    if (existingOrg) {
      throw new ApiError(409, `Organization code ${organizationCode} already exists`);
    }

    if (customerAdmin?.email) {
      const existingUser = await User.findOne({ email: customerAdmin.email }).lean();
      if (existingUser) {
        throw new ApiError(409, `User with email ${customerAdmin.email} already exists`);
      }
    }

    const created = await runWithTransactionIfSupported(async (session) => {
      const orgDocs = await Organization.create(
        [
          {
            name,
            organizationCode,
            contactPerson,
            email,
            phone,
            address,
            gstin,
            status,
          },
        ],
        session ? { session } : {}
      );
      const org = orgDocs[0];

      let adminUser = null;
      if (customerAdmin) {
        const userDocs = await User.create(
          [
            {
              name: customerAdmin.name,
              email: customerAdmin.email,
              password: customerAdmin.password,
              phone: customerAdmin.phone || phone,
              role: 'customer_admin',
              organizationId: org._id,
              permissions: buildFullOrgPermissions(),
              isActive: true,
            },
          ],
          session ? { session } : {}
        );
        adminUser = userDocs[0];
        org.customerAdminId = adminUser._id;
        await org.save(session ? { session } : {});
      }

      await recordAudit(
        {
          userId: req.user._id,
          organizationId: org._id,
          action: 'ORG_CREATED',
          entityType: 'Organization',
          entityId: org._id,
          newValues: {
            name: org.name,
            organizationCode: org.organizationCode,
            customerAdminEmail: adminUser?.email || null,
          },
          ipAddress: getClientIp(req),
        },
        session
      );

      return { org, adminUser };
    });

    const populated = await Organization.findById(created.org._id)
      .populate('customerAdminId', 'name email phone isActive')
      .lean();

    return sendSuccess(res, 201, 'Organization created successfully', populated);
  } catch (error) {
    next(error);
  }
};

export const getOrganizationById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (req.user.role !== 'platform_admin' && req.user.organizationId !== id) {
      throw new ApiError(403, 'Access denied: cannot view another organization');
    }

    const organization = await Organization.findById(id)
      .populate('customerAdminId', 'name email phone isActive lastLoginAt')
      .lean();

    if (!organization) {
      throw new ApiError(404, 'Organization not found');
    }

    const canSeeUsers = hasAnyPermission(req.user, ['canViewTeam', 'canManageTeam']);
    const canSeeOrders = hasAnyPermission(req.user, ['canViewOrders', 'canViewReports']);
    const canSeeInvoices = hasAnyPermission(req.user, ['canViewInvoices', 'canViewReports']);
    const canSeePayments = hasAnyPermission(req.user, ['canViewPayments', 'canViewReports']);

    const [users, orders, invoices, payments, invoiceAgg, orderCount, userCount] =
      await Promise.all([
        canSeeUsers
          ? User.find({ organizationId: id }).select('-password').sort({ createdAt: -1 }).lean()
          : Promise.resolve([]),
        canSeeOrders
          ? Order.find({ organizationId: id })
              .populate('createdBy', 'name email')
              .sort({ createdAt: -1 })
              .limit(10)
              .lean()
          : Promise.resolve([]),
        canSeeInvoices
          ? Invoice.find({ organizationId: id }).sort({ createdAt: -1 }).limit(10).lean()
          : Promise.resolve([]),
        canSeePayments
          ? Payment.find({ organizationId: id })
              .populate('recordedBy', 'name email')
              .sort({ paymentDate: -1 })
              .limit(10)
              .lean()
          : Promise.resolve([]),
        canSeeInvoices || canSeePayments
          ? Invoice.aggregate([
              { $match: { organizationId: organization._id } },
              {
                $group: {
                  _id: null,
                  totalInvoiced: { $sum: '$totalAmount' },
                  totalPaid: { $sum: '$amountPaid' },
                  totalOutstanding: { $sum: '$balanceDue' },
                  invoiceCount: { $sum: 1 },
                },
              },
            ])
          : Promise.resolve([]),
        canSeeOrders ? Order.countDocuments({ organizationId: id }) : Promise.resolve(0),
        canSeeUsers ? User.countDocuments({ organizationId: id }) : Promise.resolve(0),
      ]);

    const summary = {};
    if (canSeeUsers) summary.userCount = userCount;
    if (canSeeOrders) summary.orderCount = orderCount;
    if (canSeeInvoices) {
      summary.invoiceCount = invoiceAgg[0]?.invoiceCount || 0;
      summary.totalInvoiced = invoiceAgg[0]?.totalInvoiced || 0;
    }
    if (canSeePayments) {
      summary.totalPaid = invoiceAgg[0]?.totalPaid || 0;
    }
    if (canSeeInvoices || canSeePayments) {
      summary.totalOutstanding = invoiceAgg[0]?.totalOutstanding || 0;
    }

    return sendSuccess(res, 200, 'Organization details fetched', {
      organization,
      summary,
      ...(canSeeUsers ? { users } : {}),
      ...(canSeeOrders ? { recentOrders: orders } : {}),
      ...(canSeeInvoices ? { recentInvoices: invoices } : {}),
      ...(canSeePayments ? { recentPayments: payments } : {}),
    });
  } catch (error) {
    next(error);
  }
};

export const updateOrganization = async (req, res, next) => {
  try {
    const { id } = req.params;
    const org = await Organization.findById(id);
    if (!org) {
      throw new ApiError(404, 'Organization not found');
    }

    const oldValues = {
      name: org.name,
      contactPerson: org.contactPerson,
      email: org.email,
      phone: org.phone,
      address: org.address,
      gstin: org.gstin,
      customerAdminId: org.customerAdminId,
    };

    const allowedFields = ['name', 'contactPerson', 'email', 'phone', 'address', 'gstin'];
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        org[field] = req.body[field];
      }
    }

    if (req.body.customerAdminId !== undefined) {
      if (req.body.customerAdminId === null || req.body.customerAdminId === '') {
        org.customerAdminId = null;
      } else {
        const candidateAdmin = await User.findById(req.body.customerAdminId);
        if (!candidateAdmin) {
          throw new ApiError(404, 'Selected Customer Admin user not found');
        }
        if (candidateAdmin.role === 'platform_admin') {
          throw new ApiError(400, 'Platform Admin cannot be assigned as an organization Customer Admin');
        }
        if (
          candidateAdmin.organizationId &&
          candidateAdmin.organizationId.toString() !== org._id.toString()
        ) {
          throw new ApiError(400, 'Selected user belongs to a different organization');
        }
        candidateAdmin.organizationId = org._id;
        candidateAdmin.role = 'customer_admin';
        candidateAdmin.permissions = buildFullOrgPermissions();
        await candidateAdmin.save();
        org.customerAdminId = candidateAdmin._id;
      }
    }

    await org.save();

    await recordAudit({
      userId: req.user._id,
      organizationId: org._id,
      action: 'ORG_UPDATED',
      entityType: 'Organization',
      entityId: org._id,
      oldValues,
      newValues: {
        name: org.name,
        contactPerson: org.contactPerson,
        email: org.email,
        phone: org.phone,
        address: org.address,
        gstin: org.gstin,
        customerAdminId: org.customerAdminId,
      },
      ipAddress: getClientIp(req),
    });

    const updated = await Organization.findById(org._id)
      .populate('customerAdminId', 'name email phone isActive')
      .lean();

    return sendSuccess(res, 200, 'Organization updated successfully', updated);
  } catch (error) {
    next(error);
  }
};

export const toggleOrganizationStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const org = await Organization.findById(id);
    if (!org) {
      throw new ApiError(404, 'Organization not found');
    }

    const oldStatus = org.status;
    org.status = status;
    await org.save();

    await recordAudit({
      userId: req.user._id,
      organizationId: org._id,
      action: 'ORG_STATUS_CHANGED',
      entityType: 'Organization',
      entityId: org._id,
      oldValues: { status: oldStatus },
      newValues: { status },
      ipAddress: getClientIp(req),
    });

    return sendSuccess(res, 200, `Organization ${status === 'active' ? 'activated' : 'deactivated'}`, org);
  } catch (error) {
    next(error);
  }
};
