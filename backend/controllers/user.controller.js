import { User } from '../models/User.js';
import { Organization } from '../models/Organization.js';
import { AuditLog } from '../models/AuditLog.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { ApiError, parsePagination, sendSuccess } from '../utils/apiResponse.js';
import {
  buildDefaultPermissions,
  buildFullOrgPermissions,
  expandSimplePermissions,
} from '../utils/permissions.js';
import { escapeRegex } from '../utils/sanitize.js';
import { assertRecordTenantAccess } from '../middleware/auth.middleware.js';
import { recordAudit, getClientIp } from '../services/audit.service.js';

export const listUsers = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const { search, role, isActive } = req.query;

    const filter = { ...req.tenantFilter };

    if (req.user.role !== 'platform_admin') {
      // Customer admins and team members only see users in their own organization
      filter.role = { $in: ['customer_admin', 'team_member'] };
    } else if (role && ['platform_admin', 'customer_admin', 'team_member'].includes(role)) {
      filter.role = role;
    }

    if (isActive === 'true' || isActive === 'false') {
      filter.isActive = isActive === 'true';
    }

    if (search) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .populate('organizationId', 'name organizationCode status')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    return sendSuccess(res, 200, 'Users retrieved', users, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  } catch (error) {
    next(error);
  }
};

export const createUser = async (req, res, next) => {
  try {
    const { name, email, password, phone, role, organizationId, permissions, simplePermissions, isActive } =
      req.body;

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      throw new ApiError(409, `A user with email ${email} already exists`);
    }

    let targetOrgId;
    let targetRole = role || 'team_member';

    if (req.user.role === 'platform_admin') {
      if (!organizationId) {
        throw new ApiError(400, 'organizationId is required when creating an organization user');
      }
      targetOrgId = organizationId;
    } else {
      // Non-platform admins can ONLY create team_member accounts inside their own org
      targetOrgId = req.user.organizationId;
      if (targetRole !== 'team_member') {
        throw new ApiError(403, 'Only Platform Admins can assign or create Customer Admin accounts');
      }
      targetRole = 'team_member';
    }

    const org = await Organization.findById(targetOrgId);
    if (!org) {
      throw new ApiError(404, 'Target organization not found');
    }

    const requestedPermissions = buildDefaultPermissions({
      ...expandSimplePermissions(simplePermissions || {}),
      ...(permissions || {}),
    });

    if (req.user.role === 'team_member') {
      const escalated = Object.entries(requestedPermissions).filter(
        ([permKey, allowed]) => allowed && !req.user.permissions?.[permKey]
      );
      if (escalated.length > 0) {
        throw new ApiError(
          403,
          `Cannot grant permissions you do not possess: ${escalated.map(([k]) => k).join(', ')}`
        );
      }
    }

    const assignedPermissions =
      targetRole === 'customer_admin' ? buildFullOrgPermissions() : requestedPermissions;

    const user = await User.create({
      name,
      email,
      password,
      phone,
      role: targetRole,
      organizationId: org._id,
      permissions: assignedPermissions,
      isActive: isActive !== undefined ? isActive : true,
    });

    if (targetRole === 'customer_admin' && !org.customerAdminId) {
      org.customerAdminId = user._id;
      await org.save();
    }

    await recordAudit({
      userId: req.user._id,
      organizationId: org._id,
      action: 'USER_CREATED',
      entityType: 'User',
      entityId: user._id,
      newValues: {
        name: user.name,
        email: user.email,
        role: user.role,
        permissions: user.permissions,
      },
      ipAddress: getClientIp(req),
    });

    const populated = await User.findById(user._id)
      .populate('organizationId', 'name organizationCode')
      .lean();

    return sendSuccess(res, 201, 'User created successfully', populated);
  } catch (error) {
    next(error);
  }
};

