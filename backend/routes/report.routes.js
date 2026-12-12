import { Router } from 'express';
import {
  getDashboardStats,
  getCollectionsReport,
  getOutstandingReport,
  exportCsv,
} from '../controllers/report.controller.js';
import {
  authenticateUser,
  checkPermission,
  validateOrganizationAccess,
} from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticateUser, validateOrganizationAccess);

router.get(
  '/dashboard',
  checkPermission(
    'canViewReports',
    'canViewOrders',
    'canViewInvoices',
    'canViewPayments',
    'canViewTeam',
    'canManageTeam'
  ),
  getDashboardStats
);
router.get('/collections', checkPermission('canViewReports'), getCollectionsReport);
router.get('/outstanding', checkPermission('canViewReports'), getOutstandingReport);
router.get('/export/:type', checkPermission('canExportReports'), exportCsv);

export default router;
