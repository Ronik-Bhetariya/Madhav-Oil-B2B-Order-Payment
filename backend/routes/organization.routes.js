import { Router } from 'express';
import {
  listOrganizations,
  createOrganization,
  getOrganizationById,
  updateOrganization,
  toggleOrganizationStatus,
} from '../controllers/organization.controller.js';
import {
  authenticateUser,
  authorizeRole,
  checkPermission,
} from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createOrganizationSchema,
  updateOrganizationSchema,
  organizationStatusSchema,
} from '../validators/organization.validator.js';

const router = Router();

router.use(authenticateUser);

router.get('/', authorizeRole('platform_admin'), listOrganizations);
router.post('/', authorizeRole('platform_admin'), validate(createOrganizationSchema), createOrganization);
router.get(
  '/:id',
  checkPermission(
    'canViewTeam',
    'canManageTeam',
    'canViewReports',
    'canViewOrders',
    'canViewInvoices',
    'canViewPayments'
  ),
  getOrganizationById
);
router.put('/:id', authorizeRole('platform_admin'), validate(updateOrganizationSchema), updateOrganization);
router.patch(
  '/:id/status',
  authorizeRole('platform_admin'),
  validate(organizationStatusSchema),
  toggleOrganizationStatus
);

export default router;