export const updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const targetUser = await User.findById(id);
    if (!targetUser) {
      throw new ApiError(404, 'User not found');
    }

    if (req.user.role !== 'platform_admin') {
      if (targetUser.role === 'platform_admin') {
        throw new ApiError(403, 'Access denied');
      }
      assertRecordTenantAccess(req, targetUser.organizationId);
      if (targetUser.role === 'customer_admin' && targetUser._id.toString() !== req.user._id.toString()) {
        throw new ApiError(403, 'Team members cannot modify a Customer Admin account');
      }
    }

    const oldValues = {
      name: targetUser.name,
      email: targetUser.email,
      phone: targetUser.phone,
    };

    if (req.body.name !== undefined) targetUser.name = req.body.name;
    if (req.body.phone !== undefined) targetUser.phone = req.body.phone;
    if (req.body.email !== undefined && req.body.email !== targetUser.email) {
      const emailTaken = await User.findOne({ email: req.body.email, _id: { $ne: id } }).lean();
      if (emailTaken) {
        throw new ApiError(409, 'Email is already in use by another account');
      }
      targetUser.email = req.body.email;
    }
    if (req.body.password) {
      targetUser.password = req.body.password;
    }

    await targetUser.save();

    await recordAudit({
      userId: req.user._id,
      organizationId: targetUser.organizationId || null,
      action: 'USER_UPDATED',
      entityType: 'User',
      entityId: targetUser._id,
      oldValues,
      newValues: {
        name: targetUser.name,
        email: targetUser.email,
        phone: targetUser.phone,
      },
      ipAddress: getClientIp(req),
    });

    const populated = await User.findById(targetUser._id)
      .populate('organizationId', 'name organizationCode')
      .lean();

    return sendSuccess(res, 200, 'User updated successfully', populated);
  } catch (error) {
    next(error);
  }
};

export const updateUserPermissions = async (req, res, next) => {
  try {
    const { id } = req.params;
    const targetUser = await User.findById(id);
    if (!targetUser) {
      throw new ApiError(404, 'User not found');
    }

    if (req.user.role !== 'platform_admin') {
      assertRecordTenantAccess(req, targetUser.organizationId);
    }

    if (targetUser.role !== 'team_member') {
      throw new ApiError(400, 'Granular permissions apply only to Team Member accounts');
    }

    const oldPermissions = targetUser.permissions?.toObject
      ? targetUser.permissions.toObject()
      : { ...targetUser.permissions };

    const fromSimple = req.body.simplePermissions
      ? expandSimplePermissions(req.body.simplePermissions)
      : oldPermissions;

    const updatedPermissions = buildDefaultPermissions({
      ...fromSimple,
      ...(req.body.permissions || {}),
    });

    targetUser.permissions = updatedPermissions;
    await targetUser.save();

    await recordAudit({
      userId: req.user._id,
      organizationId: targetUser.organizationId,
      action: 'PERMISSIONS_UPDATED',
      entityType: 'User',
      entityId: targetUser._id,
      oldValues: oldPermissions,
      newValues: updatedPermissions,
      ipAddress: getClientIp(req),
    });

    const populated = await User.findById(targetUser._id)
      .populate('organizationId', 'name organizationCode')
      .lean();

    return sendSuccess(res, 200, 'Permissions updated successfully', populated);
  } catch (error) {
    next(error);
  }
};

export const toggleUserStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    if (id === req.user._id.toString()) {
      throw new ApiError(400, 'You cannot deactivate your own active session account');
    }

    const targetUser = await User.findById(id);
    if (!targetUser) {
      throw new ApiError(404, 'User not found');
    }

    if (req.user.role !== 'platform_admin') {
      if (targetUser.role === 'platform_admin' || targetUser.role === 'customer_admin') {
        throw new ApiError(403, 'Insufficient permissions to change status of an admin user');
      }
      assertRecordTenantAccess(req, targetUser.organizationId);
    }

    const oldStatus = targetUser.isActive;
    targetUser.isActive = isActive;
    await targetUser.save();

    if (!isActive) {
      await RefreshToken.updateMany(
        { userId: targetUser._id, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }

    await recordAudit({
      userId: req.user._id,
      organizationId: targetUser.organizationId || null,
      action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      entityType: 'User',
      entityId: targetUser._id,
      oldValues: { isActive: oldStatus },
      newValues: { isActive },
      ipAddress: getClientIp(req),
    });

    return sendSuccess(
      res,
      200,
      `User ${isActive ? 'activated' : 'deactivated'} successfully`,
      targetUser.toSafeObject()
    );
  } catch (error) {
    next(error);
  }
};

export const getUserActivity = async (req, res, next) => {
  try {
    const { id } = req.params;
    const targetUser = await User.findById(id).lean();
    if (!targetUser) {
      throw new ApiError(404, 'User not found');
    }

    if (req.user.role !== 'platform_admin') {
      assertRecordTenantAccess(req, targetUser.organizationId);
    }

    const logs = await AuditLog.find({ userId: id })
      .sort({ timestamp: -1 })
      .limit(25)
      .lean();

    return sendSuccess(res, 200, 'User activity retrieved', logs);
  } catch (error) {
    next(error);
  }
};
