import { AuditLog } from '../models/AuditLog.js';
import { ApiError, parsePagination, sendSuccess } from '../utils/apiResponse.js';
import { escapeRegex } from '../utils/sanitize.js';
import { hasAnyPermission } from '../utils/permissions.js';

export const listAuditLogs = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const { userId, action, entityType, search, startDate, endDate } = req.query;

    const filter = { ...req.tenantFilter };

    if (req.user.role === 'team_member' && !hasAnyPermission(req.user, ['canViewReports'])) {
      if (entityType && entityType !== 'User') {
        throw new ApiError(403, 'Access denied: financial audit logs require canViewReports permission');
      }
      filter.entityType = 'User';
    } else if (entityType) {
      filter.entityType = entityType;
    }

    if (userId) filter.userId = userId;
    if (action) filter.action = action;

    if (startDate || endDate) {
      filter.timestamp = {};
      if (startDate) filter.timestamp.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.timestamp.$lte = end;
      }
    }

    if (search) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ action: rx }, { entityType: rx }, { entityId: rx }, { ipAddress: rx }];
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .populate('userId', 'name email role')
        .populate('organizationId', 'name organizationCode')
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    return sendSuccess(res, 200, 'Audit logs retrieved', logs, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  } catch (error) {
    next(error);
  }
};
