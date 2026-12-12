import { Router } from 'express';
import { listAuditLogs } from '../controllers/audit.controller.js';
import {
  authenticateUser,
  checkPermission,
  validateOrganizationAccess,
} from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticateUser, validateOrganizationAccess);

router.get(
  '/',
  checkPermission('canViewReports', 'canManageTeam', 'canViewTeam', 'canViewOrders', 'canViewPayments'),
  listAuditLogs
);

export default router;
