import { Router } from 'express';
import {
  listPayments,
  recordPayment,
  getPaymentById,
} from '../controllers/payment.controller.js';
import {
  authenticateUser,
  checkPermission,
  validateOrganizationAccess,
} from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { recordPaymentSchema } from '../validators/payment.validator.js';

const router = Router();

router.use(authenticateUser, validateOrganizationAccess);

router.get('/', checkPermission('canViewPayments'), listPayments);
router.post('/', checkPermission('canRecordPayments'), validate(recordPaymentSchema), recordPayment);
router.get('/:id', checkPermission('canViewPayments'), getPaymentById);

export default router;
