import { AuditLog } from '../models/AuditLog.js';

export const getClientIp = (req) => {
  if (!req) return null;
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || null;
};

export const recordAudit = async (
  {
    userId = null,
    organizationId = null,
    action,
    entityType,
    entityId = null,
    oldValues = null,
    newValues = null,
    ipAddress = null,
  },
  session = null
) => {
  try {
    const doc = {
      userId,
      organizationId: organizationId || null,
      action,
      entityType,
      entityId: entityId ? String(entityId) : null,
      oldValues,
      newValues,
      timestamp: new Date(),
      ipAddress,
    };

    if (session) {
      await AuditLog.create([doc], { session });
    } else {
      await AuditLog.create(doc);
    }
  } catch (err) {
    // Audit failures should be logged, never silently swallowed without trace,
    // and should not crash non-critical paths if standalone DB has transient issues.
    console.error('[AuditLog Error]', err.message);
  }
};
