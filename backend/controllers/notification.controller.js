import { env } from '../config/env.js';
import { Notification } from '../models/Notification.js';
import { Organization } from '../models/Organization.js';
import { ApiError, parsePagination, sendSuccess } from '../utils/apiResponse.js';
import { escapeRegex } from '../utils/sanitize.js';
import { dispatchNotification } from '../services/notification.service.js';
import { hasAnyPermission } from '../utils/permissions.js';

export const listNotifications = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const { eventType, status, provider, search, startDate, endDate } = req.query;

    const filter = { ...req.tenantFilter };

    if (req.user.role === 'team_member' && !hasAnyPermission(req.user, ['canViewReports'])) {
      const allowedEventTypes = [];
      if (hasAnyPermission(req.user, ['canViewOrders'])) {
        allowedEventTypes.push('ORDER_CREATED', 'ORDER_APPROVED', 'ORDER_REJECTED');
      }
      if (hasAnyPermission(req.user, ['canViewInvoices'])) {
        allowedEventTypes.push('INVOICE_GENERATED', 'INVOICE_APPROVED');
      }
      if (hasAnyPermission(req.user, ['canViewPayments'])) {
        allowedEventTypes.push('PAYMENT_RECORDED');
      }
      if (hasAnyPermission(req.user, ['canManageTeam'])) {
        allowedEventTypes.push('TEST_NOTIFICATION');
      }

      if (eventType) {
        if (!allowedEventTypes.includes(eventType)) {
          throw new ApiError(403, `Access denied for notification event type: ${eventType}`);
        }
        filter.eventType = eventType;
      } else {
        filter.eventType = { $in: allowedEventTypes };
      }
    } else if (eventType) {
      filter.eventType = eventType;
    }

    if (status) filter.status = status;
    if (provider) filter.provider = provider;

    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }

    if (search) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ recipient: rx }, { message: rx }, { providerMessageId: rx }];
    }

    const [notifications, total] = await Promise.all([
      Notification.find(filter)
        .populate('organizationId', 'name organizationCode')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Notification.countDocuments(filter),
    ]);

    return sendSuccess(res, 200, 'Notification logs retrieved', notifications, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
      mode: env.whatsapp.accessToken && env.whatsapp.phoneNumberId ? 'whatsapp_cloud_api' : 'simulator',
    });
  } catch (error) {
    next(error);
  }
};

export const sendTestNotification = async (req, res, next) => {
  try {
    const targetOrgId =
      req.user.role === 'platform_admin'
        ? req.body.organizationId || null
        : req.user.organizationId;

    let org = null;
    if (targetOrgId) {
      org = await Organization.findById(targetOrgId).lean();
    } else if (req.user.role === 'platform_admin') {
      org = await Organization.findOne().sort({ createdAt: 1 }).lean();
    }

    if (!org) {
      throw new ApiError(400, 'An organization is required to log a test notification');
    }

    const notification = await dispatchNotification({
      organizationId: org._id,
      eventType: 'TEST_NOTIFICATION',
      recipientPhone: req.body.recipient || org.phone,
      payload: {
        organizationName: org.name,
        message:
          req.body.message ||
          `Hello ${org.name},\nThis is a test notification from Madhav Oil Business Portal.\nThank you,\nMadhav Oil Business Portal.`,
      },
    });

    return sendSuccess(res, 201, 'Test notification processed', notification);
  } catch (error) {
    next(error);
  }
};

export const verifyWhatsAppWebhook = (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === env.whatsapp.webhookVerifyToken) {
    return res.status(200).send(challenge);
  }
  return res.status(403).json({ success: false, message: 'Webhook verification failed' });
};

export const handleWhatsAppWebhook = async (req, res, next) => {
  try {
    const entry = req.body?.entry?.[0];
    const changes = entry?.changes?.[0]?.value;
    const statuses = changes?.statuses || [];

    for (const statusUpdate of statuses) {
      const msgId = statusUpdate.id;
      const waStatus = statusUpdate.status; // sent, delivered, read, failed
      if (msgId && ['sent', 'delivered', 'read', 'failed'].includes(waStatus)) {
        await Notification.updateOne(
          { providerMessageId: msgId },
          {
            $set: {
              status: waStatus,
              ...(statusUpdate.errors?.[0]?.message
                ? { errorDetails: statusUpdate.errors[0].message }
                : {}),
            },
          }
        );
      }
    }

    return sendSuccess(res, 200, 'Webhook received');
  } catch (error) {
    next(error);
  }
};
