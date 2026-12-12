import { Router } from 'express';
import {
  getReconciliationLedger,
  getInvoiceReconciliation,
} from '../controllers/reconciliation.controller.js';
import {
  authenticateUser,
  checkPermission,
  validateOrganizationAccess,
} from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticateUser, validateOrganizationAccess);

router.get(
  '/',
  checkPermission('canViewPayments', 'canViewReports', 'canViewInvoices'),
  getReconciliationLedger
);
router.get(
  '/:invoiceId',
  checkPermission('canViewPayments', 'canViewReports', 'canViewInvoices'),
  getInvoiceReconciliation
);

export default router;
