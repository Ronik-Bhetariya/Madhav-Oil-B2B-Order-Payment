import { Router } from 'express';
import {
  listOrders,
  createOrder,
  getOrderById,
  updateOrder,
  approveOrder,
  rejectOrder,
} from '../controllers/order.controller.js';
import {
  authenticateUser,
  checkPermission,
  validateOrganizationAccess,
} from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createOrderSchema,
  updateOrderSchema,
  rejectOrderSchema,
} from '../validators/order.validator.js';

const router = Router();

router.use(authenticateUser, validateOrganizationAccess);

router.get('/', checkPermission('canViewOrders', 'canPlaceOrders'), listOrders);
router.post('/', checkPermission('canPlaceOrders'), validate(createOrderSchema), createOrder);
router.get('/:id', checkPermission('canViewOrders', 'canPlaceOrders'), getOrderById);
router.patch('/:id', checkPermission('canEditOrders'), validate(updateOrderSchema), updateOrder);
router.post('/:id/approve', checkPermission('canApproveOrders'), approveOrder);
router.post('/:id/reject', checkPermission('canRejectOrders'), validate(rejectOrderSchema), rejectOrder);

export default router;
