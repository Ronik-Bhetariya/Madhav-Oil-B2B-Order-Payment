import { Router } from 'express';
import {
  listUsers,
  createUser,
  updateUser,
  updateUserPermissions,
  toggleUserStatus,
  getUserActivity,
} from '../controllers/user.controller.js';
import {
  authenticateUser,
  authorizeRole,
  checkPermission,
  validateOrganizationAccess,
} from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createUserSchema,
  updateUserSchema,
  updatePermissionsSchema,
  userStatusSchema,
} from '../validators/user.validator.js';

const router = Router();

router.use(authenticateUser, validateOrganizationAccess);

router.get('/', checkPermission('canViewTeam', 'canManageTeam'), listUsers);
router.post('/', checkPermission('canManageTeam'), validate(createUserSchema), createUser);
router.put('/:id', checkPermission('canManageTeam'), validate(updateUserSchema), updateUser);
router.patch(
  '/:id/permissions',
  authorizeRole('platform_admin', 'customer_admin'),
  validate(updatePermissionsSchema),
  updateUserPermissions
);
router.patch(
  '/:id/status',
  checkPermission('canManageTeam'),
  validate(userStatusSchema),
  toggleUserStatus
);
router.get('/:id/activity', checkPermission('canViewTeam', 'canManageTeam'), getUserActivity);

export default router;
