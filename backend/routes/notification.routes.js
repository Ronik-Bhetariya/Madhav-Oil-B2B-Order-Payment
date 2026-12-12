import { Router } from 'express';
import {
  listNotifications,
  sendTestNotification,
  verifyWhatsAppWebhook,
  handleWhatsAppWebhook,
} from '../controllers/notification.controller.js';
import {
  authenticateUser,
  authorizeRole,
  checkPermission,
  validateOrganizationAccess,
} from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { testNotificationSchema } from '../validators/notification.validator.js';

const router = Router();

// Public Meta WhatsApp Cloud API Webhook endpoints
router.get('/webhook', verifyWhatsAppWebhook);
router.post('/webhook', handleWhatsAppWebhook);

// Authenticated endpoints
router.use(authenticateUser, validateOrganizationAccess);

router.get(
  '/',
  checkPermission(
    'canViewOrders',
    'canViewInvoices',
    'canViewPayments',
    'canViewReports',
    'canManageTeam'
  ),
  listNotifications
);
router.post(
  '/test',
  authorizeRole('platform_admin', 'customer_admin'),
  validate(testNotificationSchema),
  sendTestNotification
);

export default router;
