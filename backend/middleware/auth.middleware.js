import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Organization } from '../models/Organization.js';
import { ApiError } from '../utils/apiResponse.js';
import { hasAnyPermission } from '../utils/permissions.js';

export const authenticateUser = async (req, _res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new ApiError(401, 'Authentication token missing or malformed');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new ApiError(401, 'Authentication token is required');
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwtAccessSecret);
    } catch (err) {
      throw new ApiError(401, 'Invalid or expired access token');
    }

    const user = await User.findById(decoded.sub).lean();
    if (!user) {
      throw new ApiError(401, 'Authenticated user no longer exists');
    }

    if (!user.isActive) {
      throw new ApiError(403, 'Account is deactivated. Contact your administrator.');
    }

    if (user.role !== 'platform_admin') {
      if (!user.organizationId) {
        throw new ApiError(403, 'User is not assigned to an organization');
      }
      const org = await Organization.findById(user.organizationId)
        .select('status name organizationCode')
        .lean();
      if (!org || org.status !== 'active') {
        throw new ApiError(403, 'Your organization is currently inactive');
      }
      req.organization = org;
    }

    req.user = {
      ...user,
      id: user._id.toString(),
      organizationId: user.organizationId ? user.organizationId.toString() : null,
    };

    next();
  } catch (error) {
    next(error);
  }
};

export const authorizeRole = (...allowedRoles) => {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, 'Insufficient role privileges for this operation'));
    }
    return next();
  };
};

export const checkPermission = (...requiredPermissions) => {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }
    if (!hasAnyPermission(req.user, requiredPermissions)) {
      return next(
        new ApiError(
          403,
          `Access denied. Missing required permission: ${requiredPermissions.join(' or ')}`
        )
      );
    }
    return next();
  };
};

export const validateOrganizationAccess = (req, _res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required'));
  }

  if (req.user.role === 'platform_admin') {
    const requestedOrgId = req.query.organizationId || req.body?.organizationId || null;
    req.tenantFilter = requestedOrgId ? { organizationId: requestedOrgId } : {};
    return next();
  }

  const userOrgId = req.user.organizationId;
  if (!userOrgId) {
    return next(new ApiError(403, 'Organization scope missing from session'));
  }

  // Reject explicit cross-tenant probing via query, body, or route org parameters
  const candidateIds = [
    req.params?.orgId,
    req.query?.organizationId,
    req.body?.organizationId,
  ].filter(Boolean);

  for (const cid of candidateIds) {
    if (String(cid) !== userOrgId) {
      return next(
        new ApiError(403, 'Access denied: cross-organization access is strictly prohibited')
      );
    }
  }

  req.tenantFilter = { organizationId: userOrgId };
  return next();
};

export const assertRecordTenantAccess = (req, recordOrgId) => {
  if (!req.user) {
    throw new ApiError(401, 'Authentication required');
  }
  if (req.user.role === 'platform_admin') {
    return;
  }
  const normalizedRecordOrg = recordOrgId?._id
    ? recordOrgId._id.toString()
    : recordOrgId?.toString();
  if (!normalizedRecordOrg || normalizedRecordOrg !== req.user.organizationId) {
    throw new ApiError(403, 'Access denied: resource belongs to another organization');
  }
};
