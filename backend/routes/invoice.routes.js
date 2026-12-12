import { Router } from 'express';
import {
  listInvoices,
  createInvoiceFromOrder,
  getInvoiceById,
  approveInvoice,
} from '../controllers/invoice.controller.js';
import {
  authenticateUser,
  checkPermission,
  validateOrganizationAccess,
} from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { createInvoiceFromOrderSchema } from '../validators/invoice.validator.js';

const router = Router();

router.use(authenticateUser, validateOrganizationAccess);

router.get('/', checkPermission('canViewInvoices'), listInvoices);
router.post(
  '/from-order/:orderId',
  checkPermission('canCreateInvoices'),
  validate(createInvoiceFromOrderSchema),
  createInvoiceFromOrder
);
router.get('/:id', checkPermission('canViewInvoices'), getInvoiceById);
router.post('/:id/approve', checkPermission('canApproveInvoices'), approveInvoice);

export default router;
